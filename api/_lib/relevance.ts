import type { RawProviderCandidate, VideoItem } from './types.js';

export interface RelevanceContext {
  categorySlug: string;
  categoryName: string;
  userQuery?: string;
}

export interface RelevanceVerdict {
  accepted: boolean;
  score: number;
  aiVerified: boolean;
  aiLabel: string;
  reason: string;
  episodeNumber: number | null;
  seriesKey: string | null;
}

// Strict negative disqualifiers matched against title, tags, channel, and leading description
const HARD_NEGATIVE_PATTERNS: RegExp[] = [
  /\bnature\b/i,
  /\blandscapes?\b/i,
  /\bscenic\b/i,
  /\btravel\b/i,
  /\bvlogs?\b/i,
  /\bvacation\b/i,
  /\bcooking\b/i,
  /\brecipes?\b/i,
  /\bmukbang\b/i,
  /\bbaking\b/i,
  /\bsports?\b/i,
  /\bfootball\b/i,
  /\bbasketball\b/i,
  /\bnba\b/i,
  /\bsoccer\b/i,
  /\bworkout\b/i,
  /\bfitness routine\b/i,
  /\bmusic video\b/i,
  /\bofficial audio\b/i,
  /\bofficial mv\b/i,
  /\blyric video\b/i,
  /\bplaylist\b/i,
  /\brelaxing music\b/i,
  /\blofi\b/i,
  /\bsleep music\b/i,
  /\bmeditation\b/i,
  /\bambient sound\b/i,
  /\btutorials?\b/i,
  /\bpaano\s+(?:gumawa|mag[-\s]?\w+|gawin)\b/i,
  /\bgumawa\s+ng\s+ai\b/i,
  /\bhow to (?:make|create|generate|build|use|edit|prompt)\b/i,
  /\bmaking a\b.*\bfrom scratch\b/i,
  /\bfrom scratch\b/i,
  /\bstep[- ]by[- ]step\b/i,
  /\bprompt (?:guide|engineering|tips)\b/i,
  /\bai tools?\b/i,
  /\bbest ai\b/i,
  /\btop \d+ ai\b/i,
  /\bworkflow\b/i,
  /\bmasterclass\b/i,
  /\bcourse\b/i,
  /\bproduct advertisement\b/i,
  /\badvertisement\b/i,
  /\bcommercial ad\b/i,
  /\bunboxing\b/i,
  /\bproduct review\b/i,
  /\bsponsored\b/i,
  /\bstock footage\b/i,
  /\bfree stock\b/i,
  /\bb[- ]roll\b/i,
  /\broyalty[- ]free\b/i,
  /\bbackground video\b/i,
  /\bscreensaver\b/i,
  /\bwildlife\b/i,
  /\bcat video\b/i,
  /\bdog video\b/i,
  /\bcute (?:cat|dog|pets?|animals?)\b/i,
  /#(?:pets?|wildlife|nature|travel|cooking|sports|tutorial|stockfootage)\b/i,
  /\bgameplay walkthrough\b/i,
  /\blet'?s play\b/i,
  /\bspeedrun\b/i,
  /\blive stream\b/i,
  /\bpodcast\b/i,
  /\breaction video\b/i,
  /\bfunny fails\b/i,
  /\bpranks?\b/i,
  /\bpolitical\b/i,
  /\bnews update\b/i,
  /\bbreaking news\b/i,
  /\btrailer breakdown\b/i,
  /\bai news\b/i,
  /\bcrypto\b/i,
  /\baffiliate\b/i,
];

// Additional negative terms specifically for stock providers (Pexels / Pixabay)
const STOCK_DISQUALIFIERS: RegExp[] = [
  /\babstract background\b/i,
  /\bparticles?\b/i,
  /\btechnology background\b/i,
  /\bcyber background\b/i,
  /\bneon loop\b/i,
  /\bseamless loop\b/i,
  /\bwallpaper\b/i,
  /\bmotion graphics\b/i,
  /\bwater\b/i,
  /\bocean\b/i,
  /\bforest\b/i,
  /\bsunset\b/i,
  /\bcityscape\b/i,
  /\btraffic\b/i,
  /\bdrone shot\b/i,
  /\btimelapse\b/i,
  /\bslow motion\b/i,
];

