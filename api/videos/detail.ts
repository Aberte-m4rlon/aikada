import type { VercelRequest, VercelResponse } from '@vercel/node';
import {
  getActiveCategories,
  getAppSettings,
  readRecentCachedVideos,
  readSupabaseCache,
} from '../_lib/supabaseServer.js';
import type { VideoDetailResponse, VideoItem } from '../_lib/types.js';
import {
  cachedYouTubeFetch,
  fetchYouTubeVideoById,
  searchYouTubeVideos,
} from '../_lib/youtube.js';

function getSingleParam(val: string | string[] | undefined): string {
  if (Array.isArray(val)) return val[0] || '';
  return val || '';
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const videoId = getSingleParam(req.query.id).trim();
  const categorySlug = getSingleParam(req.query.category).trim().toLowerCase();

  if (!/^[a-zA-Z0-9_-]{11}$/.test(videoId)) {
    return res.status(400).json({ error: 'Invalid YouTube video ID' });
  }

  const [settings, categories] = await Promise.all([getAppSettings(), getActiveCategories()]);
  const matchedCategory = categories.find((c) => c.slug === categorySlug);

  const detailResult = await cachedYouTubeFetch(
    `video:${videoId}`,
    3600 * 6,
    async () => {
      const item = await fetchYouTubeVideoById(
        videoId,
        matchedCategory?.slug || 'featured',
        matchedCategory?.name || 'AI Story'
      );
      return item ? [item] : [];
    },
    false
  );

  const video: VideoItem | null = detailResult.videos[0] || null;

  // Build related videos from matching category cache first to save API quota
  let related: VideoItem[] = [];
  if (matchedCategory) {
    const catCacheKey = `cat:${matchedCategory.slug}:${settings.region_code}:${settings.safe_search}:${settings.max_results_per_category}:${encodeURIComponent(matchedCategory.search_query)}`;
    const cachedCat = await readSupabaseCache(catCacheKey);
    if (cachedCat?.payload?.length) {
      related = cachedCat.payload.filter((v) => v.id !== videoId).slice(0, 10);
    }
  }

  if (related.length < 4) {
    const recentCached = await readRecentCachedVideos(14);
    const seen = new Set([videoId, ...related.map((v) => v.id)]);
    for (const v of recentCached) {
      if (!seen.has(v.id)) {
        seen.add(v.id);
        related.push(v);
        if (related.length >= 10) break;
      }
    }
  }

  if (related.length < 4 && video) {
    const relatedQuery = matchedCategory?.search_query || `${video.title.split('|')[0].slice(0, 40)} AI`;
    const relatedResult = await cachedYouTubeFetch(
      `related:${videoId}`,
      3600 * 6,
      () =>
        searchYouTubeVideos({
          query: relatedQuery,
          maxResults: 10,
          regionCode: settings.region_code,
          safeSearch: settings.safe_search,
          categorySlug: video.categorySlug,
          categoryName: video.categoryName,
        }),
      false
    );
    const seen = new Set([videoId, ...related.map((v) => v.id)]);
    for (const v of relatedResult.videos) {
      if (!seen.has(v.id)) {
        seen.add(v.id);
        related.push(v);
      }
    }
  }

  const response: VideoDetailResponse = {
    video,
    related: related.slice(0, 10),
    cached: detailResult.cached,
    stale: detailResult.stale,
    errorCode: detailResult.errorCode,
    notice: detailResult.notice,
  };

  res.setHeader('Cache-Control', 'public, s-maxage=900, stale-while-revalidate=3600');
  return res.status(200).json(response);
}
