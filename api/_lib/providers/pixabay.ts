import type { RawProviderCandidate, VideoOrientation } from '../types.js';
import type { ProviderFetchResult } from './youtube.js';

export function isPixabayConfigured(): boolean {
  return Boolean(process.env.PIXABAY_API_KEY && process.env.PIXABAY_API_KEY.trim().length > 0);
}

interface PixabayVideoVariant {
  url?: string;
  width?: number;
  height?: number;
  thumbnail?: string;
}

interface PixabayVideoHit {
  id: number;
  pageURL?: string;
  type?: string;
  tags?: string;
  duration?: number;
  picture_id?: string;
  user_id?: number;
  user?: string;
  views?: number;
  likes?: number;
  videos?: {
    large?: PixabayVideoVariant;
    medium?: PixabayVideoVariant;
    small?: PixabayVideoVariant;
    tiny?: PixabayVideoVariant;
  };
}

function formatSeconds(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${String(r).padStart(2, '0')}`;
}

function mapPixabayItem(hit: PixabayVideoHit): RawProviderCandidate | null {
  const variant = hit.videos?.medium?.url
    ? hit.videos.medium
    : hit.videos?.large?.url
      ? hit.videos.large
      : hit.videos?.small?.url
        ? hit.videos.small
        : null;
  if (!variant?.url) return null;

  const w = variant.width || 1280;
  const h = variant.height || 720;
  const orientation: VideoOrientation =
    h > w * 1.1 ? 'vertical' : Math.abs(h - w) < 60 ? 'square' : 'horizontal';
  const durationSec = Math.max(0, Math.floor(hit.duration || 0));
  const tags = (hit.tags || '')
    .split(',')
    .map((t) => t.trim())
    .filter(Boolean);
  const title = tags.length > 0 ? tags.slice(0, 4).join(' · ') : `Pixabay Video ${hit.id}`;
  const creatorName = hit.user?.trim() || 'Pixabay Creator';
  const canonicalUrl = hit.pageURL || `https://pixabay.com/videos/id-${hit.id}/`;
  const creatorUrl = hit.user_id
    ? `https://pixabay.com/users/${encodeURIComponent(creatorName)}-${hit.user_id}/`
    : 'https://pixabay.com';
  const thumbnail =
    hit.videos?.large?.thumbnail ||
    hit.videos?.medium?.thumbnail ||
    hit.videos?.small?.thumbnail ||
    variant.thumbnail ||
    (hit.picture_id ? `https://i.vimeocdn.com/video/${hit.picture_id}_640x360.jpg` : '');

  return {
    provider: 'pixabay',
    providerId: String(hit.id),
    id: `pixabay:${hit.id}`,
    title,
    description: tags.join(', '),
    tags,
    thumbnail,
    thumbnailHigh: thumbnail,
    videoUrl: variant.url,
    playerUrl: variant.url,
    canonicalUrl,
    channelId: String(hit.user_id || ''),
    channelTitle: creatorName,
    creatorUrl,
    publishedAt: null,
    durationIso: `PT${durationSec}S`,
    duration: durationSec > 0 ? formatSeconds(durationSec) : '',
    durationSeconds: durationSec,
    viewCount: typeof hit.views === 'number' ? hit.views : null,
    likeCount: typeof hit.likes === 'number' ? hit.likes : null,
    width: w,
    height: h,
    orientation,
    embeddable: true,
    privacyStatus: 'public',
    ageRestricted: false,
    isShort: orientation === 'vertical' || (durationSec > 0 && durationSec <= 90),
    attribution: {
      text: `Video by ${creatorName} on Pixabay`,
      url: canonicalUrl,
      creatorName,
      creatorUrl,
      providerName: 'Pixabay',
      providerUrl: 'https://pixabay.com',
    },
  };
}

export async function fetchPixabayCandidateById(
  providerId: string
): Promise<RawProviderCandidate | null> {
  const apiKey = process.env.PIXABAY_API_KEY?.trim();
  if (!apiKey || !/^\d+$/.test(providerId)) return null;

  try {
    const res = await fetch(
      `https://pixabay.com/api/videos/?key=${encodeURIComponent(apiKey)}&id=${encodeURIComponent(providerId)}`
    );
    if (!res.ok) return null;
    const data = (await res.json()) as { hits?: PixabayVideoHit[] };
    return data.hits?.[0] ? mapPixabayItem(data.hits[0]) : null;
  } catch {
    return null;
  }
}

export async function searchPixabayCandidates(options: {
  query: string;
  page?: number;
  perPage?: number;
}): Promise<ProviderFetchResult> {
  const apiKey = process.env.PIXABAY_API_KEY?.trim();
  if (!apiKey) {
    return {
      state: 'unconfigured',
      items: [],
      hasMore: false,
      message: 'PIXABAY_API_KEY is not configured yet.',
    };
  }

  const params = new URLSearchParams({
    key: apiKey,
    q: options.query.slice(0, 95),
    per_page: String(Math.max(5, Math.min(20, options.perPage || 12))),
    page: String(Math.max(1, options.page || 1)),
    safesearch: 'true',
    video_type: 'all',
  });

  try {
    const res = await fetch(`https://pixabay.com/api/videos/?${params.toString()}`);

    if (res.status === 429) {
      return {
        state: 'rate_limited',
        items: [],
        hasMore: false,
        message: 'Pixabay API rate limit reached.',
      };
    }
    if (!res.ok) {
      return {
        state: 'error',
        items: [],
        hasMore: false,
        message: `Pixabay API returned HTTP ${res.status}`,
      };
    }

    const data = (await res.json()) as {
      totalHits?: number;
      hits?: PixabayVideoHit[];
    };
    const items = (data.hits || [])
      .map(mapPixabayItem)
      .filter((item): item is RawProviderCandidate => item !== null);
    const page = Math.max(1, options.page || 1);
    const perPage = Math.max(5, Math.min(20, options.perPage || 12));

    return {
      state: 'ok',
      items,
      hasMore: (data.totalHits || 0) > page * perPage,
    };
  } catch (err) {
    return {
      state: 'error',
      items: [],
      hasMore: false,
      message: (err as Error)?.message || 'Pixabay network error',
    };
  }
}
