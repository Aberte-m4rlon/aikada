import type { VercelRequest, VercelResponse } from '@vercel/node';
import { fetchYouTubeCandidateById } from '../_lib/providers/youtube.js';
import {
  candidateToVideoItem,
  deduplicateVideos,
  evaluateVideoRelevance,
} from '../_lib/relevance.js';
import { getActiveCategories, readRecentCachedVideos } from '../_lib/supabaseServer.js';
import type { VideoDetailResponse, VideoItem } from '../_lib/types.js';

function getSingleParam(val: string | string[] | undefined): string {
  if (Array.isArray(val)) return val[0] || '';
  return val || '';
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const rawId = getSingleParam(req.query.id).trim();
  const providerParam = getSingleParam(req.query.provider).trim().toLowerCase();
  const categorySlug = getSingleParam(req.query.category).trim().toLowerCase() || 'trending-dramas';

  const categories = await getActiveCategories();
  const matchedCategory = categories.find((c) => c.slug === categorySlug);
  const ctx = {
    categorySlug: matchedCategory?.slug || categorySlug,
    categoryName: matchedCategory?.name || 'AI Drama',
  };

  const recentPool = await readRecentCachedVideos(60);

  let video: VideoItem | null = recentPool.find((v) => v.id === rawId) || null;

  // Live lookup for YouTube IDs if not in recent cache (or to verify current embeddability)
  const isYt = providerParam === 'youtube' || (!rawId.includes(':') && /^[a-zA-Z0-9_-]{11}$/.test(rawId));
  if (isYt && /^[a-zA-Z0-9_-]{11}$/.test(rawId)) {
    const candidate = await fetchYouTubeCandidateById(rawId);
    if (candidate) {
      const verdict = evaluateVideoRelevance(candidate, ctx);
      // For direct watch lookup, return full metadata while keeping accurate aiVerified/aiLabel flag
      video = candidateToVideoItem(candidate, ctx, {
        ...verdict,
        accepted: true,
      });
    }
  }

  if (!video) {
    return res.status(404).json({
      video: null,
      episodes: [],
      related: [],
      cached: false,
      stale: false,
      notice: 'Video details were not found.',
    });
  }

  // Build ordered Episode Navigation list from same seriesKey or same creator channel
  const episodesPool = recentPool.filter((v) => {
    if (v.id === video!.id) return false;
    if (video!.seriesKey && v.seriesKey && v.seriesKey === video!.seriesKey) return true;
    if (
      video!.channelTitle &&
      v.channelTitle.toLowerCase() === video!.channelTitle.toLowerCase() &&
      v.provider === video!.provider
    ) {
      return true;
    }
    return false;
  });

  const episodes = deduplicateVideos(episodesPool)
    .sort((a, b) => {
      const epA = a.episodeNumber ?? 9999;
      const epB = b.episodeNumber ?? 9999;
      if (epA !== epB) return epA - epB;
      const ta = a.publishedAt ? new Date(a.publishedAt).getTime() : 0;
      const tb = b.publishedAt ? new Date(b.publishedAt).getTime() : 0;
      return tb - ta;
    })
    .slice(0, 10);

  // Build related verified AI dramas excluding current video & duplicate episodes
  const episodeIds = new Set(episodes.map((e) => e.id));
  const sameCategory = recentPool.filter(
    (v) => v.id !== video!.id && !episodeIds.has(v.id) && v.categorySlug === video!.categorySlug
  );
  const otherVerified = recentPool.filter(
    (v) => v.id !== video!.id && !episodeIds.has(v.id) && v.categorySlug !== video!.categorySlug
  );
  const related = deduplicateVideos([...sameCategory, ...otherVerified]).slice(0, 10);

  const response: VideoDetailResponse = {
    video,
    episodes,
    related,
    cached: false,
    stale: false,
  };

  res.setHeader('Cache-Control', 'public, s-maxage=600, stale-while-revalidate=1800');
  return res.status(200).json(response);
}
