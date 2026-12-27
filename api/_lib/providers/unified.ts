import {
  candidateToVideoItem,
  deduplicateVideos,
  evaluateVideoRelevance,
} from '../relevance.js';
import { readSupabaseCache, writeSupabaseCache } from '../supabaseServer.js';
import type {
  ProviderStatusEntry,
  ProviderStatusMap,
  RawProviderCandidate,
  VideoItem,
  VideoProvider,
} from '../types.js';
import { sanitizeProviderQuery } from './common.js';
import {
  isDailymotionConfigured,
  searchDailymotionCandidates,
} from './dailymotion.js';
import { isOdyseeConfigured, searchOdyseeCandidates } from './odysee.js';
import { isPeerTubeConfigured, searchPeerTubeCandidates } from './peertube.js';
import { isPexelsConfigured, searchPexelsCandidates } from './pexels.js';
import { isPixabayConfigured, searchPixabayCandidates } from './pixabay.js';

interface MemoryCacheEntry {
  videos: VideoItem[];
  providerStatus: ProviderStatusMap;
  totalFilteredOut: number;
  nextPageToken: string | null;
  hasMore: boolean;
  fetchedAt: string;
  expiresAtMs: number;
}

const memoryCache = new Map<string, MemoryCacheEntry>();

export function normalizeSearchQuery(raw: string): string {
  return raw
    .trim()
    .replace(/\s+/g, ' ')
    .slice(0, 140);
}

export function createEmptyProviderStatus(): ProviderStatusMap {
  return {
    peertube: {
      provider: 'peertube',
      name: 'PeerTube',
      configured: isPeerTubeConfigured(),
      state: 'ok',
      returnedCount: 0,
      rejectedCount: 0,
    },
    odysee: {
      provider: 'odysee',
      name: 'Odysee',
      configured: isOdyseeConfigured(),
      state: 'ok',
      returnedCount: 0,
      rejectedCount: 0,
    },
    pixabay: {
      provider: 'pixabay',
      name: 'Pixabay',
      configured: isPixabayConfigured(),
      state: isPixabayConfigured() ? 'ok' : 'unconfigured',
      message: isPixabayConfigured() ? undefined : 'Add PIXABAY_API_KEY in Vercel to enable.',
      returnedCount: 0,
      rejectedCount: 0,
    },
    dailymotion: {
      provider: 'dailymotion',
      name: 'Dailymotion',
      configured: isDailymotionConfigured(),
      state: isDailymotionConfigured() ? 'ok' : 'unconfigured',
      message: isDailymotionConfigured()
        ? undefined
        : 'Add DAILYMOTION_PLAYER_ID from Dailymotion Studio to enable embeds.',
      returnedCount: 0,
      rejectedCount: 0,
    },
    pexels: {
      provider: 'pexels',
      name: 'Pexels',
      configured: isPexelsConfigured(),
      state: isPexelsConfigured() ? 'ok' : 'unconfigured',
      message: isPexelsConfigured() ? undefined : 'Add PEXELS_API_KEY in Vercel to enable.',
      returnedCount: 0,
      rejectedCount: 0,
    },
  };
}

export interface UnifiedSearchOptions {
  cacheKey: string;
  ttlSeconds: number;
  query: string;
  categorySlug: string;
  categoryName: string;
  userQuery?: string;
  providerFilter?: 'all' | VideoProvider;
  orientation?: 'all' | 'vertical' | 'horizontal';
  order?: 'relevance' | 'date' | 'viewCount';
  videoDuration?: 'any' | 'short' | 'medium' | 'long';
  regionCode?: string;
  relevanceLanguage?: string;
  safeSearch?: 'none' | 'moderate' | 'strict';
  isShorts?: boolean;
  page?: number;
  pageToken?: string;
  maxResults?: number;
  forceRefresh?: boolean;
}

export interface UnifiedSearchResult {
  videos: VideoItem[];
  cached: boolean;
  stale: boolean;
  fetchedAt: string | null;
  page: number;
  hasMore: boolean;
  nextPageToken: string | null;
  totalFilteredOut: number;
  providerStatus: ProviderStatusMap;
  errorCode?: string;
  notice?: string;
}

