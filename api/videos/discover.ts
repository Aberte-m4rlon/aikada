import type { VercelRequest, VercelResponse } from '@vercel/node';
import { discoverUnifiedVideos, normalizeSearchQuery } from '../_lib/providers/unified.js';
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
    providerParam === 'peertube' ||
    providerParam === 'odysee' ||
    providerParam === 'pixabay' ||
    providerParam === 'dailymotion' ||
    providerParam === 'pexels'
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
    matchedCategory?.name || (isShorts ? 'Short Dramas' : rawQuery ? 'Drama Search' : 'Short Dramas');

  const effectiveQuery =
    rawQuery ||
    matchedCategory?.search_query ||
    (isShorts ? 'AI short drama' : 'AI short film');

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
    if (providerFilter === 'dailymotion' && !result.providerStatus.dailymotion.configured) {
      emptyReason = 'Dailymotion embeds require DAILYMOTION_PLAYER_ID from Dailymotion Studio.';
    } else if (providerFilter === 'pexels' && !result.providerStatus.pexels.configured) {
      emptyReason = 'Pexels API key not configured yet.';
    } else if (providerFilter === 'pixabay' && !result.providerStatus.pixabay.configured) {
      emptyReason = 'Pixabay API key not configured yet.';
    } else if (result.errorCode === 'QUOTA_EXCEEDED') {
      emptyReason = 'Rate limit reached. Try again later.';
    } else if (result.totalFilteredOut > 0) {
      emptyReason = `No AI short films or dramas matched "${rawQuery || effectiveCategoryName}".`;
    } else {
      emptyReason = `Try searching "AI short film", "revenge short film", or "AI horror short film".`;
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
    youtubeConfigured: false,
  };

  res.setHeader(
    'Cache-Control',
    forceRefresh ? 'no-store' : 'public, s-maxage=300, stale-while-revalidate=1200'
  );
  return res.status(200).json(response);
}
