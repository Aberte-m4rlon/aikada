import type { VercelRequest, VercelResponse } from '@vercel/node';
import { fetchDailymotionCandidateById } from '../_lib/providers/dailymotion.js';
import { fetchOdyseeCandidateById } from '../_lib/providers/odysee.js';
import { fetchPeerTubeCandidateById, isSafePeerTubeHost } from '../_lib/providers/peertube.js';
import { fetchPixabayCandidateById } from '../_lib/providers/pixabay.js';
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
  const verifyMode = getSingleParam(req.query.verify) === '1';

  const categories = await getActiveCategories();
  const matchedCategory = categories.find((c) => c.slug === categorySlug);
  const ctx = {
    categorySlug: matchedCategory?.slug || categorySlug,
    categoryName: matchedCategory?.name || 'Short Drama',
  };

  const recentPool = (await readRecentCachedVideos(60)).filter((v) => {
    if (v.provider === 'youtube') return false;
    if (v.provider === 'peertube') {
      const cleaned = v.id.replace(/^peertube:/i, '');
      const sepIdx = cleaned.indexOf(':');
      const host = sepIdx > 0 ? cleaned.slice(0, sepIdx) : '';
      return isSafePeerTubeHost(host);
    }
    return true;
  });

  let video: VideoItem | null = verifyMode ? null : recentPool.find((v) => v.id === rawId) || null;
  let verification: VideoDetailResponse['verification'];

  // 1. Live lookup / HLS media & full description enrichment for PeerTube IDs
  const isPeerTube =
    providerParam === 'peertube' || rawId.toLowerCase().startsWith('peertube:');
  const needsPeerTubeEnrich = Boolean(
    isPeerTube &&
      video &&
      ((!video.hlsUrl && !video.videoUrl) ||
        !video.description ||
        video.description.trim().endsWith('...') ||
        video.description.length < 260)
  );
  if (isPeerTube && (!video || verifyMode || needsPeerTubeEnrich)) {
    const candidate = await fetchPeerTubeCandidateById(rawId);
    if (candidate) {
      const verdict = evaluateVideoRelevance(candidate, ctx);
      verification = {
        accepted: verdict.accepted,
        score: verdict.score,
        aiVerified: verdict.aiVerified,
        aiLabel: verdict.aiLabel,
        reason: verdict.reason,
        embeddable: candidate.embeddable,
        ageRestricted: candidate.ageRestricted,
        privacyStatus: candidate.privacyStatus,
      };
      video = candidateToVideoItem(candidate, ctx, {
        ...verdict,
        accepted: verifyMode ? verdict.accepted : true,
      });
    }
  }

  // 2. Live lookup for Odysee claim IDs
  const isOdysee = providerParam === 'odysee' || rawId.toLowerCase().startsWith('odysee:');
  if (isOdysee && (!video || verifyMode)) {
    const candidate = await fetchOdyseeCandidateById(rawId);
    if (candidate) {
      const verdict = evaluateVideoRelevance(candidate, ctx);
      verification = {
        accepted: verdict.accepted,
        score: verdict.score,
        aiVerified: verdict.aiVerified,
        aiLabel: verdict.aiLabel,
        reason: verdict.reason,
        embeddable: candidate.embeddable,
        ageRestricted: candidate.ageRestricted,
        privacyStatus: candidate.privacyStatus,
      };
      video = candidateToVideoItem(candidate, ctx, {
        ...verdict,
        accepted: verifyMode ? verdict.accepted : true,
      });
    }
  }

  // 3. Live lookup for Dailymotion IDs
  const isDailymotion =
    providerParam === 'dailymotion' || rawId.toLowerCase().startsWith('dailymotion:');
  if (isDailymotion && (!video || verifyMode)) {
    const dmId = rawId.replace(/^dailymotion:/i, '').trim();
    if (/^[a-z0-9]{5,12}$/i.test(dmId)) {
      const candidate = await fetchDailymotionCandidateById(dmId);
      if (candidate) {
        const verdict = evaluateVideoRelevance(candidate, ctx);
        verification = {
          accepted: verdict.accepted,
          score: verdict.score,
          aiVerified: verdict.aiVerified,
          aiLabel: verdict.aiLabel,
          reason: verdict.reason,
          embeddable: candidate.embeddable,
          ageRestricted: candidate.ageRestricted,
          privacyStatus: candidate.privacyStatus,
        };
        video = candidateToVideoItem(candidate, ctx, {
          ...verdict,
          accepted: verifyMode ? verdict.accepted : true,
        });
      }
    }
  }

  // 4. Live lookup for Pixabay IDs
  const isPixabay = providerParam === 'pixabay' || rawId.toLowerCase().startsWith('pixabay:');
  if (isPixabay && (!video || verifyMode)) {
    const pixId = rawId.replace(/^pixabay:/i, '').trim();
    if (/^\d+$/.test(pixId)) {
      const candidate = await fetchPixabayCandidateById(pixId);
      if (candidate) {
        const verdict = evaluateVideoRelevance(candidate, ctx);
        verification = {
          accepted: verdict.accepted,
          score: verdict.score,
          aiVerified: verdict.aiVerified,
          aiLabel: verdict.aiLabel,
          reason: verdict.reason,
          embeddable: candidate.embeddable,
          ageRestricted: candidate.ageRestricted,
          privacyStatus: candidate.privacyStatus,
        };
        video = candidateToVideoItem(candidate, ctx, {
          ...verdict,
          accepted: verifyMode ? verdict.accepted : true,
        });
      }
    }
  }

  // 5. Legacy YouTube lookup only when explicitly requested for older saved history items
  const isLegacyYt =
    providerParam === 'youtube' && !rawId.includes(':') && /^[a-zA-Z0-9_-]{11}$/.test(rawId);
  if (isLegacyYt && (!video || verifyMode)) {
    const candidate = await fetchYouTubeCandidateById(rawId);
    if (candidate) {
      const verdict = evaluateVideoRelevance(candidate, ctx);
      verification = {
        accepted: verdict.accepted,
        score: verdict.score,
        aiVerified: verdict.aiVerified,
        aiLabel: verdict.aiLabel,
        reason: verdict.reason,
        embeddable: candidate.embeddable,
        ageRestricted: candidate.ageRestricted,
        privacyStatus: candidate.privacyStatus,
      };
      video = candidateToVideoItem(candidate, ctx, {
        ...verdict,
        accepted: verifyMode ? verdict.accepted : true,
      });
    }
  }

  if (!video) {
    return res.status(404).json({
      video: null,
      episodes: [],
      related: [],
      verification,
      cached: false,
      stale: false,
      notice: 'Video details were not found.',
    });
  }

  if (!verification) {
    verification = {
      accepted: true,
      score: video.relevanceScore ?? 0,
      aiVerified: Boolean(video.aiVerified),
      aiLabel: video.aiLabel || video.categoryName,
      reason: video.aiVerified ? 'verified_cached_ai_drama' : 'cached_story_drama',
      embeddable: video.embeddable !== false,
      ageRestricted: Boolean(video.ageRestricted),
      privacyStatus: video.privacyStatus || 'public',
    };
  }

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
    .slice(0, 12);

  const episodeIds = new Set(episodes.map((e) => e.id));
  const sameCategory = recentPool.filter(
    (v) => v.id !== video!.id && !episodeIds.has(v.id) && v.categorySlug === video!.categorySlug
  );
  const otherVerified = recentPool.filter(
    (v) => v.id !== video!.id && !episodeIds.has(v.id) && v.categorySlug !== video!.categorySlug
  );
  const related = deduplicateVideos([...sameCategory, ...otherVerified]).slice(0, 12);

  const response: VideoDetailResponse = {
    video,
    episodes,
    related,
    verification,
    cached: false,
    stale: false,
  };

  res.setHeader(
    'Cache-Control',
    verifyMode ? 'no-store' : 'public, s-maxage=600, stale-while-revalidate=1800'
  );
  return res.status(200).json(response);
}
