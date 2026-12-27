import type { RawProviderCandidate, VideoOrientation } from '../types.js';
import {
  decodeHtmlEntities,
  formatDuration,
  sanitizeProviderQuery,
  stripHtml,
  type ProviderFetchResult,
} from './common.js';

export function isPeerTubeConfigured(): boolean {
  // SepiaSearch federated PeerTube search requires no API key.
  return true;
}

const UUID_PATTERN = /^[0-9a-f-]{8,64}$/i;

const BLOCKED_PEERTUBE_HOSTS = new Set(['aitv.hulo.site']);

export function isSafePeerTubeHost(host: string): boolean {
  const normalized = host.trim().toLowerCase();
  if (!normalized || normalized.length > 120) return false;
  if (BLOCKED_PEERTUBE_HOSTS.has(normalized)) return false;
  if (normalized.includes('..') || normalized.includes(':') || normalized.includes('/') || normalized.includes('@')) {
    return false;
  }
  if (
    normalized === 'localhost' ||
    normalized.endsWith('.local') ||
    normalized.endsWith('.internal') ||
    normalized.endsWith('.lan')
  ) {
    return false;
  }
  // Reject raw IPv4 literals
  if (/^\d{1,3}(?:\.\d{1,3}){3}$/.test(normalized)) return false;
  return /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,24}$/i.test(normalized);
}

interface PeerTubeFileRaw {
  resolution?: { id?: number; label?: string };
  fileUrl?: string;
  hasAudio?: boolean;
  hasVideo?: boolean;
}

interface PeerTubeStreamingPlaylistRaw {
  playlistUrl?: string;
  files?: PeerTubeFileRaw[];
}

interface PeerTubeItemRaw {
  uuid?: string;
  shortUUID?: string;
  name?: string;
  description?: string;
  truncatedDescription?: string;
  duration?: number;
  aspectRatio?: number;
  nsfw?: boolean;
  isLive?: boolean;
  aiUsage?: string | { id?: number; label?: string } | null;
  url?: string;
  embedPath?: string;
  embedUrl?: string;
  thumbnailPath?: string;
  thumbnailUrl?: string;
  previewPath?: string;
  previewUrl?: string;
  views?: number;
  likes?: number;
  publishedAt?: string;
  originallyPublishedAt?: string;
  createdAt?: string;
  tags?: string[];
  account?: {
    host?: string;
    name?: string;
    displayName?: string;
    url?: string;
  };
  channel?: {
    name?: string;
    displayName?: string;
    url?: string;
  };
  files?: PeerTubeFileRaw[];
  streamingPlaylists?: PeerTubeStreamingPlaylistRaw[];
}

interface ExtractedMedia {
  hlsUrl: string | null;
  progressiveMp4: string;
  aspectRatio?: number;
  fullDescription: string;
}

function pickPreferredVideoFile(files: PeerTubeFileRaw[] | undefined, requireMuxed = false): string {
  if (!Array.isArray(files)) return '';
  const validVideoFiles = files.filter(
    (f) =>
      f.resolution &&
      Number(f.resolution.id) > 0 &&
      (!requireMuxed || (f.hasAudio !== false && f.hasVideo !== false)) &&
      typeof f.fileUrl === 'string' &&
      f.fileUrl.startsWith('https://')
  );
  const preferred =
    validVideoFiles.find((f) => Number(f.resolution?.id) === 720) ||
    validVideoFiles.find((f) => Number(f.resolution?.id) === 480) ||
    validVideoFiles.find((f) => Number(f.resolution?.id) === 1080) ||
    validVideoFiles[0];
  return preferred?.fileUrl || '';
}

function extractInstanceMedia(detail: PeerTubeItemRaw | null): ExtractedMedia {
  if (!detail) return { hlsUrl: null, progressiveMp4: '', fullDescription: '' };

  let hlsUrl: string | null = null;
  if (Array.isArray(detail.streamingPlaylists)) {
    for (const pl of detail.streamingPlaylists) {
      if (typeof pl.playlistUrl === 'string' && pl.playlistUrl.startsWith('https://')) {
        hlsUrl = pl.playlistUrl;
        break;
      }
    }
  }

  // Only pick muxed video files (resolution.id > 0); resolution.id === 0 is audio-only.
  let progressiveMp4 = pickPreferredVideoFile(detail.files, false);
  if (!progressiveMp4 && Array.isArray(detail.streamingPlaylists)) {
    for (const pl of detail.streamingPlaylists) {
      const candidateMp4 = pickPreferredVideoFile(pl.files, true);
      if (candidateMp4) {
        progressiveMp4 = candidateMp4;
        break;
      }
    }
  }

  return {
    hlsUrl,
    progressiveMp4,
    aspectRatio: typeof detail.aspectRatio === 'number' ? detail.aspectRatio : undefined,
    fullDescription: detail.description ? stripHtml(detail.description) : '',
  };
}

