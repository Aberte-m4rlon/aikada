import type { VercelRequest, VercelResponse } from '@vercel/node';
import { getActiveCategories, getAppSettings } from '../_lib/supabaseServer.js';
import type { CategoryConfig, DiscoveryResponse } from '../_lib/types.js';
import { cachedYouTubeFetch, isYouTubeConfigured, searchYouTubeVideos } from '../_lib/youtube.js';

function getSingleParam(val: string | string[] | undefined): string {
  if (Array.isArray(val)) return val[0] || '';
  return val || '';
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const categorySlug = getSingleParam(req.query.category).trim().toLowerCase();
  const rawQuery = getSingleParam(req.query.q).trim();
  const orderParam = getSingleParam(req.query.order).trim();
  const durationParam = getSingleParam(req.query.duration).trim();
  const shortsFlag = getSingleParam(req.query.shorts) === '1';
  const forceRefresh = getSingleParam(req.query.refresh) === '1';

  const order: 'relevance' | 'date' | 'viewCount' =
    orderParam === 'date' || orderParam === 'viewCount' ? orderParam : 'relevance';
  const videoDuration: 'any' | 'short' | 'medium' | 'long' =
    shortsFlag || durationParam === 'short'
      ? 'short'
      : durationParam === 'medium' || durationParam === 'long'
        ? durationParam
        : 'any';

  const [settings, categories] = await Promise.all([getAppSettings(), getActiveCategories()]);
  const ttlSeconds = Math.max(300, Math.round(settings.cache_ttl_hours * 3600));

  let matchedCategory: CategoryConfig | null = null;
  if (categorySlug && categorySlug !== 'all' && categorySlug !== 'latest') {
    matchedCategory = categories.find((c) => c.slug === categorySlug) || null;
  }

  const effectiveQuery =
    rawQuery ||
    matchedCategory?.search_query ||
    (shortsFlag ? 'Pinoy AI drama shorts OR AI story shorts' : 'Pinoy AI drama OR AI short films');

  const isShorts = shortsFlag || Boolean(matchedCategory?.is_shorts);
  const effectiveCategorySlug = matchedCategory?.slug || (isShorts ? 'shorts' : 'explore');
  const effectiveCategoryName = matchedCategory?.name || (isShorts ? 'AI Shorts' : 'Search Results');

  const cacheKey = `discover:${effectiveCategorySlug}:${order}:${videoDuration}:${isShorts ? '1' : '0'}:${settings.region_code}:${encodeURIComponent(effectiveQuery.toLowerCase())}`;

  const result = await cachedYouTubeFetch(
    cacheKey,
    rawQuery ? Math.min(ttlSeconds, 3600) : ttlSeconds,
    () =>
      searchYouTubeVideos({
        query: effectiveQuery,
        maxResults: isShorts ? 18 : Math.min(24, Math.max(12, settings.max_results_per_category)),
        order,
        videoDuration,
        regionCode: settings.region_code,
        safeSearch: settings.safe_search,
        categorySlug: effectiveCategorySlug,
        categoryName: effectiveCategoryName,
        isShorts,
      }),
    forceRefresh
  );

  const response: DiscoveryResponse = {
    videos: result.videos,
    query: effectiveQuery,
    category: matchedCategory,
    cached: result.cached,
    stale: result.stale,
    fetchedAt: result.fetchedAt,
    errorCode: result.errorCode,
    notice: result.notice,
    quotaExceeded: result.errorCode === 'QUOTA_EXCEEDED',
    youtubeConfigured: isYouTubeConfigured(),
  };

  res.setHeader(
    'Cache-Control',
    forceRefresh ? 'no-store' : 'public, s-maxage=600, stale-while-revalidate=1800'
  );
  return res.status(200).json(response);
}
