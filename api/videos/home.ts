import type { VercelRequest, VercelResponse } from '@vercel/node';
import {
  createEmptyProviderStatus,
  discoverUnifiedVideos,
} from '../_lib/providers/unified.js';
import { isYouTubeConfigured } from '../_lib/providers/youtube.js';
import { deduplicateVideos } from '../_lib/relevance.js';
import {
  getActiveCategories,
  getAppSettings,
  getFeaturedVideos,
} from '../_lib/supabaseServer.js';
import type { HomeFeedResponse, HomeFeedSection, VideoItem } from '../_lib/types.js';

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
        order: cat.slug === 'trending-dramas' ? 'viewCount' : 'relevance',
        regionCode: settings.region_code,
        safeSearch: settings.safe_search,
        maxResults: 24,
        forceRefresh,
      });

      filteredOutTotal += result.totalFilteredOut;
      for (const p of ['youtube', 'pexels', 'pixabay'] as const) {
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

  // Fetch Shorts/Reels strictly filtered for vertical AI dramas
  let shorts: VideoItem[] = [];
  if (shortsCategory) {
    const shortsResult = await discoverUnifiedVideos({
      cacheKey: `shorts:${shortsCategory.slug}:${settings.region_code}:${settings.safe_search}:${encodeURIComponent(shortsCategory.search_query)}`,
      ttlSeconds,
      query: shortsCategory.search_query,
      categorySlug: shortsCategory.slug,
      categoryName: shortsCategory.name,
      orientation: 'vertical',
      videoDuration: 'short',
      isShorts: true,
      regionCode: settings.region_code,
      safeSearch: settings.safe_search,
      maxResults: 24,
      forceRefresh,
    });
    filteredOutTotal += shortsResult.totalFilteredOut;
    shorts = shortsResult.videos;
  }

  // Merge unique verified AI dramas across all sections
  const allVerified = deduplicateVideos(sectionResults.flatMap((s) => s.videos));

  // Latest Episodes: prioritize items with Episode/Part indicators, then newest publication date
  const latestEpisodes = [...allVerified]
    .sort((a, b) => {
      const aEp = a.episodeNumber !== null && a.episodeNumber !== undefined ? 1 : 0;
      const bEp = b.episodeNumber !== null && b.episodeNumber !== undefined ? 1 : 0;
      if (aEp !== bEp) return bEp - aEp;
      const ta = a.publishedAt ? new Date(a.publishedAt).getTime() : 0;
      const tb = b.publishedAt ? new Date(b.publishedAt).getTime() : 0;
      return tb - ta;
    })
    .slice(0, 12);

  // AI Mini Movies: strictly horizontal 16:9 verified dramas >= 3 minutes (or from ai-mini-movies)
  const miniMoviesSec = sectionResults.find((s) => s.category.slug === 'ai-mini-movies');
  const miniMovies = deduplicateVideos([
    ...(miniMoviesSec?.videos || []),
    ...allVerified.filter((v) => v.orientation !== 'vertical' && v.durationSeconds >= 240),
  ]).slice(0, 12);

  // Build Featured AI Drama Hero Carousel (horizontal 16:9 preferred + admin pins)
  const pinnedItems: VideoItem[] = pinnedRecords
    .filter((rec) => rec.video_data && rec.video_data.id)
    .map((rec) => ({
      ...rec.video_data,
      badgeText: rec.badge_text || 'Featured AI Drama',
    }));

  const trendingSec = sectionResults.find((s) => s.category.slug === 'trending-dramas');
  const pinoySec = sectionResults.find((s) => s.category.slug === 'pinoy-drama');
  const romanceSec = sectionResults.find((s) => s.category.slug === 'ai-romance');
  const revengeSec = sectionResults.find((s) => s.category.slug === 'ai-revenge');

  const autoHeroPool: VideoItem[] = [];
  const pickHorizontal = (arr: VideoItem[] = [], idx = 0) =>
    arr.filter((v) => v.orientation !== 'vertical')[idx] || arr[idx];

  const h1 = pickHorizontal(pinoySec?.videos, 0);
  const h2 = pickHorizontal(trendingSec?.videos, 0);
  const h3 = pickHorizontal(revengeSec?.videos, 0);
  const h4 = pickHorizontal(romanceSec?.videos, 0);
  const h5 = pickHorizontal(miniMovies, 0);

  if (h1) autoHeroPool.push({ ...h1, badgeText: 'Featured Pinoy AI Drama' });
  if (h2) autoHeroPool.push({ ...h2, badgeText: 'Trending AI Drama' });
  if (h3) autoHeroPool.push({ ...h3, badgeText: 'Top Revenge Story' });
  if (h4) autoHeroPool.push({ ...h4, badgeText: 'AI Romance Pick' });
  if (h5) autoHeroPool.push({ ...h5, badgeText: 'AI Mini Movie' });

  let featured: VideoItem[] = [];
  if (settings.featured_mode === 'pinned_only' && pinnedItems.length > 0) {
    featured = pinnedItems;
  } else if (settings.featured_mode === 'auto_only') {
    featured = deduplicateVideos(autoHeroPool).slice(0, 6);
  } else {
    featured = deduplicateVideos([...pinnedItems, ...autoHeroPool, ...allVerified.slice(0, 4)]).slice(
      0,
      6
    );
  }

  const quotaExceeded =
    aggStatus.youtube.state === 'rate_limited' ||
    aggStatus.pexels.state === 'rate_limited' ||
    aggStatus.pixabay.state === 'rate_limited';
  const anyStale = sectionResults.some((s) => s.stale);
  const firstNotice = sectionResults.find((s) => s.notice)?.notice;

  const payload: HomeFeedResponse = {
    settings,
    categories,
    featured,
    sections: sectionResults,
    latestEpisodes,
    miniMovies,
    shorts,
    latest: latestEpisodes,
    providerStatus: aggStatus,
    filteredOutTotal,
    quotaExceeded,
    notice:
      quotaExceeded && anyStale
        ? 'Provider rate limit reached — showing cached verified AI dramas.'
        : firstNotice,
    youtubeConfigured: isYouTubeConfigured(),
    fetchedAt: new Date().toISOString(),
  };

  res.setHeader(
    'Cache-Control',
    forceRefresh ? 'no-store' : 'public, s-maxage=600, stale-while-revalidate=1800'
  );
  return res.status(200).json(payload);
}
