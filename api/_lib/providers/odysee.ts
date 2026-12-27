import type { RawProviderCandidate, VideoOrientation } from '../types.js';
import {
  decodeHtmlEntities,
  formatDuration,
  sanitizeProviderQuery,
  stripHtml,
  type ProviderFetchResult,
} from './common.js';

export function isOdyseeConfigured(): boolean {
  // Odysee Lighthouse + public LBRY resolve proxy require no API key.
  return true;
}

const NSFW_TAGS = new Set(['mature', 'nsfw', 'porn', 'xxx', 'hentai', 'adult']);
const NSFW_TITLE_PATTERN =
  /(?:^|[\s([\-_/+])(?:18\+|\+18)(?:$|[\s)\]\-_!.,])|\b(?:nsfw|onlyfans|domme|bdsm|hentai|porn|xxx|erotica|nude|explicit)\b/i;

interface LighthouseHit {
  name?: string;
  claimId?: string;
}

interface OdyseeClaim {
  claim_id?: string;
  name?: string;
  timestamp?: number;
  error?: unknown;
  signing_channel?: {
    name?: string;
    claim_id?: string;
    value?: {
      title?: string;
    };
  };
  value?: {
    title?: string;
    description?: string;
    release_time?: string | number;
    tags?: string[];
    thumbnail?: { url?: string };
    video?: {
      duration?: number;
      width?: number;
      height?: number;
    };
  };
}

function mapOdyseeClaim(claim: OdyseeClaim | undefined | null): RawProviderCandidate | null {
  if (!claim || claim.error) return null;
  const claimId = (claim.claim_id || '').trim();
  const name = (claim.name || '').trim();
  const val = claim.value || {};
  const vid = val.video || {};

  if (!claimId || !name || !vid.duration) return null;
  const durationSec = Math.floor(Number(vid.duration) || 0);
  if (durationSec < 15) return null;

  const tags = Array.isArray(val.tags)
    ? val.tags.map((t) => decodeHtmlEntities(String(t)).trim()).filter(Boolean)
    : [];
  if (tags.some((t) => NSFW_TAGS.has(t.toLowerCase()))) return null;
  if (NSFW_TITLE_PATTERN.test(`${val.title || ''} ${name} ${(val.description || '').slice(0, 200)}`)) {
    return null;
  }

  const thumbnail = (val.thumbnail?.url || '').trim();
  if (!thumbnail) return null;

  const w = Number(vid.width) || 1280;
  const h = Number(vid.height) || 720;
  const orientation: VideoOrientation =
    h > w * 1.1 ? 'vertical' : Math.abs(h - w) < 60 ? 'square' : 'horizontal';
  const isShort = orientation === 'vertical' || durationSec <= 300;

  const ch = claim.signing_channel || {};
  const channelName = (ch.value?.title || ch.name || 'Odysee Creator').replace(/^@/, '').trim();
  const channelUrl = ch.name
    ? `https://odysee.com/${encodeURIComponent(ch.name)}:${(ch.claim_id || '').slice(0, 1)}`
    : 'https://odysee.com';

  const embedUrl = `https://odysee.com/$/embed/${encodeURIComponent(name)}/${encodeURIComponent(claimId)}`;
  const canonicalUrl = `https://odysee.com/${encodeURIComponent(name)}:${claimId.slice(0, 1)}`;

  const rawTs = Number(val.release_time) || Number(claim.timestamp) || 0;
  const publishedAt = rawTs > 0 ? new Date(rawTs * 1000).toISOString() : null;

  const title = decodeHtmlEntities((val.title || name.replace(/-/g, ' ')).trim());
  const description = stripHtml(val.description || '');

  return {
    provider: 'odysee',
    providerId: claimId,
    id: `odysee:${claimId}`,
    title,
    description,
    tags,
    thumbnail,
    thumbnailHigh: thumbnail,
    videoUrl: canonicalUrl,
    playerUrl: embedUrl,
    hlsUrl: null,
    embedUrl,
    canonicalUrl,
    channelId: ch.claim_id || ch.name || '',
    channelTitle: channelName,
    creatorUrl: channelUrl,
    publishedAt,
    durationIso: `PT${durationSec}S`,
    duration: formatDuration(durationSec),
    durationSeconds: durationSec,
    viewCount: null,
    likeCount: null,
    width: w,
    height: h,
    orientation,
    embeddable: true,
    privacyStatus: 'public',
    ageRestricted: false,
    isShort,
    attribution: {
      text: `Video by ${channelName} on Odysee`,
      url: canonicalUrl,
      creatorName: channelName,
      creatorUrl: channelUrl,
      providerName: 'Odysee',
      providerUrl: 'https://odysee.com',
    },
  };
}

