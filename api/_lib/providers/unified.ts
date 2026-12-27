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
import { isPexelsConfigured, searchPexelsCandidates } from './pexels.js';
import { isPixabayConfigured, searchPixabayCandidates } from './pixabay.js';
import { isYouTubeConfigured, searchYouTubeCandidates } from './youtube.js';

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
    youtube: {
      provider: 'youtube',
      name: 'YouTube',
      configured: isYouTubeConfigured(),
      state: isYouTubeConfigured() ? 'ok' : 'unconfigured',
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
    pixabay: {
      provider: 'pixabay',
      name: 'Pixabay',
      configured: isPixabayConfigured(),
      state: isPixabayConfigured() ? 'ok' : 'unconfigured',
      message: isPixabayConfigured() ? undefined : 'Add PIXABAY_API_KEY in Vercel to enable.',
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

export async function discoverUnifiedVideos(
  options: UnifiedSearchOptions
): Promise<UnifiedSearchResult> {
  const page = Math.max(1, options.page || 1);
  const nowMs = Date.now();
  const normalizedQuery = normalizeSearchQuery(options.query);
  const cacheKey = `v3:${options.cacheKey}:p${page}:${options.pageToken || '0'}`;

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
        youtube: { ...mem.providerStatus.youtube, state: mem.providerStatus.youtube.configured ? 'cached' : 'unconfigured' },
        pexels: { ...mem.providerStatus.pexels, state: mem.providerStatus.pexels.configured ? 'cached' : 'unconfigured' },
        pixabay: { ...mem.providerStatus.pixabay, state: mem.providerStatus.pixabay.configured ? 'cached' : 'unconfigured' },
      },
    };
  }

  // 2. Check Supabase persistent cache (stores real filtered VideoItem arrays)
  const dbEntry = await readSupabaseCache(cacheKey);
  if (!options.forceRefresh && dbEntry && !dbEntry.isExpired) {
    const status = createEmptyProviderStatus();
    if (status.youtube.configured) status.youtube.state = 'cached';
    if (status.pexels.configured) status.pexels.state = 'cached';
    if (status.pixabay.configured) status.pixabay.state = 'cached';

    for (const v of dbEntry.payload) {
      const p: VideoProvider =
        v.provider === 'pexels' || v.provider === 'pixabay' ? v.provider : 'youtube';
      status[p].returnedCount += 1;
    }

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

  // 3. Query requested providers concurrently with fault isolation
  const status = createEmptyProviderStatus();
  const filter = options.providerFilter || 'all';
  const wantYt = filter === 'all' || filter === 'youtube';
  const wantPexels = filter === 'all' || filter === 'pexels';
  const wantPixabay = filter === 'all' || filter === 'pixabay';

  // Ensure stock-provider query stays simple & literal (use first OR clause because Pixabay ANDs terms)
  const primaryClause = normalizedQuery.split(/\s+OR\s+/i)[0] || normalizedQuery;
  const stockQuery = primaryClause
    .replace(/"/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80);

  const explicitLangQuery = /\b(?:pinoy|tagalog|filipino|spanish|korean|chinese|japanese)\b/i.test(
    options.userQuery || ''
  );
  const effectiveLang = explicitLangQuery ? undefined : options.relevanceLanguage ?? 'en';

  const [ytSettled, pexelsSettled, pixabaySettled] = await Promise.allSettled([
    wantYt
      ? searchYouTubeCandidates({
          query: normalizedQuery,
          maxResults: options.maxResults || 24,
          order: options.order || 'relevance',
          videoDuration: options.videoDuration || 'any',
          regionCode: options.regionCode,
          relevanceLanguage: effectiveLang,
          safeSearch: options.safeSearch,
          isShorts: options.isShorts,
          pageToken: options.pageToken,
        })
      : Promise.resolve(null),
    wantPexels
      ? searchPexelsCandidates({
          query: stockQuery,
          page,
          perPage: 12,
          orientation: options.orientation,
        })
      : Promise.resolve(null),
    wantPixabay
      ? searchPixabayCandidates({
          query: stockQuery,
          page,
          perPage: 12,
        })
      : Promise.resolve(null),
  ]);

  const collected: VideoItem[] = [];
  let nextPageToken: string | null = null;
  let hasMore = false;

  if (ytSettled.status === 'fulfilled' && ytSettled.value) {
    const r = ytSettled.value;
    status.youtube.state = r.state;
    status.youtube.message = r.message;
    if (r.state === 'ok') {
      collected.push(...applyProviderVerdicts('youtube', r.items, options, status.youtube));
      nextPageToken = r.nextPageToken || null;
      hasMore = hasMore || r.hasMore;
    }
  } else if (wantYt && ytSettled.status === 'rejected') {
    status.youtube.state = 'error';
    status.youtube.message = 'YouTube request failed.';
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

  const totalFilteredOut =
    status.youtube.rejectedCount + status.pexels.rejectedCount + status.pixabay.rejectedCount;

  // Deduplicate strictly by providerId, canonicalUrl, and title+creator
  const deduped = deduplicateVideos(collected);

  // Sort strictly verified items cleanly
  const sorted = [...deduped].sort((a, b) => {
    if (options.order === 'date') {
      const ta = a.publishedAt ? new Date(a.publishedAt).getTime() : 0;
      const tb = b.publishedAt ? new Date(b.publishedAt).getTime() : 0;
      return tb - ta;
    }
    if (options.order === 'viewCount') {
      return (b.viewCount || 0) - (a.viewCount || 0);
    }
    return (b.relevanceScore || 0) - (a.relevanceScore || 0);
  });

  const anyRateLimited =
    status.youtube.state === 'rate_limited' ||
    status.pexels.state === 'rate_limited' ||
    status.pixabay.state === 'rate_limited';

  // Stale cache fallback if providers hit rate limits and returned nothing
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
      notice: 'A video provider hit its rate limit — showing cached verified AI dramas.',
    };
  }

  const fetchedAt = new Date().toISOString();
  memoryCache.set(cacheKey, {
    videos: sorted,
    providerStatus: status,
    totalFilteredOut,
    nextPageToken,
    hasMore,
    fetchedAt,
    expiresAtMs: nowMs + options.ttlSeconds * 1000,
  });

  // Cache only non-empty verified arrays (or short-TTL empty? Better: cache non-empty for full TTL)
  if (sorted.length > 0) {
    await writeSupabaseCache(cacheKey, sorted, options.ttlSeconds);
  }

  const notices: string[] = [];
  if (status.youtube.state === 'rate_limited') {
    notices.push('YouTube daily quota reached.');
  } else if (status.youtube.state === 'error' && status.youtube.message) {
    notices.push(`YouTube: ${status.youtube.message}`);
  }
  if (status.pexels.state === 'rate_limited') notices.push('Pexels rate limit reached.');
  if (status.pixabay.state === 'rate_limited') notices.push('Pixabay rate limit reached.');

  return {
    videos: sorted,
    cached: false,
    stale: false,
    fetchedAt,
    page,
    hasMore,
    nextPageToken,
    totalFilteredOut,
    providerStatus: status,
    errorCode: anyRateLimited ? 'QUOTA_EXCEEDED' : undefined,
    notice: notices.length > 0 ? notices.join(' ') : undefined,
  };
}