// High-confidence multi-word positive AI drama signals
const STRONG_POSITIVE_PATTERNS: Array<{ pattern: RegExp; weight: number }> = [
  { pattern: /\bai[- ]generated drama\b/i, weight: 45 },
  { pattern: /\bai filipino drama\b/i, weight: 45 },
  { pattern: /\bpinoy ai drama\b/i, weight: 45 },
  { pattern: /\btagalog ai drama\b/i, weight: 45 },
  { pattern: /\bai pinoy story\b/i, weight: 42 },
  { pattern: /\bai filipino stor(?:y|ies)\b/i, weight: 42 },
  { pattern: /\bai short (?:movie|film|drama)\b/i, weight: 40 },
  { pattern: /\bai mini movie\b/i, weight: 42 },
  { pattern: /\bai revenge (?:story|drama)\b/i, weight: 42 },
  { pattern: /\bai love story\b/i, weight: 42 },
  { pattern: /\bai romance drama\b/i, weight: 42 },
  { pattern: /\bai family drama\b/i, weight: 42 },
  { pattern: /\bai horror (?:story|drama|movie|film)\b/i, weight: 42 },
  { pattern: /\bai school drama\b/i, weight: 42 },
  { pattern: /\bai animated drama\b/i, weight: 40 },
  { pattern: /\bai comedy (?:drama|story|movie|short)\b/i, weight: 42 },
  { pattern: /\bai romantic comedy\b/i, weight: 42 },
  { pattern: /\bai mystery (?:drama|story|movie|film)\b/i, weight: 42 },
  { pattern: /\bai thriller (?:drama|story|short film|movie)\b/i, weight: 42 },
  { pattern: /\bai drama\b/i, weight: 36 },
  { pattern: /\bai movie\b/i, weight: 32 },
  { pattern: /\bai stor(?:y|ies)\b/i, weight: 32 },
  { pattern: /\broblox tagalog stor(?:y|ies)\b/i, weight: 45 },
  { pattern: /\broblox pinoy (?:drama|stor(?:y|ies))\b/i, weight: 45 },
  { pattern: /\broblox filipino stor(?:y|ies)\b/i, weight: 42 },
  { pattern: /\broblox ai stor(?:y|ies)\b/i, weight: 45 },
];

// Concrete AI-generation evidence (used strictly before marking aiVerified=true)
const AI_EVIDENCE_PATTERNS: RegExp[] = [
  /\bai[- ]generated\b/i,
  /\bai drama\b/i,
  /\bai movie\b/i,
  /\bai film\b/i,
  /\bai short film\b/i,
  /\bai short movie\b/i,
  /\bai mini movie\b/i,
  /\bai stor(?:y|ies)\b/i,
  /\bai animated\b/i,
  /\bai animation\b/i,
  /\bai tagalog\b/i,
  /\btagalog ai\b/i,
  /\bpinoy ai\b/i,
  /\bfilipino ai\b/i,
  /\b(?:made|created|generated)\s+(?:with|using|by)\s+ai\b/i,
  /\b(?:sora|kling|runway|hailuo|veo\s?2?|veo\s?3|luma dream|minimax|pika)\b/i,
  /#ai(?:drama|story|stories|movie|film|short|horror|romance|revenge|tagalog|pinoy)?\b/i,
  /\bai\s+(?:tales|cinema|series|episode|horror|romance|revenge|family|school)\b/i,
];