export async function searchOdyseeCandidates(options: {
  query: string;
  page?: number;
  perPage?: number;
  order?: 'relevance' | 'date' | 'viewCount';
  videoDuration?: 'any' | 'short' | 'medium' | 'long';
}): Promise<ProviderFetchResult> {
  const search = sanitizeProviderQuery(options.query, 80);
  if (!search) {
    return { state: 'ok', items: [], hasMore: false };
  }

  const page = Math.max(1, options.page || 1);
  const size = Math.min(18, Math.max(8, options.perPage || 14));
  const from = (page - 1) * size;

  try {
    const searchParams = new URLSearchParams({
      s: search,
      size: String(size),
      from: String(from),
      mediaType: 'video',
      nsfw: 'false',
    });
    if (options.order === 'date') searchParams.set('sort_by', 'release_time desc');

    const lhRes = await fetch(`https://lighthouse.odysee.tv/search?${searchParams.toString()}`, {
      headers: { Accept: 'application/json', 'User-Agent': 'AIKADA/1.0' },
      signal: AbortSignal.timeout(5000),
    });

    if (lhRes.status === 429) {
      return {
        state: 'rate_limited',
        items: [],
        hasMore: false,
        message: 'Odysee search rate limit reached.',
      };
    }
    if (!lhRes.ok) {
      return {
        state: 'error',
        items: [],
        hasMore: false,
        message: `Odysee search returned HTTP ${lhRes.status}`,
      };
    }

    const hits = (await lhRes.json()) as LighthouseHit[];
    const validHits = (Array.isArray(hits) ? hits : []).filter(
      (h): h is { name: string; claimId: string } => Boolean(h?.name && h?.claimId)
    );
    if (validHits.length === 0) {
      return { state: 'ok', items: [], hasMore: false };
    }

    const urls = validHits.map((h) => `lbry://${h.name}#${h.claimId}`);
    const resolveRes = await fetch('https://api.na-backend.odysee.com/api/v1/proxy', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'User-Agent': 'AIKADA/1.0' },
      body: JSON.stringify({ method: 'resolve', params: { urls } }),
      signal: AbortSignal.timeout(5500),
    });

    if (!resolveRes.ok) {
      return {
        state: 'error',
        items: [],
        hasMore: false,
        message: `Odysee resolve returned HTTP ${resolveRes.status}`,
      };
    }

    const resolveJson = (await resolveRes.json()) as {
      result?: Record<string, OdyseeClaim>;
    };
    const resultMap = resolveJson.result || {};

    let items = urls
      .map((u) => mapOdyseeClaim(resultMap[u]))
      .filter((item): item is RawProviderCandidate => item !== null);

    if (options.videoDuration === 'short') {
      items = items.filter((item) => item.durationSeconds <= 360);
    } else if (options.videoDuration === 'medium') {
      items = items.filter((item) => item.durationSeconds >= 180 && item.durationSeconds <= 1500);
    } else if (options.videoDuration === 'long') {
      items = items.filter((item) => item.durationSeconds >= 900);
    }

    return {
      state: 'ok',
      items,
      hasMore: validHits.length >= size,
    };
  } catch (err) {
    return {
      state: 'error',
      items: [],
      hasMore: false,
      message: (err as Error)?.message || 'Odysee request failed.',
    };
  }
}

export async function fetchOdyseeCandidateById(rawId: string): Promise<RawProviderCandidate | null> {
  const claimId = rawId.trim().replace(/^odysee:/i, '');
  if (!/^[0-9a-f]{40}$/i.test(claimId)) return null;

  try {
    const res = await fetch('https://api.na-backend.odysee.com/api/v1/proxy', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'User-Agent': 'AIKADA/1.0' },
      body: JSON.stringify({ method: 'claim_search', params: { claim_id: claimId } }),
      signal: AbortSignal.timeout(4500),
    });
    if (!res.ok) return null;
    const json = (await res.json()) as {
      result?: { items?: OdyseeClaim[] };
    };
    return mapOdyseeClaim(json.result?.items?.[0]);
  } catch {
    return null;
  }
}
