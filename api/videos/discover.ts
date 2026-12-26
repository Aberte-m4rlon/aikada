import type { VercelRequest, VercelResponse } from '@vercel/node';
import { discoverUnifiedVideos, normalizeSearchQuery } from '../_lib/providers/unified.js';
import { isYouTubeConfigured } from '../_lib/providers/youtube.js';
import { getActiveCategories, getAppSettings } from '../_lib/supabaseServer.js';
import type { CategoryConfig, DiscoveryResponse, VideoProvider } from '../_lib/types.js';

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
  const rawQuery = normalizeSearchQuery(getSingleParam(req.query.q));
  const orderParam = getSingleParam(req.query.order).trim();
  const durationParam = getSingleParam(req.query.duration).trim();
  const orientationParam = getSingleParam(req.query.orientation).trim().toLowerCase();
  const providerParam = getSingleParam(req.query.provider).trim().toLowerCase();
  const shortsFlag = getSingleParam(req.query.shorts) === '1';
  const forceRefresh = getSingleParam(req.query.refresh) === '1';
  const page = Math.max(1, parseInt(getSingleParam(req.query.page) || '1', 10) || 1);
  const pageToken = getSingleParam(req.query.pageToken).trim() || undefined;

  const order: 'relevance' | 'date' | 'viewCount' =
    orderParam === 'date' || orderParam === 'viewCount' ? orderParam : 'relevance';
  const videoDuration: 'any' | 'short' | 'medium' | 'long' =
    shortsFlag || durationParam === 'short'
      ? 'short'
      : durationParam === 'medium' || durationParam === 'long'
        ? durationParam
        : 'any';
  const orientation: 'all' | 'vertical' | 'horizontal' = shortsFlag
    ? 'vertical'
    : orientationParam === 'vertical' || orientationParam === 'horizontal'
      ? orientationParam
      : 'all';
  const providerFilter: 'all' | VideoProvider =
    providerParam === 'youtube' || providerParam === 'pexels' || providerParam === 'pixabay'
      ? providerParam
      : 'all';

  const [settings, categories] = await Promise.all([getAppSettings(), getActiveCategories()]);
  const ttlSeconds = Math.max(300, Math.round(settings.cache_ttl_hours * 3600));

  let matchedCategory: CategoryConfig | null = null;
  if (categorySlug && categorySlug !== 'all' && categorySlug !== 'latest') {
    matchedCategory = categories.find((c) => c.slug === categorySlug) || null;
  }

  const isShorts = shortsFlag || Boolean(matchedCategory?.is_shorts);
  const effectiveCategorySlug = matchedCategory?.slug || (isShorts ? 'shorts' : 'trending-dramas');
  const effectiveCategoryName =
    matchedCategory?.name || (isShorts ? 'AI Reels & Shorts' : rawQuery ? 'AI Drama Search' : 'AI Dramas');

  const effectiveQuery =
    rawQuery ||
    matchedCategory?.search_query ||
    (isShorts
      ? 'Pinoy AI drama shorts OR AI story shorts'
      : 'Pinoy AI drama OR AI generated drama OR AI short movie');

  const result = await discoverUnifiedVideos({
    cacheKey: `discover:${effectiveCategorySlug}:${providerFilter}:${orientation}:${order}:${videoDuration}:${isShorts ? '1' : '0'}:${settings.region_code}:${encodeURIComponent(effectiveQuery.toLowerCase())}`,
    ttlSeconds: rawQuery ? Math.min(ttlSeconds, 3600) : ttlSeconds,
    query: effectiveQuery,
    userQuery: rawQuery || undefined,
    categorySlug: effectiveCategorySlug,
    categoryName: effectiveCategoryName,
    providerFilter,
    orientation,
    order,
    videoDuration,
    regionCode: settings.region_code,
    safeSearch: settings.safe_search,
    isShorts,
    page,
    pageToken,
    maxResults: 24,
    forceRefresh,
  });

  let emptyReason: string | undefined;
  if (result.videos.length === 0) {
    if (providerFilter === 'pexels' && !result.providerStatus.pexels.configured) {
      emptyReason =
        'Pexels Video API key is not configured yet. Add PEXELS_API_KEY in Vercel environment variables to enable Pexels discovery.';
    } else if (providerFilter === 'pixabay' && !result.providerStatus.pixabay.configured) {
      emptyReason =
        'Pixabay Video API key is not configured yet. Add PIXABAY_API_KEY in Vercel environment variables to enable Pixabay discovery.';
    } else if (result.errorCode === 'QUOTA_EXCEEDED') {
      emptyReason = 'The selected video provider reached its rate limit. Try again later.';
    } else if (result.totalFilteredOut > 0) {
      emptyReason = `No verified AI drama videos matched "${rawQuery || effectiveCategoryName}". ${result.totalFilteredOut} unrelated or unverified result(s) were filtered out to keep AIKADA strictly focused on AI dramas.`;
    } else {
      emptyReason = `No verified AI drama videos matched "${rawQuery || effectiveCategoryName}". Try searching terms like "Pinoy AI drama", "AI revenge story", or "AI horror drama".`;
    }
  }

  const response: DiscoveryResponse = {
    videos: result.videos,
    query: effectiveQuery,
    category: matchedCategory,
    cached: result.cached,
    stale: result.stale,
    fetchedAt: result.fetchedAt,
    page: result.page,
    hasMore: result.hasMore,
    nextPageToken: result.nextPageToken,
    totalFilteredOut: result.totalFilteredOut,
    providerStatus: result.providerStatus,
    emptyReason,
    errorCode: result.errorCode,
    notice: result.notice,
    quotaExceeded: result.errorCode === 'QUOTA_EXCEEDED',
    youtubeConfigured: isYouTubeConfigured(),
  };

  res.setHeader(
    'Cache-Control',
    forceRefresh ? 'no-store' : 'public, s-maxage=300, stale-while-revalidate=1200'
  );
  return res.status(200).json(response);
}
