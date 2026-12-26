import type { RawProviderCandidate, VideoOrientation } from '../types.js';
import type { ProviderFetchResult } from './youtube.js';

export function isPexelsConfigured(): boolean {
  return Boolean(process.env.PEXELS_API_KEY && process.env.PEXELS_API_KEY.trim().length > 0);
}

interface PexelsVideoFile {
  id: number;
  quality?: string;
  file_type?: string;
  width?: number;
  height?: number;
  link?: string;
}

interface PexelsVideoItem {
  id: number;
  width?: number;
  height?: number;
  duration?: number;
  url?: string;
  image?: string;
  tags?: string[];
  user?: {
    id?: number;
    name?: string;
    url?: string;
  };
  video_files?: PexelsVideoFile[];
}

function formatSeconds(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${String(r).padStart(2, '0')}`;
}

function pickBestMp4(files: PexelsVideoFile[] = []): PexelsVideoFile | null {
  const mp4s = files.filter((f) => f.file_type === 'video/mp4' && f.link);
  if (mp4s.length === 0) return null;
  return (
    mp4s.find((f) => f.quality === 'hd' && (f.width || 0) <= 1920) ||
    mp4s.find((f) => f.quality === 'sd') ||
    mp4s[0]
  );
}

function mapPexelsItem(video: PexelsVideoItem): RawProviderCandidate | null {
  const bestFile = pickBestMp4(video.video_files);
  if (!bestFile?.link) return null;

  const w = video.width || bestFile.width || 1280;
  const h = video.height || bestFile.height || 720;
  const orientation: VideoOrientation =
    h > w * 1.1 ? 'vertical' : Math.abs(h - w) < 60 ? 'square' : 'horizontal';
  const durationSec = Math.max(0, Math.floor(video.duration || 0));
  const canonicalUrl = video.url || `https://www.pexels.com/video/${video.id}/`;
  const creatorName = video.user?.name?.trim() || 'Pexels Creator';
  const creatorUrl = video.user?.url || 'https://www.pexels.com';

  // Extract readable title from Pexels canonical slug URL (e.g. /video/title-words-12345/)
  const slugPart = canonicalUrl
    .split('/video/')[1]
    ?.replace(/\/$/, '')
    .replace(/-\d+$/, '')
    .replace(/-/g, ' ')
    .trim();
  const title = slugPart
    ? slugPart.charAt(0).toUpperCase() + slugPart.slice(1)
    : `Pexels Video ${video.id}`;

  return {
    provider: 'pexels',
    providerId: String(video.id),
    id: `pexels:${video.id}`,
    title,
    description: slugPart || '',
    tags: Array.isArray(video.tags) ? video.tags : slugPart ? slugPart.split(' ') : [],
    thumbnail: video.image || '',
    thumbnailHigh: video.image || '',
    videoUrl: bestFile.link,
    playerUrl: bestFile.link,
    canonicalUrl,
    channelId: String(video.user?.id || ''),
    channelTitle: creatorName,
    creatorUrl,
    publishedAt: null,
    durationIso: `PT${durationSec}S`,
    duration: durationSec > 0 ? formatSeconds(durationSec) : '',
    durationSeconds: durationSec,
    viewCount: null,
    likeCount: null,
    width: w,
    height: h,
    orientation,
    embeddable: true,
    privacyStatus: 'public',
    ageRestricted: false,
    isShort: orientation === 'vertical' || (durationSec > 0 && durationSec <= 90),
    attribution: {
      text: `Video by ${creatorName} on Pexels`,
      url: canonicalUrl,
      creatorName,
      creatorUrl,
      providerName: 'Pexels',
      providerUrl: 'https://www.pexels.com',
    },
  };
}

export async function searchPexelsCandidates(options: {
  query: string;
  page?: number;
  perPage?: number;
  orientation?: 'all' | 'vertical' | 'horizontal';
}): Promise<ProviderFetchResult> {
  const apiKey = process.env.PEXELS_API_KEY?.trim();
  if (!apiKey) {
    return {
      state: 'unconfigured',
      items: [],
      hasMore: false,
      message: 'PEXELS_API_KEY is not configured yet.',
    };
  }

  const params = new URLSearchParams({
    query: options.query,
    per_page: String(Math.max(5, Math.min(20, options.perPage || 12))),
    page: String(Math.max(1, options.page || 1)),
  });
  if (options.orientation === 'vertical') params.set('orientation', 'portrait');
  if (options.orientation === 'horizontal') params.set('orientation', 'landscape');

  try {
    const res = await fetch(`https://api.pexels.com/videos/search?${params.toString()}`, {
      headers: { Authorization: apiKey },
    });

    if (res.status === 429) {
      return {
        state: 'rate_limited',
        items: [],
        hasMore: false,
        message: 'Pexels API rate limit reached.',
      };
    }
    if (!res.ok) {
      return {
        state: 'error',
        items: [],
        hasMore: false,
        message: `Pexels API returned HTTP ${res.status}`,
      };
    }

    const data = (await res.json()) as {
      videos?: PexelsVideoItem[];
      next_page?: string;
    };
    const items = (data.videos || [])
      .map(mapPexelsItem)
      .filter((item): item is RawProviderCandidate => item !== null);

    return {
      state: 'ok',
      items,
      hasMore: Boolean(data.next_page),
    };
  } catch (err) {
    return {
      state: 'error',
      items: [],
      hasMore: false,
      message: (err as Error)?.message || 'Pexels network error',
    };
  }
}