// Narrative drama/story signals (blocks generic AI visuals/pet clips)
const STORY_DRAMA_PATTERNS: RegExp[] = [
  /\bdrama\b/i,
  /\bstor(?:y|ies)\b/i,
  /\bkwento\b/i,
  /\bkuwento\b/i,
  /\bshort film\b/i,
  /\bshort movie\b/i,
  /\bmini movie\b/i,
  /\bfull movie\b/i,
  /\bfull story\b/i,
  /\bpart\s*\d+\b/i,
  /\bepisode\s*\d+\b/i,
  /\bep\.?\s*\d+\b/i,
  /\bkabanata\s*\d+\b/i,
  /\bseries\b/i,
  /\brevenge\b/i,
  /\bbetray(?:al|ed)\b/i,
  /\bkarma\b/i,
  /\bganti\b/i,
  /\blove story\b/i,
  /\bromance\b/i,
  /\bnainlove\b/i,
  /\bpag[- ]?ibig\b/i,
  /\bhusband\b/i,
  /\bwife\b/i,
  /\basawa\b/i,
  /\bfamily\b/i,
  /\bpamilya\b/i,
  /\bnanay\b/i,
  /\btatay\b/i,
  /\bmagulang\b/i,
  /\bina\b/i,
  /\bama\b/i,
  /\bschool\b/i,
  /\bhigh school\b/i,
  /\bestudyante\b/i,
  /\bbully\b/i,
  /\bpaaralan\b/i,
  /\bclassmate\b/i,
  /\bhorror\b/i,
  /\baswang\b/i,
  /\bmulto\b/i,
  /\bghost\b/i,
  /\bhaunted\b/i,
  /\bkatatakutan\b/i,
  /\btakot\b/i,
  /\bbillionaire\b/i,
  /\bbilyonaryo\b/i,
  /\bpulubi\b/i,
  /\bmah?irap\b/i,
  /\bmayaman\b/i,
  /\bofw\b/i,
  /\btindera\b/i,
  /\bhacker\b/i,
  /\bdoktora\b/i,
  /\bceo\b/i,
  /\bcomedy drama\b/i,
  /\bromantic comedy\b/i,
  /\bromcom\b/i,
  /\bkomedya\b/i,
  /\bfunny ai stor(?:y|ies)\b/i,
  /\bmystery\b/i,
  /\bmisteryo\b/i,
  /\bthriller\b/i,
  /\bdetective\b/i,
  /\bsuspense\b/i,
  /\blihim\b/i,
  /\bsecret\b/i,
  /\bmissing\b/i,
  /\bcrime story\b/i,
];

// Disallowed YouTube categoryIds (Music, Pets, Sports, Travel, Howto, Education, Science & Tech)
const DISALLOWED_YT_CATEGORIES = new Set(['10', '15', '17', '19', '26', '27', '28']);

