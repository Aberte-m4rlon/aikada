import type { RawProviderCandidate, VideoOrientation } from '../types.js';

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

interface YouTubeErrorBody {
  error?: {
    code?: number;
    message?: string;
    errors?: Array<{ reason?: string }>;
  };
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
    categoryId?: string;
    tags?: string[];
    thumbnails?: Record<string, { url?: string; width?: number; height?: number }>;
  };
  contentDetails?: {
    duration?: string;
    contentRating?: { ytRating?: string };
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

function mapResource(
  resource: YouTubeVideoResource,
  forceShort = false
): RawProviderCandidate | null {
  const privacy = resource.status?.privacyStatus || 'public';
  if (privacy !== 'public') return null;

  const title = decodeHtmlEntities(resource.snippet?.title || '');
  const description = decodeHtmlEntities(resource.snippet?.description || '');
  const channelTitle = decodeHtmlEntities(resource.snippet?.channelTitle || 'YouTube Creator');
  const channelId = resource.snippet?.channelId || '';
  const tags = (resource.snippet?.tags || []).map((t) => decodeHtmlEntities(t));
  const { seconds, formatted } = parseIsoDuration(resource.contentDetails?.duration);
  const { standard, high } = pickThumbnail(resource.snippet?.thumbnails, resource.id);
  const ageRestricted = resource.contentDetails?.contentRating?.ytRating === 'ytAgeRestricted';

  const hasShortsTag = /#shorts\b|#reels\b/i.test(`${title} ${description} ${tags.join(' ')}`);
  const isShort = forceShort || hasShortsTag || (seconds > 0 && seconds <= 180);
  const orientation: VideoOrientation = isShort ? 'vertical' : 'horizontal';
  const canonicalUrl = `https://www.youtube.com/watch?v=${resource.id}`;
  const creatorUrl = channelId ? `https://www.youtube.com/channel/${channelId}` : undefined;

  return {
    provider: 'youtube',
    providerId: resource.id,
    id: resource.id,
    title,
    description,
    tags,
    thumbnail: high,
    thumbnailHigh: high || standard,
    videoUrl: canonicalUrl,
    playerUrl: `https://www.youtube.com/embed/${resource.id}`,
    canonicalUrl,
    channelId,
    channelTitle,
    creatorUrl,
    publishedAt: resource.snippet?.publishedAt || null,
    durationIso: resource.contentDetails?.duration || '',
    duration: formatted,
    durationSeconds: seconds,
    viewCount: resource.statistics?.viewCount ? parseInt(resource.statistics.viewCount, 10) : null,
    likeCount: resource.statistics?.likeCount ? parseInt(resource.statistics.likeCount, 10) : null,
    youtubeCategoryId: resource.snippet?.categoryId,
    orientation,
    width: isShort ? 1080 : 1280,
    height: isShort ? 1920 : 720,
    embeddable: resource.status?.embeddable !== false,
    privacyStatus: privacy,
    ageRestricted,
    isShort,
    attribution: {
      text: `Video by ${channelTitle} on YouTube`,
      url: canonicalUrl,
      creatorName: channelTitle,
      creatorUrl,
      providerName: 'YouTube',
      providerUrl: 'https://www.youtube.com',
    },
  };
}

export interface YouTubeFetchOptions {
  query: string;
  maxResults?: number;
  order?: 'relevance' | 'date' | 'viewCount';
  videoDuration?: 'any' | 'short' | 'medium' | 'long';
  regionCode?: string;
  relevanceLanguage?: string;
  safeSearch?: 'none' | 'moderate' | 'strict';
  isShorts?: boolean;
  pageToken?: string;
}

export interface ProviderFetchResult {
  state: 'ok' | 'unconfigured' | 'rate_limited' | 'error';
  items: RawProviderCandidate[];
  nextPageToken?: string | null;
  hasMore: boolean;
  message?: string;
}

export async function searchYouTubeCandidates(
  options: YouTubeFetchOptions
): Promise<ProviderFetchResult> {
  const apiKey = process.env.YOUTUBE_API_KEY?.trim();
  if (!apiKey) {
    return {
      state: 'unconfigured',
      items: [],
      hasMore: false,
      message: 'YOUTUBE_API_KEY is not configured on the server.',
    };
  }

  const maxResults = Math.max(10, Math.min(25, options.maxResults || 22));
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
  if (options.relevanceLanguage) {
    searchParams.set('relevanceLanguage', options.relevanceLanguage);
  }
  if (options.pageToken) {
    searchParams.set('pageToken', options.pageToken);
  }

  try {
    const searchRes = await fetch(
      `https://www.googleapis.com/youtube/v3/search?${searchParams.toString()}`
    );

    if (!searchRes.ok) {
      const errBody = (await searchRes.json().catch(() => ({}))) as YouTubeErrorBody;
      const reasons = (errBody.error?.errors || []).map((e) => e.reason || '');
      if (
        searchRes.status === 429 ||
        reasons.some((r) =>
          ['quotaExceeded', 'dailyLimitExceeded', 'rateLimitExceeded', 'userRateLimitExceeded'].includes(
            r
          )
        )
      ) {
        return {
          state: 'rate_limited',
          items: [],
          hasMore: false,
          message: 'YouTube API daily quota reached.',
        };
      }
      return {
        state: 'error',
        items: [],
        hasMore: false,
        message: errBody.error?.message || `YouTube API returned HTTP ${searchRes.status}`,
      };
    }

    const searchData = (await searchRes.json()) as {
      items?: YouTubeSearchItem[];
      nextPageToken?: string;
    };

    const videoIds = Array.from(
      new Set(
        (searchData.items || [])
          .map((item) => item.id?.videoId)
          .filter((id): id is string => Boolean(id && /^[a-zA-Z0-9_-]{11}$/.test(id)))
      )
    );

    if (videoIds.length === 0) {
      return { state: 'ok', items: [], nextPageToken: null, hasMore: false };
    }

    const detailParams = new URLSearchParams({
      part: 'snippet,contentDetails,statistics,status',
      id: videoIds.join(','),
      key: apiKey,
    });

    const detailRes = await fetch(
      `https://www.googleapis.com/youtube/v3/videos?${detailParams.toString()}`
    );
    if (!detailRes.ok) {
      const errBody = (await detailRes.json().catch(() => ({}))) as YouTubeErrorBody;
      return {
        state: detailRes.status === 429 ? 'rate_limited' : 'error',
        items: [],
        hasMore: false,
        message: errBody.error?.message || `YouTube videos API returned HTTP ${detailRes.status}`,
      };
    }

    const detailData = (await detailRes.json()) as { items?: YouTubeVideoResource[] };
    const resourceMap = new Map<string, YouTubeVideoResource>();
    for (const item of detailData.items || []) {
      resourceMap.set(item.id, item);
    }

    const items: RawProviderCandidate[] = [];
    for (const id of videoIds) {
      const resource = resourceMap.get(id);
      if (!resource) continue;
      const mapped = mapResource(resource, Boolean(options.isShorts));
      if (mapped) items.push(mapped);
    }

    return {
      state: 'ok',
      items,
      nextPageToken: searchData.nextPageToken || null,
      hasMore: Boolean(searchData.nextPageToken),
    };
  } catch (err) {
    return {
      state: 'error',
      items: [],
      hasMore: false,
      message: (err as Error)?.message || 'YouTube network error',
    };
  }
}

export async function fetchYouTubeCandidateById(
  videoId: string
): Promise<RawProviderCandidate | null> {
  const apiKey = process.env.YOUTUBE_API_KEY?.trim();
  if (!apiKey || !/^[a-zA-Z0-9_-]{11}$/.test(videoId)) return null;

  const params = new URLSearchParams({
    part: 'snippet,contentDetails,statistics,status',
    id: videoId,
    key: apiKey,
  });

  try {
    const res = await fetch(`https://www.googleapis.com/youtube/v3/videos?${params.toString()}`);
    if (!res.ok) return null;
    const data = (await res.json()) as { items?: YouTubeVideoResource[] };
    const resource = data.items?.[0];
    return resource ? mapResource(resource, false) : null;
  } catch {
    return null;
  }
}
