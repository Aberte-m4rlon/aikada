import type { RawProviderCandidate, VideoOrientation } from '../types.js';
import {
  decodeHtmlEntities,
  formatDuration,
  sanitizeProviderQuery,
  stripHtml,
  type ProviderFetchResult,
} from './common.js';

function getDailymotionPlayerId(): string {
  return (process.env.DAILYMOTION_PLAYER_ID || '').trim();
}

export function isDailymotionConfigured(): boolean {
  // Dailymotion blocks generic player.html embeds (403 Forbidden) without a Studio Player ID.
  return getDailymotionPlayerId().length > 0;
}

const DAILYMOTION_FIELDS = [
  'id',
  'title',
  'description',
  'duration',
  'aspect_ratio',
  'allow_embed',
  'explicit',
  'language',
  'thumbnail_720_url',
  'thumbnail_url',
  'embed_url',
  'url',
  'owner.id',
  'owner.screenname',
  'owner.url',
  'views_total',
  'likes_total',
  'created_time',
  'tags',
  'private',
].join(',');

interface DailymotionVideoRaw {
  id?: string;
  title?: string;
  description?: string;
  duration?: number;
  aspect_ratio?: number;
  allow_embed?: boolean;
  explicit?: boolean;
  language?: string;
  thumbnail_720_url?: string;
  thumbnail_url?: string;
  embed_url?: string;
  url?: string;
  'owner.id'?: string;
  'owner.screenname'?: string;
  'owner.url'?: string;
  views_total?: number;
  likes_total?: number;
  created_time?: number;
  tags?: string[];
  private?: boolean;
}

function mapDailymotionItem(raw: DailymotionVideoRaw): RawProviderCandidate | null {
  if (!raw.id || !raw.title) return null;
  if (raw.allow_embed === false || raw.explicit === true || raw.private === true) return null;

  const durationSec = Math.max(0, Math.floor(Number(raw.duration) || 0));
  if (durationSec < 15) return null;

  const ar = Number(raw.aspect_ratio) || 0;
  const orientation: VideoOrientation =
    ar > 0 && ar < 0.9 ? 'vertical' : ar >= 0.9 && ar <= 1.15 ? 'square' : 'horizontal';
  const isShort = orientation === 'vertical' || durationSec <= 300;

  const ownerName = (raw['owner.screenname'] || 'Dailymotion Creator').trim();
  const ownerUrl = raw['owner.url'] || 'https://www.dailymotion.com';
  const thumbnail = raw.thumbnail_720_url || raw.thumbnail_url || '';
  const playerId = getDailymotionPlayerId();
  const embedUrl = playerId
    ? `https://geo.dailymotion.com/player/${encodeURIComponent(playerId)}.html?video=${encodeURIComponent(raw.id)}`
    : raw.embed_url || `https://geo.dailymotion.com/player.html?video=${encodeURIComponent(raw.id)}`;
  const canonicalUrl = raw.url || `https://www.dailymotion.com/video/${encodeURIComponent(raw.id)}`;
  const publishedAt =
    typeof raw.created_time === 'number' && raw.created_time > 0
      ? new Date(raw.created_time * 1000).toISOString()
      : null;

  const width = orientation === 'vertical' ? 720 : orientation === 'square' ? 720 : 1280;
  const height = orientation === 'vertical' ? 1280 : 720;

  return {
    provider: 'dailymotion',
    providerId: raw.id,
    id: `dailymotion:${raw.id}`,
    title: decodeHtmlEntities(raw.title).trim(),
    description: stripHtml(raw.description || ''),
    tags: Array.isArray(raw.tags)
      ? raw.tags.map((t) => decodeHtmlEntities(String(t)).trim()).filter(Boolean)
      : [],
    thumbnail,
    thumbnailHigh: thumbnail,
    videoUrl: canonicalUrl,
    playerUrl: embedUrl,
    hlsUrl: null,
    embedUrl,
    canonicalUrl,
    channelId: raw['owner.id'] || '',
    channelTitle: ownerName,
    creatorUrl: ownerUrl,
    publishedAt,
    durationIso: `PT${durationSec}S`,
    duration: formatDuration(durationSec),
    durationSeconds: durationSec,
    viewCount: typeof raw.views_total === 'number' ? raw.views_total : null,
    likeCount: typeof raw.likes_total === 'number' ? raw.likes_total : null,
    width,
    height,
    orientation,
    embeddable: true,
    privacyStatus: 'public',
    ageRestricted: false,
    isShort,
    attribution: {
      text: `Video by ${ownerName} on Dailymotion`,
      url: canonicalUrl,
      creatorName: ownerName,
      creatorUrl: ownerUrl,
      providerName: 'Dailymotion',
      providerUrl: 'https://www.dailymotion.com',
    },
  };
}

