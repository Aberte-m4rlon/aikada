import type { VercelRequest, VercelResponse } from '@vercel/node';
import {
  createEmptyProviderStatus,
  discoverUnifiedVideos,
} from '../_lib/providers/unified.js';
import { deduplicateVideos } from '../_lib/relevance.js';
import {
  getActiveCategories,
  getAppSettings,
  getFeaturedVideos,
} from '../_lib/supabaseServer.js';
import type { HomeFeedResponse, HomeFeedSection, VideoItem } from '../_lib/types.js';

function attachEpisodeCounts(videos: VideoItem[]): VideoItem[] {
  const seriesCounts = new Map<string, number>();
  const creatorCounts = new Map<string, number>();
  for (const v of videos) {
    if (v.seriesKey) seriesCounts.set(v.seriesKey, (seriesCounts.get(v.seriesKey) || 0) + 1);
    if (v.channelTitle) {
      const ck = `${v.provider}:${v.channelTitle.toLowerCase()}`;
      creatorCounts.set(ck, (creatorCounts.get(ck) || 0) + 1);
    }
  }
  return videos.map((v) => {
    const bySeries = v.seriesKey ? seriesCounts.get(v.seriesKey) || 0 : 0;
    const byCreator = v.channelTitle
      ? creatorCounts.get(`${v.provider}:${v.channelTitle.toLowerCase()}`) || 0
      : 0;
    const epCount =
      bySeries >= 2
        ? bySeries
        : v.episodeNumber && v.episodeNumber > 1
          ? v.episodeNumber
          : byCreator >= 2
            ? Math.min(byCreator, 12)
            : 1;
    return { ...v, episodeCount: epCount };
  });
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const forceRefresh = req.query.refresh === '1';

  const [settings, categories, pinnedRecords] = await Promise.all([
    getAppSettings(),
    getActiveCategories(),
    getFeaturedVideos(),
  ]);

  const ttlSeconds = Math.max(300, Math.round(settings.cache_ttl_hours * 3600));
  const standardCategories = categories.filter((c) => !c.is_shorts);
  const shortsCategory = categories.find((c) => c.is_shorts);

  const aggStatus = createEmptyProviderStatus();
  let filteredOutTotal = 0;

  const sectionResults = await Promise.all(
    standardCategories.map(async (cat): Promise<HomeFeedSection> => {
      const result = await discoverUnifiedVideos({
        cacheKey: `home:${cat.slug}:${settings.region_code}:${settings.safe_search}:${encodeURIComponent(cat.search_query)}`,
        ttlSeconds,
        query: cat.search_query,
        categorySlug: cat.slug,
        categoryName: cat.name,
        order: 'relevance',
        regionCode: settings.region_code,
        relevanceLanguage: 'en',
        safeSearch: settings.safe_search,
        maxResults: 24,
        forceRefresh,
      });

      filteredOutTotal += result.totalFilteredOut;
      for (const p of ['peertube', 'odysee', 'pixabay', 'dailymotion', 'pexels'] as const) {
        aggStatus[p].returnedCount += result.providerStatus[p].returnedCount;
        aggStatus[p].rejectedCount += result.providerStatus[p].rejectedCount;
        if (result.providerStatus[p].state === 'rate_limited') aggStatus[p].state = 'rate_limited';
        else if (result.providerStatus[p].state === 'error' && aggStatus[p].state === 'ok') {
          aggStatus[p].state = 'error';
          aggStatus[p].message = result.providerStatus[p].message;
        }
      }

      return {
        category: cat,
        videos: result.videos.slice(0, settings.max_results_per_category),
        cached: result.cached,
        stale: result.stale,
        fetchedAt: result.fetchedAt,
        filteredOutCount: result.totalFilteredOut,
        errorCode: result.errorCode,
        notice: result.notice,
      };
    })
  );

  let shorts: VideoItem[] = [];
  if (shortsCategory) {
    const shortsResult = await discoverUnifiedVideos({
      cacheKey: `shorts:${shortsCategory.slug}:${settings.region_code}:${settings.safe_search}:${encodeURIComponent(shortsCategory.search_query)}`,
      ttlSeconds,
      query: shortsCategory.search_query,
      categorySlug: shortsCategory.slug,
      categoryName: shortsCategory.name,
      orientation: 'all',
      videoDuration: 'short',
      isShorts: true,
      regionCode: settings.region_code,
      relevanceLanguage: 'en',
      safeSearch: settings.safe_search,
      maxResults: 24,
      forceRefresh,
    });
    filteredOutTotal += shortsResult.totalFilteredOut;
    for (const p of ['peertube', 'odysee', 'pixabay', 'dailymotion', 'pexels'] as const) {
      aggStatus[p].returnedCount += shortsResult.providerStatus[p].returnedCount;
      aggStatus[p].rejectedCount += shortsResult.providerStatus[p].rejectedCount;
    }
    shorts = [...shortsResult.videos].sort((a, b) => {
      const va = a.orientation === 'vertical' ? 1 : 0;
      const vb = b.orientation === 'vertical' ? 1 : 0;
      if (va !== vb) return vb - va;
      const aa = a.aiVerified ? 1 : 0;
      const ab = b.aiVerified ? 1 : 0;
      if (aa !== ab) return ab - aa;
      return (b.relevanceScore || 0) - (a.relevanceScore || 0);
    });
  }

  // Enrich episodeCount across merged verified pool
  const enrichedPool = attachEpisodeCounts(
    deduplicateVideos(sectionResults.flatMap((s) => s.videos))
  );
  const countMap = new Map(enrichedPool.map((v) => [v.id, v.episodeCount || 1]));

  const enrichedSections: HomeFeedSection[] = sectionResults.map((sec) => ({
    ...sec,
    videos: sec.videos.map((v) => ({ ...v, episodeCount: countMap.get(v.id) || 1 })),
  }));

  const trendingSec = enrichedSections.find((s) => s.category.slug === 'trending-dramas');
  const billionaireSec = enrichedSections.find((s) => s.category.slug === 'billionaire');
  const revengeSec = enrichedSections.find((s) => s.category.slug === 'revenge');
  const romanceSec = enrichedSections.find((s) => s.category.slug === 'romance');
  const fantasySec = enrichedSections.find((s) => s.category.slug === 'fantasy');
  const mafiaSec = enrichedSections.find((s) => s.category.slug === 'mafia');
  const miniMoviesSec = enrichedSections.find((s) => s.category.slug === 'ai-mini-movies');

  const trending = trendingSec?.videos?.length
    ? trendingSec.videos.slice(0, 12)
    : [...enrichedPool].sort((a, b) => (b.relevanceScore || 0) - (a.relevanceScore || 0)).slice(0, 12);

  const popularThisWeek = [...enrichedPool]
    .sort((a, b) => (b.viewCount || 0) - (a.viewCount || 0))
    .slice(0, 12);

  const newReleases = [...enrichedPool]
    .sort((a, b) => {
      const ta = a.publishedAt ? new Date(a.publishedAt).getTime() : 0;
      const tb = b.publishedAt ? new Date(b.publishedAt).getTime() : 0;
      return tb - ta;
    })
    .slice(0, 12);

  const latestEpisodes = [...enrichedPool]
    .sort((a, b) => {
      const aEp = a.episodeNumber !== null && a.episodeNumber !== undefined ? 1 : 0;
      const bEp = b.episodeNumber !== null && b.episodeNumber !== undefined ? 1 : 0;
      if (aEp !== bEp) return bEp - aEp;
      const ta = a.publishedAt ? new Date(a.publishedAt).getTime() : 0;
      const tb = b.publishedAt ? new Date(b.publishedAt).getTime() : 0;
      return tb - ta;
    })
    .slice(0, 12);

  // Round-robin across genres so Recently Added feels richly diverse
  const recentlyAdded: VideoItem[] = [];
  const addedIds = new Set<string>();
  const nonTrendingSecs = enrichedSections.filter((s) => s.category.slug !== 'trending-dramas');
  for (let round = 0; round < 3; round++) {
    for (const sec of nonTrendingSecs) {
      const pick = sec.videos[round];
      if (pick && !addedIds.has(pick.id)) {
        addedIds.add(pick.id);
        recentlyAdded.push(pick);
      }
      if (recentlyAdded.length >= 12) break;
    }
    if (recentlyAdded.length >= 12) break;
  }

  const miniMovies = deduplicateVideos([
    ...(miniMoviesSec?.videos || []),
    ...enrichedPool.filter((v) => v.orientation !== 'vertical' && v.durationSeconds >= 240),
  ]).slice(0, 12);

  const pinnedItems: VideoItem[] = pinnedRecords
    .filter((rec) => rec.video_data && rec.video_data.id && rec.video_data.provider !== 'youtube')
    .map((rec) => ({
      ...rec.video_data,
      badgeText: rec.badge_text || 'Featured',
    }));

  const pickHero = (arr: VideoItem[] = [], idx = 0) =>
    arr.filter((v) => v.aiVerified && v.orientation !== 'vertical')[idx] ||
    arr.filter((v) => v.orientation !== 'vertical')[idx] ||
    arr[idx];

  const autoHeroPool: VideoItem[] = [];
  const h1 = pickHero(billionaireSec?.videos, 0);
  const h2 = pickHero(revengeSec?.videos, 0);
  const h3 = pickHero(romanceSec?.videos, 0);
  const h4 = pickHero(fantasySec?.videos, 0);
  const h5 = pickHero(mafiaSec?.videos, 0);
  const h6 = pickHero(miniMovies, 0);

  if (h1) autoHeroPool.push({ ...h1, badgeText: 'Billionaire' });
  if (h2) autoHeroPool.push({ ...h2, badgeText: 'Revenge' });
  if (h3) autoHeroPool.push({ ...h3, badgeText: 'Romance' });
  if (h4) autoHeroPool.push({ ...h4, badgeText: 'Fantasy' });
  if (h5) autoHeroPool.push({ ...h5, badgeText: 'Mafia' });
  if (h6) autoHeroPool.push({ ...h6, badgeText: 'AI Film' });

  let featured: VideoItem[] = [];
  if (settings.featured_mode === 'pinned_only' && pinnedItems.length > 0) {
    featured = pinnedItems;
  } else if (settings.featured_mode === 'auto_only') {
    featured = deduplicateVideos(autoHeroPool).slice(0, 6);
  } else {
    featured = deduplicateVideos([...pinnedItems, ...autoHeroPool, ...enrichedPool.slice(0, 4)]).slice(
      0,
      6
    );
  }

  const quotaExceeded =
    aggStatus.peertube.state === 'rate_limited' ||
    aggStatus.odysee.state === 'rate_limited' ||
    aggStatus.pixabay.state === 'rate_limited' ||
    aggStatus.dailymotion.state === 'rate_limited' ||
    aggStatus.pexels.state === 'rate_limited';
  const anyStale = enrichedSections.some((s) => s.stale);
  const firstNotice = enrichedSections.find((s) => s.notice)?.notice;

  const payload: HomeFeedResponse = {
    settings,
    categories,
    featured,
    trending,
    popularThisWeek,
    newReleases,
    recentlyAdded,
    sections: enrichedSections,
    latestEpisodes,
    miniMovies,
    shorts,
    latest: newReleases,
    providerStatus: aggStatus,
    filteredOutTotal,
    quotaExceeded,
    notice:
      quotaExceeded && anyStale
        ? 'Provider rate limit reached — showing cached dramas.'
        : firstNotice,
    youtubeConfigured: false,
    fetchedAt: new Date().toISOString(),
  };

  res.setHeader(
    'Cache-Control',
    forceRefresh ? 'no-store' : 'public, s-maxage=600, stale-while-revalidate=1800'
  );
  return res.status(200).json(payload);
}
