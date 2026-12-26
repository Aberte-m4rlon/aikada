import { readSupabaseCache, writeSupabaseCache } from './supabaseServer.js';
import type { CachedSectionResult, VideoItem } from './types.js';

export type YouTubeErrorCode = 'NOT_CONFIGURED' | 'QUOTA_EXCEEDED' | 'KEY_INVALID' | 'API_ERROR';

export class YouTubeApiError extends Error {
  code: YouTubeErrorCode;
  status: number;

  constructor(code: YouTubeErrorCode, message: string, status = 500) {
    super(message);
    this.name = 'YouTubeApiError';
    this.code = code;
    this.status = status;
  }
}

interface MemoryCacheEntry {
  videos: VideoItem[];
  fetchedAt: string;
  expiresAtMs: number;
}

const memoryCache = new Map<string, MemoryCacheEntry>();

export function isYouTubeConfigured(): boolean {
  return Boolean(process.env.YOUTUBE_API_KEY && process.env.YOUTUBE_API_KEY.trim().length > 0);
}

export function decodeHtmlEntities(input: string): string {
  if (!input) return '';
  return input
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex: string) =>
      String.fromCodePoint(parseInt(hex, 16))
    )
    .replace(/&#(\d+);/g, (_, dec: string) => String.fromCodePoint(parseInt(dec, 10)));
}

export function parseIsoDuration(iso: string | undefined): { seconds: number; formatted: string } {
  if (!iso) return { seconds: 0, formatted: '' };
  if (iso === 'P0D') return { seconds: 0, formatted: 'LIVE' };

  const match = iso.match(/^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/);
  if (!match) return { seconds: 0, formatted: '' };

  const hours = parseInt(match[1] || '0', 10);
  const minutes = parseInt(match[2] || '0', 10);
  const seconds = parseInt(match[3] || '0', 10);
  const totalSeconds = hours * 3600 + minutes * 60 + seconds;

  if (totalSeconds === 0) return { seconds: 0, formatted: '' };

  if (hours > 0) {
    return {
      seconds: totalSeconds,
      formatted: `${hours}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`,
    };
  }
  return {
    seconds: totalSeconds,
    formatted: `${minutes}:${String(seconds).padStart(2, '0')}`,
  };
}

interface YouTubeErrorResponse {
  error?: {
    code?: number;
    message?: string;
    errors?: Array<{ reason?: string; message?: string }>;
  };
}

function mapYouTubeError(status: number, body: YouTubeErrorResponse): YouTubeApiError {
  const reasons = (body.error?.errors || []).map((e) => e.reason || '').filter(Boolean);
  const msg = body.error?.message || `YouTube API returned HTTP ${status}`;

  if (
    status === 429 ||
    reasons.some((r) =>
      ['quotaExceeded', 'dailyLimitExceeded', 'rateLimitExceeded', 'userRateLimitExceeded'].includes(
        r
      )
    )
  ) {
    return new YouTubeApiError(
      'QUOTA_EXCEEDED',
      'YouTube API daily quota reached. Showing cached discoveries until the quota resets.',
      429
    );
  }

  if (reasons.some((r) => ['keyInvalid', 'ipRefererBlocked', 'accessNotConfigured'].includes(r))) {
    return new YouTubeApiError(
      'KEY_INVALID',
      'YouTube Data API key is invalid or restricted for this request.',
      status
    );
  }

  return new YouTubeApiError('API_ERROR', msg, status);
}

interface YouTubeSearchItem {
  id?: { videoId?: string };
}

interface YouTubeVideoResource {
  id: string;
  snippet?: {
    title?: string;
    description?: string;
    channelId?: string;
    channelTitle?: string;
    publishedAt?: string;
    thumbnails?: Record<string, { url?: string; width?: number; height?: number }>;
  };
  contentDetails?: {
    duration?: string;
    contentRating?: {
      ytRating?: string;
    };
  };
  statistics?: {
    viewCount?: string;
    likeCount?: string;
  };
  status?: {
    privacyStatus?: string;
    embeddable?: boolean;
  };
}