export function extractEpisodeInfo(title: string, channelTitle = ''): {
  episodeNumber: number | null;
  seriesKey: string | null;
} {
  const patterns = [
    /\bepisode\s*(\d{1,3})\b/i,
    /\bep\.?\s*(\d{1,3})\b/i,
    /\bpart\s*(\d{1,3})\b/i,
    /\bkabanata\s*(\d{1,3})\b/i,
    /\be(\d{2,3})\b/i,
  ];

  for (const re of patterns) {
    const match = title.match(re);
    if (match) {
      const epNum = parseInt(match[1], 10);
      const stripped = title
        .replace(re, '')
        .split(/[|•\-–—]/)[0]
        .toLowerCase()
        .replace(/[^a-z0-9\s]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
      const base = `${channelTitle.toLowerCase().replace(/[^a-z0-9]/g, '')}:${stripped.slice(0, 42)}`;
      return {
        episodeNumber: Number.isFinite(epNum) && epNum > 0 && epNum < 500 ? epNum : null,
        seriesKey: stripped.length >= 4 ? base : null,
      };
    }
  }
  return { episodeNumber: null, seriesKey: null };
}

function deriveLabel(categorySlug: string, aiVerified: boolean, isRoblox: boolean): string {
  if (isRoblox && !aiVerified) return 'Roblox Drama';
  if (!aiVerified) return 'Story Drama';
  switch (categorySlug) {
    case 'pinoy-drama':
      return 'Pinoy Drama';
    case 'romance':
    case 'ai-romance':
      return 'Romance';
    case 'revenge':
    case 'ai-revenge':
      return 'Revenge';
    case 'comedy':
      return 'Comedy';
    case 'horror':
    case 'ai-horror':
      return 'Horror';
    case 'mystery':
      return 'Mystery';
    case 'roblox-drama':
      return 'Roblox Drama';
    case 'ai-mini-movies':
      return 'AI Mini Movie';
    case 'shorts':
      return 'Short Drama';
    default:
      return 'AI Drama';
  }
}

export function evaluateVideoRelevance(
  candidate: RawProviderCandidate,
  context: RelevanceContext
): RelevanceVerdict {
  const titleText = candidate.title || '';
  const channelText = candidate.channelTitle || '';
  const tagsText = (candidate.tags || []).join(' ');
  const descLead = (candidate.description || '').slice(0, 450);

  const primaryCorpus = `${titleText} | ${tagsText} | ${channelText}`;
  const fullCorpus = `${primaryCorpus} | ${descLead}`;

  const { episodeNumber, seriesKey } = extractEpisodeInfo(titleText, channelText);

  // 1. Public / playable check
  if (candidate.privacyStatus && candidate.privacyStatus !== 'public') {
    return {
      accepted: false,
      score: 0,
      aiVerified: false,
      aiLabel: 'Unavailable',
      reason: 'non_public',
      episodeNumber,
      seriesKey,
    };
  }

  // 2. Hard negative disqualifiers in title, tags, or channel (or unambiguous phrase in desc)
  for (const neg of HARD_NEGATIVE_PATTERNS) {
    if (neg.test(primaryCorpus)) {
      return {
        accepted: false,
        score: 0,
        aiVerified: false,
        aiLabel: 'Excluded',
        reason: `negative_signal:${neg.source}`,
        episodeNumber,
        seriesKey,
      };
    }
  }

  // Also reject stock-provider videos containing typical stock/background terms
  if (candidate.provider === 'pexels' || candidate.provider === 'pixabay') {
    for (const stockNeg of STOCK_DISQUALIFIERS) {
      if (stockNeg.test(fullCorpus)) {
        return {
          accepted: false,
          score: 0,
          aiVerified: false,
          aiLabel: 'Stock Excluded',
          reason: `stock_signal:${stockNeg.source}`,
          episodeNumber,
          seriesKey,
        };
      }
    }
  }

  // 3. YouTube categoryId filter
  const isRobloxMatch = /\broblox\b/i.test(primaryCorpus);
  if (candidate.provider === 'youtube' && candidate.youtubeCategoryId) {
    if (DISALLOWED_YT_CATEGORIES.has(candidate.youtubeCategoryId)) {
      return {
        accepted: false,
        score: 0,
        aiVerified: false,
        aiLabel: 'Excluded',
        reason: `disallowed_yt_category:${candidate.youtubeCategoryId}`,
        episodeNumber,
        seriesKey,
      };
    }
    if (candidate.youtubeCategoryId === '20' && !isRobloxMatch) {
      return {
        accepted: false,
        score: 0,
        aiVerified: false,
        aiLabel: 'Excluded',
        reason: 'non_roblox_gaming',
        episodeNumber,
        seriesKey,
      };
    }
  }

  // 4. Positive signals & evidence verification
  const hasAiEvidence =
    AI_EVIDENCE_PATTERNS.some((re) => re.test(fullCorpus)) ||
    /\b(?:ai|a\.i\.)\b/i.test(channelText);
  const hasStoryDrama = STORY_DRAMA_PATTERNS.some((re) => re.test(fullCorpus));
  const hasTagalogPinoy = /\b(?:pinoy|tagalog|filipino|pilipino|kwento|kuwento|aswang|multo|nanay|tatay|asawa|pulubi|ofw)\b/i.test(
    fullCorpus
  );

  // Strict stock provider guard: Pexels/Pixabay MUST explicitly prove AI-generated AND drama/story narrative
  if (candidate.provider === 'pexels' || candidate.provider === 'pixabay') {
    const explicitAiInTitleOrTags = /\bai[- ]generated\b|\bai drama\b|\bai movie\b|\bai story\b|\bai film\b/i.test(
      primaryCorpus
    );
    if (!explicitAiInTitleOrTags || !hasStoryDrama) {
      return {
        accepted: false,
        score: 0,
        aiVerified: false,
        aiLabel: 'Stock Excluded',
        reason: 'stock_provider_lacks_ai_drama_evidence',
        episodeNumber,
        seriesKey,
      };
    }
  }

  // Keep Roblox Story Drama strictly Roblox-focused (never leak unrelated non-Roblox videos)
  if (context.categorySlug === 'roblox-drama' && !isRobloxMatch) {
    return {
      accepted: false,
      score: 0,
      aiVerified: false,
      aiLabel: 'Excluded',
      reason: 'missing_roblox_signal',
      episodeNumber,
      seriesKey,
    };
  }

  // Reject Roblox gameplay without narrative story/drama context
  if (isRobloxMatch && !hasStoryDrama) {
    return {
      accepted: false,
      score: 0,
      aiVerified: false,
      aiLabel: 'Excluded',
      reason: 'roblox_without_story_signal',
      episodeNumber,
      seriesKey,
    };
  }

  // Require BOTH AI evidence AND story/drama narrative — EXCEPT Roblox Tagalog story dramas (never falsely marked aiVerified)
  const allowRobloxStory =
    (context.categorySlug === 'roblox-drama' || isRobloxMatch) &&
    isRobloxMatch &&
    hasStoryDrama &&
    hasTagalogPinoy;

  if (!hasStoryDrama) {
    return {
      accepted: false,
      score: 10,
      aiVerified: hasAiEvidence,
      aiLabel: 'Excluded',
      reason: 'missing_story_drama_narrative',
      episodeNumber,
      seriesKey,
    };
  }

  if (!hasAiEvidence && !allowRobloxStory) {
    return {
      accepted: false,
      score: 15,
      aiVerified: false,
      aiLabel: 'Excluded',
      reason: 'missing_ai_evidence',
      episodeNumber,
      seriesKey,
    };
  }

  // Calculate multi-signal relevance score (0-100)
  let score = 0;

  for (const { pattern, weight } of STRONG_POSITIVE_PATTERNS) {
    if (pattern.test(primaryCorpus)) {
      score += weight;
    } else if (pattern.test(descLead)) {
      score += Math.round(weight * 0.55);
    }
  }

  if (hasAiEvidence) score += 26;
  if (hasStoryDrama) score += 22;
  if (hasTagalogPinoy) score += 12;
  if (episodeNumber !== null) score += 8;
  if (/\b(?:ai drama|ai stories|ai story|pinoy ai|tagalog ai|ai movies?|ai cinema)\b/i.test(channelText)) {
    score += 14;
  }

  // Category-specific coherence boost
  if ((context.categorySlug === 'romance' || context.categorySlug === 'ai-romance') && /\b(?:love|romance|nainlove|pag[- ]?ibig|crush|heart|wife|husband|bride)\b/i.test(fullCorpus)) {
    score += 12;
  } else if ((context.categorySlug === 'revenge' || context.categorySlug === 'ai-revenge') && /\b(?:revenge|karma|betray|ganti|cheater|destroy|humiliat|regret|scorn)\b/i.test(fullCorpus)) {
    score += 12;
  } else if (context.categorySlug === 'comedy' && /\b(?:comedy|romantic comedy|romcom|komedya|funny|laugh|kilig|selos)\b/i.test(fullCorpus)) {
    score += 12;
  } else if ((context.categorySlug === 'horror' || context.categorySlug === 'ai-horror') && /\b(?:horror|aswang|multo|ghost|haunted|scary|demon|curse|paranormal|katatakutan|creep)\b/i.test(fullCorpus)) {
    score += 12;
  } else if (context.categorySlug === 'mystery' && /\b(?:mystery|misteryo|thriller|detective|suspense|secret|lihim|missing|crime|twist)\b/i.test(fullCorpus)) {
    score += 12;
  } else if (context.categorySlug === 'ai-mini-movies' && (candidate.durationSeconds >= 240 || /\b(?:full movie|short movie|short film|mini movie)\b/i.test(fullCorpus))) {
    score += 12;
  }

  // If user entered a literal negative query like "nature wildlife cooking", ensure no forced matches sneak in
  if (context.userQuery && HARD_NEGATIVE_PATTERNS.some((neg) => neg.test(context.userQuery || ''))) {
    const qTokens = context.userQuery
      .toLowerCase()
      .split(/\s+/)
      .filter((t) => t.length >= 4);
    const hasUnrelatedOnly = qTokens.every((tok) => HARD_NEGATIVE_PATTERNS.some((re) => re.test(tok)));
    if (hasUnrelatedOnly) {
      return {
        accepted: false,
        score: 0,
        aiVerified: false,
        aiLabel: 'Excluded',
        reason: 'unrelated_user_query',
        episodeNumber,
        seriesKey,
      };
    }
  }

  const finalScore = Math.min(100, score);
  const accepted = finalScore >= 45;

  return {
    accepted,
    score: finalScore,
    aiVerified: hasAiEvidence,
    aiLabel: deriveLabel(context.categorySlug, hasAiEvidence, isRobloxMatch),
    reason: accepted ? 'verified_ai_drama' : 'score_below_threshold',
    episodeNumber,
    seriesKey,
  };
}

export function candidateToVideoItem(
  candidate: RawProviderCandidate,
  context: RelevanceContext,
  verdict: RelevanceVerdict
): VideoItem {
  return {
    id: candidate.id,
    provider: candidate.provider,
    providerName: candidate.attribution.providerName,
    providerId: candidate.providerId,
    title: candidate.title,
    description: candidate.description,
    thumbnail: candidate.thumbnail,
    thumbnailHigh: candidate.thumbnailHigh,
    videoUrl: candidate.videoUrl,
    playerUrl: candidate.playerUrl,
    canonicalUrl: candidate.canonicalUrl,
    channelId: candidate.channelId,
    channelTitle: candidate.channelTitle,
    creatorUrl: candidate.creatorUrl,
    publishedAt: candidate.publishedAt,
    durationIso: candidate.durationIso,
    duration: candidate.duration,
    durationSeconds: candidate.durationSeconds,
    viewCount: candidate.viewCount,
    likeCount: candidate.likeCount,
    categorySlug: context.categorySlug,
    categoryName: context.categoryName,
    orientation: candidate.orientation,
    width: candidate.width ?? null,
    height: candidate.height ?? null,
    embeddable: candidate.embeddable,
    privacyStatus: candidate.privacyStatus,
    ageRestricted: candidate.ageRestricted,
    isShort: candidate.isShort,
    aiVerified: verdict.aiVerified,
    aiLabel: verdict.aiLabel,
    relevanceScore: verdict.score,
    episodeNumber: verdict.episodeNumber,
    seriesKey: verdict.seriesKey,
    attribution: candidate.attribution,
    source: candidate.attribution.providerName,
    youtubeUrl: candidate.canonicalUrl,
  };
}

export function deduplicateVideos(videos: VideoItem[]): VideoItem[] {
  const seenKeys = new Set<string>();
  const seenUrls = new Set<string>();
  const seenTitleCreator = new Set<string>();
  const result: VideoItem[] = [];

  for (const v of videos) {
    const provKey = `${v.provider}:${v.providerId}`.toLowerCase();
    const normUrl = (v.canonicalUrl || v.youtubeUrl || '')
      .toLowerCase()
      .replace(/^https?:\/\/(?:www\.)?/, '')
      .replace(/\/+$/, '');
    const normTitle = `${v.title}::${v.channelTitle}`
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '');

    if (seenKeys.has(provKey)) continue;
    if (normUrl && seenUrls.has(normUrl)) continue;
    if (normTitle.length > 10 && seenTitleCreator.has(normTitle)) continue;

    seenKeys.add(provKey);
    if (normUrl) seenUrls.add(normUrl);
    if (normTitle.length > 10) seenTitleCreator.add(normTitle);
    result.push(v);
  }

  return result;
}