export async function searchDailymotionCandidates(options: {
  query: string;
  page?: number;
  perPage?: number;
  order?: 'relevance' | 'date' | 'viewCount';
  videoDuration?: 'any' | 'short' | 'medium' | 'long';
  isShorts?: boolean;
  language?: string;
}): Promise<ProviderFetchResult> {
  if (!isDailymotionConfigured()) {
    return {
      state: 'unconfigured',
      items: [],
      hasMore: false,
      message: 'Add DAILYMOTION_PLAYER_ID from Dailymotion Studio in Vercel to enable embeds.',
    };
  }
  const search = sanitizeProviderQuery(options.query, 100);
  if (!search) {
    return { state: 'ok', items: [], hasMore: false };
  }

  const page = Math.max(1, options.page || 1);
  const limit = Math.min(30, Math.max(10, options.perPage || 20));
  const sort = options.order === 'date' ? 'recent' : 'relevance';

  const params = new URLSearchParams({
    search,
    fields: DAILYMOTION_FIELDS,
    flags: 'no_live',
    sort,
    page: String(page),
    limit: String(limit),
  });

  if (options.language) {
    params.set('languages', options.language);
  }

  // Dailymotion shorter_than / longer_than filters operate in minutes.
  if (options.isShorts || options.videoDuration === 'short') {
    params.set('shorter_than', '10');
  } else if (options.videoDuration === 'medium') {
    params.set('longer_than', '3');
    params.set('shorter_than', '25');
  } else if (options.videoDuration === 'long') {
    params.set('longer_than', '15');
  }

  try {
    const res = await fetch(`https://api.dailymotion.com/videos?${params.toString()}`, {
      headers: { Accept: 'application/json', 'User-Agent': 'AIKADA/1.0' },
      signal: AbortSignal.timeout(6500),
    });

    if (res.status === 429) {
      return {
        state: 'rate_limited',
        items: [],
        hasMore: false,
        message: 'Dailymotion rate limit reached.',
      };
    }

    if (!res.ok) {
      return {
        state: 'error',
        items: [],
        hasMore: false,
        message: `Dailymotion API returned HTTP ${res.status}`,
      };
    }

    const data = (await res.json()) as {
      list?: DailymotionVideoRaw[];
      has_more?: boolean;
    };

    const items = (data.list || [])
      .map(mapDailymotionItem)
      .filter((item): item is RawProviderCandidate => item !== null);

    return {
      state: 'ok',
      items,
      hasMore: Boolean(data.has_more),
    };
  } catch (err) {
    return {
      state: 'error',
      items: [],
      hasMore: false,
      message: (err as Error)?.message || 'Dailymotion request failed.',
    };
  }
}

export async function fetchDailymotionCandidateById(
  providerId: string
): Promise<RawProviderCandidate | null> {
  const cleanId = providerId.trim();
  if (!/^[a-z0-9]{5,12}$/i.test(cleanId)) return null;

  try {
    const res = await fetch(
      `https://api.dailymotion.com/video/${encodeURIComponent(cleanId)}?fields=${encodeURIComponent(DAILYMOTION_FIELDS)}`,
      {
        headers: { Accept: 'application/json', 'User-Agent': 'AIKADA/1.0' },
        signal: AbortSignal.timeout(5000),
      }
    );
    if (!res.ok) return null;
    const raw = (await res.json()) as DailymotionVideoRaw;
    return mapDailymotionItem(raw);
  } catch {
    return null;
  }
}