function pickThumbnail(
  thumbs: Record<string, { url?: string }> | undefined,
  videoId: string
): { standard: string; high: string } {
  const fallback = `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
  const standard = thumbs?.medium?.url || thumbs?.high?.url || thumbs?.default?.url || fallback;
  const high =
    thumbs?.maxres?.url || thumbs?.standard?.url || thumbs?.high?.url || standard || fallback;
  return { standard, high };
}

function mapResourceToVideoItem(
  resource: YouTubeVideoResource,
  categorySlug: string,
  categoryName: string,
  forceShort = false
): VideoItem | null {
  const privacy = resource.status?.privacyStatus || 'public';
  if (privacy !== 'public') return null;

  const title = decodeHtmlEntities(resource.snippet?.title || 'Untitled Video');
  const description = decodeHtmlEntities(resource.snippet?.description || '');
  const channelTitle = decodeHtmlEntities(resource.snippet?.channelTitle || 'YouTube Creator');
  const { seconds, formatted } = parseIsoDuration(resource.contentDetails?.duration);
  const { standard, high } = pickThumbnail(resource.snippet?.thumbnails, resource.id);
  const ageRestricted = resource.contentDetails?.contentRating?.ytRating === 'ytAgeRestricted';
  const hasShortsTag = /#shorts\b/i.test(`${title} ${description}`);
  const isShort = forceShort || hasShortsTag || (seconds > 0 && seconds <= 180);

  return {
    id: resource.id,
    title,
    description,
    thumbnail: high,
    thumbnailHigh: high || standard,
    channelId: resource.snippet?.channelId || '',
    channelTitle,
    publishedAt: resource.snippet?.publishedAt || new Date().toISOString(),
    durationIso: resource.contentDetails?.duration || '',
    duration: formatted,
    durationSeconds: seconds,
    viewCount: resource.statistics?.viewCount ? parseInt(resource.statistics.viewCount, 10) : null,
    likeCount: resource.statistics?.likeCount ? parseInt(resource.statistics.likeCount, 10) : null,
    categorySlug,
    categoryName,
    embeddable: resource.status?.embeddable !== false,
    privacyStatus: privacy,
    ageRestricted,
    isShort,
    source: 'YouTube',
    youtubeUrl: `https://www.youtube.com/watch?v=${resource.id}`,
  };
}

export interface SearchOptions {
  query: string;
  maxResults?: number;
  order?: 'relevance' | 'date' | 'viewCount' | 'rating';
  videoDuration?: 'any' | 'short' | 'medium' | 'long';
  regionCode?: string;
  safeSearch?: 'none' | 'moderate' | 'strict';
  categorySlug?: string;
  categoryName?: string;
  isShorts?: boolean;
}

export async function searchYouTubeVideos(options: SearchOptions): Promise<VideoItem[]> {
  const apiKey = process.env.YOUTUBE_API_KEY?.trim();
  if (!apiKey) {
    throw new YouTubeApiError(
      'NOT_CONFIGURED',
      'YOUTUBE_API_KEY is not configured on the server.',
      503
    );
  }

  const maxResults = Math.max(1, Math.min(25, options.maxResults || 12));
  const searchParams = new URLSearchParams({
    part: 'snippet',
    type: 'video',
    videoEmbeddable: 'true',
    maxResults: String(maxResults),
    q: options.query,
    order: options.order || 'relevance',
    safeSearch: options.safeSearch || 'moderate',
    key: apiKey,
  });

  if (options.videoDuration && options.videoDuration !== 'any') {
    searchParams.set('videoDuration', options.videoDuration);
  }
  if (options.regionCode && options.regionCode.length === 2) {
    searchParams.set('regionCode', options.regionCode.toUpperCase());
  }

  const searchRes = await fetch(
    `https://www.googleapis.com/youtube/v3/search?${searchParams.toString()}`
  );
  if (!searchRes.ok) {
    const errBody = (await searchRes.json().catch(() => ({}))) as YouTubeErrorResponse;
    throw mapYouTubeError(searchRes.status, errBody);
  }

  const searchData = (await searchRes.json()) as { items?: YouTubeSearchItem[] };
  const videoIds = Array.from(
    new Set(
      (searchData.items || [])
        .map((item) => item.id?.videoId)
        .filter((id): id is string => Boolean(id && /^[a-zA-Z0-9_-]{11}$/.test(id)))
    )
  );

  if (videoIds.length === 0) return [];

  const detailParams = new URLSearchParams({
    part: 'snippet,contentDetails,statistics,status',
    id: videoIds.join(','),
    key: apiKey,
  });

  const detailRes = await fetch(
    `https://www.googleapis.com/youtube/v3/videos?${detailParams.toString()}`
  );
  if (!detailRes.ok) {
    const errBody = (await detailRes.json().catch(() => ({}))) as YouTubeErrorResponse;
    throw mapYouTubeError(detailRes.status, errBody);
  }

  const detailData = (await detailRes.json()) as { items?: YouTubeVideoResource[] };
  const resourceMap = new Map<string, YouTubeVideoResource>();
  for (const item of detailData.items || []) {
    resourceMap.set(item.id, item);
  }

  const categorySlug = options.categorySlug || 'explore';
  const categoryName = options.categoryName || 'AI Stories';

  const results: VideoItem[] = [];
  for (const id of videoIds) {
    const resource = resourceMap.get(id);
    if (!resource) continue;
    const mapped = mapResourceToVideoItem(resource, categorySlug, categoryName, Boolean(options.isShorts));
    if (mapped) results.push(mapped);
  }
  return results;
}

