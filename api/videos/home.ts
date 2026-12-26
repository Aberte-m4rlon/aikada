import type { VercelRequest, VercelResponse } from '@vercel/node';
import {
  getActiveCategories,
  getAppSettings,
  getFeaturedVideos,
} from '../_lib/supabaseServer.js';
import type { HomeFeedResponse, HomeFeedSection, VideoItem } from '../_lib/types.js';
import { cachedYouTubeFetch, isYouTubeConfigured, searchYouTubeVideos } from '../_lib/youtube.js';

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

  const sectionResults = await Promise.all(
    standardCategories.map(async (cat): Promise<HomeFeedSection> => {
      const cacheKey = `cat:${cat.slug}:${settings.region_code}:${settings.safe_search}:${settings.max_results_per_category}:${encodeURIComponent(cat.search_query)}`;
      const result = await cachedYouTubeFetch(
        cacheKey,
        ttlSeconds,
        () =>
          searchYouTubeVideos({
            query: cat.search_query,
            maxResults: settings.max_results_per_category,
            order: cat.slug === 'trending' ? 'viewCount' : 'relevance',
            regionCode: settings.region_code,
            safeSearch: settings.safe_search,
            categorySlug: cat.slug,
            categoryName: cat.name,
            isShorts: false,
          }),
        forceRefresh
      );
      return {
        category: cat,
        videos: result.videos,
        cached: result.cached,
        stale: result.stale,
        fetchedAt: result.fetchedAt,
        errorCode: result.errorCode,
        notice: result.notice,
      };
    })
  );

  // Fetch Shorts feed cached separately
  let shorts: VideoItem[] = [];
  if (shortsCategory) {
    const shortsCacheKey = `shorts:${shortsCategory.slug}:${settings.region_code}:${settings.safe_search}:${encodeURIComponent(shortsCategory.search_query)}`;
    const shortsResult = await cachedYouTubeFetch(
      shortsCacheKey,
      ttlSeconds,
      () =>
        searchYouTubeVideos({
          query: shortsCategory.search_query,
          maxResults: 12,
          order: 'relevance',
          videoDuration: 'short',
          regionCode: settings.region_code,
          safeSearch: settings.safe_search,
          categorySlug: shortsCategory.slug,
          categoryName: shortsCategory.name,
          isShorts: true,
        }),
      forceRefresh
    );
    shorts = shortsResult.videos;
  }

  // Merge unique videos across categories sorted by newest publication date for Latest Discoveries
  const seenIds = new Set<string>();
  const allDiscovered: VideoItem[] = [];
  for (const section of sectionResults) {
    for (const video of section.videos) {
      if (!seenIds.has(video.id)) {
        seenIds.add(video.id);
        allDiscovered.push(video);
      }
    }
  }
  const latest = [...allDiscovered]
    .sort((a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime())
    .slice(0, 12);

  // Build Hero Carousel items from admin-pinned featured videos + top trending/drama videos
  const pinnedItems: VideoItem[] = pinnedRecords
    .filter((rec) => rec.video_data && rec.video_data.id)
    .map((rec) => ({
      ...rec.video_data,
      badgeText: rec.badge_text || 'Featured AI Story',
    }));

  const autoHeroPool: VideoItem[] = [];
  const trendingSec = sectionResults.find((s) => s.category.slug === 'trending');
  const pinoySec = sectionResults.find((s) => s.category.slug === 'pinoy-drama');
  const moviesSec = sectionResults.find((s) => s.category.slug === 'ai-movies');
  const horrorSec = sectionResults.find((s) => s.category.slug === 'horror');

  if (pinoySec?.videos[0]) autoHeroPool.push({ ...pinoySec.videos[0], badgeText: 'Pinoy AI Drama' });
  if (trendingSec?.videos[0]) autoHeroPool.push({ ...trendingSec.videos[0], badgeText: 'Trending #1' });
  if (moviesSec?.videos[0]) autoHeroPool.push({ ...moviesSec.videos[0], badgeText: 'AI Animated Movie' });
  if (horrorSec?.videos[0]) autoHeroPool.push({ ...horrorSec.videos[0], badgeText: 'Late Night Horror' });
  if (pinoySec?.videos[1]) autoHeroPool.push({ ...pinoySec.videos[1], badgeText: 'Featured Story' });

  let featured: VideoItem[] = [];
  if (settings.featured_mode === 'pinned_only' && pinnedItems.length > 0) {
    featured = pinnedItems;
  } else if (settings.featured_mode === 'auto_only') {
    featured = autoHeroPool;
  } else {
    const heroSeen = new Set<string>();
    for (const item of [...pinnedItems, ...autoHeroPool, ...allDiscovered.slice(0, 6)]) {
      if (!heroSeen.has(item.id)) {
        heroSeen.add(item.id);
        featured.push(item);
      }
      if (featured.length >= 6) break;
    }
  }

  const quotaExceeded = sectionResults.some((s) => s.errorCode === 'QUOTA_EXCEEDED');
  const anyStale = sectionResults.some((s) => s.stale);
  const firstNotice = sectionResults.find((s) => s.notice)?.notice;

  const payload: HomeFeedResponse = {
    settings,
    categories,
    featured,
    sections: sectionResults,
    latest,
    shorts,
    quotaExceeded,
    notice:
      quotaExceeded && anyStale
        ? 'YouTube API daily quota reached — displaying cached real discoveries.'
        : firstNotice,
    youtubeConfigured: isYouTubeConfigured(),
    fetchedAt: new Date().toISOString(),
  };

  res.setHeader(
    'Cache-Control',
    forceRefresh ? 'no-store' : 'public, s-maxage=900, stale-while-revalidate=3600'
  );
  return res.status(200).json(payload);
}