function applyProviderVerdicts(
  _provider: VideoProvider,
  items: RawProviderCandidate[],
  options: UnifiedSearchOptions,
  statusEntry: ProviderStatusEntry
): VideoItem[] {
  const accepted: VideoItem[] = [];
  let rejected = 0;

  for (const candidate of items) {
    if (options.orientation && options.orientation !== 'all') {
      if (options.orientation === 'vertical' && candidate.orientation !== 'vertical') {
        rejected++;
        continue;
      }
      if (options.orientation === 'horizontal' && candidate.orientation === 'vertical') {
        rejected++;
        continue;
      }
    }

    const verdict = evaluateVideoRelevance(candidate, {
      categorySlug: options.categorySlug,
      categoryName: options.categoryName,
      userQuery: options.userQuery,
    });

    if (verdict.accepted) {
      accepted.push(
        candidateToVideoItem(
          candidate,
          { categorySlug: options.categorySlug, categoryName: options.categoryName },
          verdict
        )
      );
    } else {
      rejected++;
    }
  }

  statusEntry.returnedCount = accepted.length;
  statusEntry.rejectedCount = rejected;
  return accepted;
}

function countByProvider(videos: VideoItem[], status: ProviderStatusMap): void {
  for (const v of videos) {
    if (v.provider === 'peertube') status.peertube.returnedCount += 1;
    else if (v.provider === 'odysee') status.odysee.returnedCount += 1;
    else if (v.provider === 'pixabay') status.pixabay.returnedCount += 1;
    else if (v.provider === 'dailymotion') status.dailymotion.returnedCount += 1;
    else if (v.provider === 'pexels') status.pexels.returnedCount += 1;
  }
}