export async function fetchYouTubeVideoById(
  videoId: string,
  categorySlug = 'featured',
  categoryName = 'AI Story'
): Promise<VideoItem | null> {
  const apiKey = process.env.YOUTUBE_API_KEY?.trim();
  if (!apiKey) {
    throw new YouTubeApiError(
      'NOT_CONFIGURED',
      'YOUTUBE_API_KEY is not configured on the server.',
      503
    );
  }

  if (!/^[a-zA-Z0-9_-]{11}$/.test(videoId)) return null;

  const params = new URLSearchParams({
    part: 'snippet,contentDetails,statistics,status',
    id: videoId,
    key: apiKey,
  });

  const res = await fetch(`https://www.googleapis.com/youtube/v3/videos?${params.toString()}`);
  if (!res.ok) {
    const errBody = (await res.json().catch(() => ({}))) as YouTubeErrorResponse;
    throw mapYouTubeError(res.status, errBody);
  }

  const data = (await res.json()) as { items?: YouTubeVideoResource[] };
  const resource = data.items?.[0];
  if (!resource) return null;

  return mapResourceToVideoItem(resource, categorySlug, categoryName, false);
}

export async function cachedYouTubeFetch(
  cacheKey: string,
  ttlSeconds: number,
  fetcher: () => Promise<VideoItem[]>,
  forceRefresh = false
): Promise<CachedSectionResult> {
  const nowMs = Date.now();
  const memEntry = memoryCache.get(cacheKey);
  if (!forceRefresh && memEntry && memEntry.expiresAtMs > nowMs) {
    return {
      videos: memEntry.videos,
      cached: true,
      stale: false,
      fetchedAt: memEntry.fetchedAt,
    };
  }

  const dbEntry = await readSupabaseCache(cacheKey);
  if (!forceRefresh && dbEntry && !dbEntry.isExpired && dbEntry.payload.length > 0) {
    memoryCache.set(cacheKey, {
      videos: dbEntry.payload,
      fetchedAt: dbEntry.fetchedAt,
      expiresAtMs: new Date(dbEntry.expiresAt).getTime(),
    });
    return {
      videos: dbEntry.payload,
      cached: true,
      stale: false,
      fetchedAt: dbEntry.fetchedAt,
    };
  }

  try {
    const freshVideos = await fetcher();
    const fetchedAt = new Date().toISOString();
    memoryCache.set(cacheKey, {
      videos: freshVideos,
      fetchedAt,
      expiresAtMs: nowMs + ttlSeconds * 1000,
    });
    // Cache non-empty results in Supabase to protect daily quota
    if (freshVideos.length > 0) {
      await writeSupabaseCache(cacheKey, freshVideos, ttlSeconds);
    }
    return {
      videos: freshVideos,
      cached: false,
      stale: false,
      fetchedAt,
    };
  } catch (err) {
    const ytErr =
      err instanceof YouTubeApiError
        ? err
        : new YouTubeApiError('API_ERROR', (err as Error)?.message || 'YouTube discovery failed');

    if (dbEntry && dbEntry.payload.length > 0) {
      return {
        videos: dbEntry.payload,
        cached: true,
        stale: true,
        fetchedAt: dbEntry.fetchedAt,
        errorCode: ytErr.code,
        notice:
          ytErr.code === 'QUOTA_EXCEEDED'
            ? 'YouTube API quota reached — showing cached discoveries.'
            : 'Live refresh unavailable — showing cached discoveries.',
      };
    }

    if (memEntry && memEntry.videos.length > 0) {
      return {
        videos: memEntry.videos,
        cached: true,
        stale: true,
        fetchedAt: memEntry.fetchedAt,
        errorCode: ytErr.code,
        notice: ytErr.message,
      };
    }

    return {
      videos: [],
      cached: false,
      stale: false,
      fetchedAt: null,
      errorCode: ytErr.code,
      notice: ytErr.message,
    };
  }
}