async function fetchPeerTubeInstanceDetail(
  host: string,
  uuid: string,
  timeoutMs = 2200
): Promise<PeerTubeItemRaw | null> {
  if (!isSafePeerTubeHost(host) || !UUID_PATTERN.test(uuid)) return null;
  try {
    const res = await fetch(`https://${host}/api/v1/videos/${encodeURIComponent(uuid)}`, {
      headers: { Accept: 'application/json', 'User-Agent': 'AIKADA/1.0' },
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) return null;
    return (await res.json()) as PeerTubeItemRaw;
  } catch {
    return null;
  }
}

function hasAiUsageFlag(aiUsage: PeerTubeItemRaw['aiUsage']): boolean {
  const label =
    typeof aiUsage === 'string'
      ? aiUsage
      : aiUsage && typeof aiUsage === 'object' && typeof aiUsage.label === 'string'
        ? aiUsage.label
        : '';
  return /\bai\b/i.test(label) && !/\b(?:no ai|none|not specified)\b/i.test(label);
}

function mapPeerTubeItem(
  item: PeerTubeItemRaw,
  hostFallback?: string,
  mediaOverride?: ExtractedMedia
): RawProviderCandidate | null {
  if (item.nsfw === true || item.isLive === true) return null;
  const host = (item.account?.host || hostFallback || '').trim().toLowerCase();
  const uuid = (item.uuid || '').trim();
  if (!isSafePeerTubeHost(host) || !UUID_PATTERN.test(uuid) || !item.name) return null;

  const durationSec = Math.max(0, Math.floor(Number(item.duration) || 0));
  if (durationSec < 15) return null;

  const media = mediaOverride ?? extractInstanceMedia(item);
  const ar = Number(media.aspectRatio ?? item.aspectRatio) || 1.7778;
  const orientation: VideoOrientation =
    ar < 0.9 ? 'vertical' : ar <= 1.15 ? 'square' : 'horizontal';
  const isShort = orientation === 'vertical' || durationSec <= 180;

  const creatorName = (item.channel?.displayName || item.account?.displayName || host).trim();
  const creatorUrl = item.channel?.url || item.account?.url || `https://${host}`;
  const canonicalUrl = item.url || `https://${host}/w/${item.shortUUID || uuid}`;
  const embedUrl =
    item.embedUrl ||
    (item.embedPath ? `https://${host}${item.embedPath}` : `https://${host}/videos/embed/${uuid}`);

  const thumbnail =
    item.previewUrl ||
    item.thumbnailUrl ||
    (item.previewPath ? `https://${host}${item.previewPath}` : '') ||
    (item.thumbnailPath ? `https://${host}${item.thumbnailPath}` : '');

  const rawDesc = item.description || item.truncatedDescription || '';
  const aiUsageHint = hasAiUsageFlag(item.aiUsage);

  return {
    provider: 'peertube',
    providerId: `${host}:${uuid}`,
    id: `peertube:${host}:${uuid}`,
    title: decodeHtmlEntities(item.name).trim(),
    description: stripHtml(rawDesc),
    tags: Array.isArray(item.tags)
      ? item.tags.map((t) => decodeHtmlEntities(String(t)).trim()).filter(Boolean)
      : [],
    thumbnail,
    thumbnailHigh: thumbnail,
    videoUrl: media.progressiveMp4,
    playerUrl: embedUrl,
    hlsUrl: media.hlsUrl,
    embedUrl,
    canonicalUrl,
    channelId: item.account?.name || creatorName,
    channelTitle: creatorName,
    creatorUrl,
    publishedAt: item.originallyPublishedAt || item.publishedAt || item.createdAt || null,
    durationIso: `PT${durationSec}S`,
    duration: formatDuration(durationSec),
    durationSeconds: durationSec,
    viewCount: typeof item.views === 'number' ? item.views : null,
    likeCount: typeof item.likes === 'number' ? item.likes : null,
    aiUsageHint,
    width: orientation === 'vertical' ? 720 : orientation === 'square' ? 720 : 1280,
    height: orientation === 'vertical' ? 1280 : 720,
    orientation,
    embeddable: true,
    privacyStatus: 'public',
    ageRestricted: false,
    isShort,
    attribution: {
      text: `Video by ${creatorName} on PeerTube (${host})`,
      url: canonicalUrl,
      creatorName,
      creatorUrl,
      providerName: 'PeerTube',
      providerUrl: `https://${host}`,
    },
  };
}

export async function searchPeerTubeCandidates(options: {
  query: string;
  page?: number;
  perPage?: number;
  order?: 'relevance' | 'date' | 'viewCount';
  videoDuration?: 'any' | 'short' | 'medium' | 'long';
  language?: string;
}): Promise<ProviderFetchResult> {
  const search = sanitizeProviderQuery(options.query, 80);
  if (!search) {
    return { state: 'ok', items: [], hasMore: false };
  }

  const page = Math.max(1, options.page || 1);
  const count = Math.min(20, Math.max(6, options.perPage || 12));
  const start = (page - 1) * count;
  const sort =
    options.order === 'viewCount'
      ? '-views'
      : options.order === 'date'
        ? '-publishedAt'
        : '-match';

  const params = new URLSearchParams({
    search,
    nsfw: 'false',
    count: String(count),
    start: String(start),
    sort,
  });

  if (options.language) {
    params.set('languageOneOf', options.language);
  }
  if (options.videoDuration === 'short') {
    params.set('durationMax', '300');
  } else if (options.videoDuration === 'medium') {
    params.set('durationMin', '180');
    params.set('durationMax', '1500');
  } else if (options.videoDuration === 'long') {
    params.set('durationMin', '900');
  }

  try {
    const res = await fetch(`https://sepiasearch.org/api/v1/search/videos?${params.toString()}`, {
      headers: { Accept: 'application/json', 'User-Agent': 'AIKADA/1.0' },
      signal: AbortSignal.timeout(5500),
    });

    if (res.status === 429) {
      return {
        state: 'rate_limited',
        items: [],
        hasMore: false,
        message: 'PeerTube search rate limit reached.',
      };
    }
    if (!res.ok) {
      return {
        state: 'error',
        items: [],
        hasMore: false,
        message: `PeerTube search returned HTTP ${res.status}`,
      };
    }

    const data = (await res.json()) as {
      total?: number;
      data?: PeerTubeItemRaw[];
    };

    const mapped = (data.data || [])
      .map((item) => mapPeerTubeItem(item))
      .filter((item): item is RawProviderCandidate => item !== null);

    // Enrich top 3 items with direct HLS/MP4 URLs without slowing down home discovery.
    const toEnrich = mapped.slice(0, 3);
    const enrichedResults = await Promise.allSettled(
      toEnrich.map(async (cand) => {
        const sepIdx = cand.providerId.indexOf(':');
        if (sepIdx <= 0) return null;
        const host = cand.providerId.slice(0, sepIdx);
        const uuid = cand.providerId.slice(sepIdx + 1);
        const detail = await fetchPeerTubeInstanceDetail(host, uuid, 2200);
        return detail ? extractInstanceMedia(detail) : null;
      })
    );

    const items = mapped.map((cand, idx) => {
      if (idx < enrichedResults.length) {
        const settled = enrichedResults[idx];
        if (settled.status === 'fulfilled' && settled.value) {
          const media = settled.value;
          const ar = media.aspectRatio;
          const orientation: VideoOrientation = ar
            ? ar < 0.9
              ? 'vertical'
              : ar <= 1.15
                ? 'square'
                : 'horizontal'
            : cand.orientation;
          return {
            ...cand,
            hlsUrl: media.hlsUrl,
            videoUrl: media.progressiveMp4 || cand.videoUrl,
            description:
              media.fullDescription.length > cand.description.length
                ? media.fullDescription
                : cand.description,
            orientation,
            isShort: orientation === 'vertical' || cand.durationSeconds <= 180,
          };
        }
      }
      return cand;
    });

    return {
      state: 'ok',
      items,
      hasMore: (data.total || 0) > start + count,
    };
  } catch (err) {
    return {
      state: 'error',
      items: [],
      hasMore: false,
      message: (err as Error)?.message || 'PeerTube search request failed.',
    };
  }
}

export async function fetchPeerTubeCandidateById(
  compositeId: string
): Promise<RawProviderCandidate | null> {
  const cleaned = compositeId.trim().replace(/^peertube:/i, '');
  const sepIdx = cleaned.indexOf(':');
  if (sepIdx <= 0) return null;
  const host = cleaned.slice(0, sepIdx).trim().toLowerCase();
  const uuid = cleaned.slice(sepIdx + 1).trim();
  if (!isSafePeerTubeHost(host) || !UUID_PATTERN.test(uuid)) return null;

  const detail = await fetchPeerTubeInstanceDetail(host, uuid, 4000);
  if (!detail) return null;
  return mapPeerTubeItem(detail, host, extractInstanceMedia(detail));
}