export async function discoverUnifiedVideos(
  options: UnifiedSearchOptions
): Promise<UnifiedSearchResult> {
  const page = Math.max(1, options.page || 1);
  const nowMs = Date.now();
  const normalizedQuery = normalizeSearchQuery(options.query);
  const cacheKey = `v6:${options.cacheKey}:p${page}:${options.pageToken || '0'}`;

  // 1. Check in-memory warm cache
  const mem = memoryCache.get(cacheKey);
  if (!options.forceRefresh && mem && mem.expiresAtMs > nowMs) {
    return {
      videos: mem.videos,
      cached: true,
      stale: false,
      fetchedAt: mem.fetchedAt,
      page,
      hasMore: mem.hasMore,
      nextPageToken: mem.nextPageToken,
      totalFilteredOut: mem.totalFilteredOut,
      providerStatus: {
        peertube: { ...mem.providerStatus.peertube, state: 'cached' },
        odysee: { ...mem.providerStatus.odysee, state: 'cached' },
        pixabay: {
          ...mem.providerStatus.pixabay,
          state: mem.providerStatus.pixabay.configured ? 'cached' : 'unconfigured',
        },
        dailymotion: {
          ...mem.providerStatus.dailymotion,
          state: mem.providerStatus.dailymotion.configured ? 'cached' : 'unconfigured',
        },
        pexels: {
          ...mem.providerStatus.pexels,
          state: mem.providerStatus.pexels.configured ? 'cached' : 'unconfigured',
        },
      },
    };
  }

  // 2. Check Supabase persistent cache
  const dbEntry = await readSupabaseCache(cacheKey);
  if (!options.forceRefresh && dbEntry && !dbEntry.isExpired) {
    const status = createEmptyProviderStatus();
    status.peertube.state = 'cached';
    status.odysee.state = 'cached';
    if (status.pixabay.configured) status.pixabay.state = 'cached';
    if (status.dailymotion.configured) status.dailymotion.state = 'cached';
    if (status.pexels.configured) status.pexels.state = 'cached';
    countByProvider(dbEntry.payload, status);

    memoryCache.set(cacheKey, {
      videos: dbEntry.payload,
      providerStatus: status,
      totalFilteredOut: 0,
      nextPageToken: null,
      hasMore: dbEntry.payload.length >= 6,
      fetchedAt: dbEntry.fetchedAt,
      expiresAtMs: new Date(dbEntry.expiresAt).getTime(),
    });

    return {
      videos: dbEntry.payload,
      cached: true,
      stale: false,
      fetchedAt: dbEntry.fetchedAt,
      page,
      hasMore: dbEntry.payload.length >= 6,
      nextPageToken: null,
      totalFilteredOut: 0,
      providerStatus: status,
    };
  }

  // 3. Query active non-YouTube providers concurrently (PeerTube + Odysee primary; Dailymotion only when DAILYMOTION_PLAYER_ID is configured)
  const status = createEmptyProviderStatus();
  const filter = options.providerFilter || 'all';
  const wantPt = filter === 'all' || filter === 'peertube';
  const wantOdysee = filter === 'all' || filter === 'odysee';
  const wantDm = (filter === 'all' && isDailymotionConfigured()) || filter === 'dailymotion';
  const wantPixabay = filter === 'all' || filter === 'pixabay';
  const wantPexels = filter === 'all' || filter === 'pexels';

  const cleanQuery = sanitizeProviderQuery(normalizedQuery, 90);

  const explicitLangQuery =
    /\b(?:pinoy|tagalog|filipino|spanish|espanol|korean|chinese|japanese|hindi|arabic|french)\b/i.test(
      options.userQuery || ''
    );
  const effectiveLang = explicitLangQuery ? undefined : options.relevanceLanguage ?? 'en';

  const [ptSettled, odyseeSettled, dmSettled, pixabaySettled, pexelsSettled] =
    await Promise.allSettled([
      wantPt
        ? searchPeerTubeCandidates({
            query: cleanQuery,
            page,
            perPage: 16,
            order: options.order || 'relevance',
            videoDuration: options.videoDuration || 'any',
            language: effectiveLang,
          })
        : Promise.resolve(null),
      wantOdysee
        ? searchOdyseeCandidates({
            query: cleanQuery,
            page,
            perPage: 16,
            order: options.order || 'relevance',
            videoDuration: options.videoDuration || 'any',
          })
        : Promise.resolve(null),
      wantDm
        ? searchDailymotionCandidates({
            query: cleanQuery,
            page,
            perPage: options.maxResults || 20,
            order: options.order || 'relevance',
            videoDuration: options.videoDuration || 'any',
            isShorts: options.isShorts,
            language: effectiveLang,
          })
        : Promise.resolve(null),
      wantPixabay
        ? searchPixabayCandidates({
            query: cleanQuery.slice(0, 80),
            page,
            perPage: 10,
          })
        : Promise.resolve(null),
      wantPexels
        ? searchPexelsCandidates({
            query: cleanQuery.slice(0, 80),
            page,
            perPage: 10,
            orientation: options.orientation,
          })
        : Promise.resolve(null),
    ]);

  const collected: VideoItem[] = [];
  let hasMore = false;

  if (ptSettled.status === 'fulfilled' && ptSettled.value) {
    const r = ptSettled.value;
    status.peertube.state = r.state;
    status.peertube.message = r.message;
    if (r.state === 'ok') {
      collected.push(...applyProviderVerdicts('peertube', r.items, options, status.peertube));
      hasMore = hasMore || r.hasMore;
    }
  } else if (wantPt && ptSettled.status === 'rejected') {
    status.peertube.state = 'error';
    status.peertube.message = 'PeerTube request failed.';
  }

  if (odyseeSettled.status === 'fulfilled' && odyseeSettled.value) {
    const r = odyseeSettled.value;
    status.odysee.state = r.state;
    status.odysee.message = r.message;
    if (r.state === 'ok') {
      collected.push(...applyProviderVerdicts('odysee', r.items, options, status.odysee));
      hasMore = hasMore || r.hasMore;
    }
  } else if (wantOdysee && odyseeSettled.status === 'rejected') {
    status.odysee.state = 'error';
    status.odysee.message = 'Odysee request failed.';
  }

  if (dmSettled.status === 'fulfilled' && dmSettled.value) {
    const r = dmSettled.value;
    status.dailymotion.state = r.state;
    status.dailymotion.message = r.message;
    if (r.state === 'ok') {
      collected.push(...applyProviderVerdicts('dailymotion', r.items, options, status.dailymotion));
      hasMore = hasMore || r.hasMore;
    }
  } else if (wantDm && dmSettled.status === 'rejected') {
    status.dailymotion.state = 'error';
    status.dailymotion.message = 'Dailymotion request failed.';
  }

  if (pixabaySettled.status === 'fulfilled' && pixabaySettled.value) {
    const r = pixabaySettled.value;
    status.pixabay.state = r.state;
    status.pixabay.message = r.message;
    if (r.state === 'ok') {
      collected.push(...applyProviderVerdicts('pixabay', r.items, options, status.pixabay));
      hasMore = hasMore || r.hasMore;
    }
  } else if (wantPixabay && pixabaySettled.status === 'rejected') {
    status.pixabay.state = 'error';
    status.pixabay.message = 'Pixabay request failed.';
  }

  if (pexelsSettled.status === 'fulfilled' && pexelsSettled.value) {
    const r = pexelsSettled.value;
    status.pexels.state = r.state;
    status.pexels.message = r.message;
    if (r.state === 'ok') {
      collected.push(...applyProviderVerdicts('pexels', r.items, options, status.pexels));
      hasMore = hasMore || r.hasMore;
    }
  } else if (wantPexels && pexelsSettled.status === 'rejected') {
    status.pexels.state = 'error';
    status.pexels.message = 'Pexels request failed.';
  }

  const totalFilteredOut =
    status.peertube.rejectedCount +
    status.odysee.rejectedCount +
    status.dailymotion.rejectedCount +
    status.pixabay.rejectedCount +
    status.pexels.rejectedCount;

  const deduped = deduplicateVideos(collected);

  const sorted = [...deduped].sort((a, b) => {
    if (options.order === 'date') {
      const ta = a.publishedAt ? new Date(a.publishedAt).getTime() : 0;
      const tb = b.publishedAt ? new Date(b.publishedAt).getTime() : 0;
      return tb - ta;
    }
    if (options.order === 'viewCount') {
      return (b.viewCount || 0) - (a.viewCount || 0);
    }
    // Give verified AI short films & AI dramas a small priority boost
    const sa = (a.relevanceScore || 0) + (a.aiVerified ? 6 : 0);
    const sb = (b.relevanceScore || 0) + (b.aiVerified ? 6 : 0);
    return sb - sa;
  });

  const anyRateLimited =
    status.peertube.state === 'rate_limited' ||
    status.odysee.state === 'rate_limited' ||
    status.dailymotion.state === 'rate_limited' ||
    status.pixabay.state === 'rate_limited' ||
    status.pexels.state === 'rate_limited';

  if (sorted.length === 0 && anyRateLimited && dbEntry && dbEntry.payload.length > 0) {
    return {
      videos: dbEntry.payload,
      cached: true,
      stale: true,
      fetchedAt: dbEntry.fetchedAt,
      page,
      hasMore: false,
      nextPageToken: null,
      totalFilteredOut,
      providerStatus: status,
      errorCode: 'QUOTA_EXCEEDED',
      notice: 'A video provider hit its rate limit — showing cached dramas.',
    };
  }

  const fetchedAt = new Date().toISOString();
  memoryCache.set(cacheKey, {
    videos: sorted,
    providerStatus: status,
    totalFilteredOut,
    nextPageToken: null,
    hasMore,
    fetchedAt,
    expiresAtMs: nowMs + options.ttlSeconds * 1000,
  });

  if (sorted.length > 0) {
    await writeSupabaseCache(cacheKey, sorted, options.ttlSeconds);
  }

  const notices: string[] = [];
  if (status.peertube.state === 'rate_limited') notices.push('PeerTube rate limit reached.');
  if (status.odysee.state === 'rate_limited') notices.push('Odysee rate limit reached.');
  if (status.dailymotion.state === 'rate_limited') notices.push('Dailymotion rate limit reached.');
  if (status.pixabay.state === 'rate_limited') notices.push('Pixabay rate limit reached.');
  if (status.pexels.state === 'rate_limited') notices.push('Pexels rate limit reached.');

  return {
    videos: sorted,
    cached: false,
    stale: false,
    fetchedAt,
    page,
    hasMore,
    nextPageToken: null,
    totalFilteredOut,
    providerStatus: status,
    errorCode: anyRateLimited ? 'QUOTA_EXCEEDED' : undefined,
    notice: notices.length > 0 ? notices.join(' ') : undefined,
  };
}
