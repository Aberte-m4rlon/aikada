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
  /\bmusic videos?\b/i,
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
  /\bofficial trailer\b/i,
  /\bteaser trailer\b/i,
  /\bmovie trailer\b/i,
  /\bfilm trailer\b/i,
  /\bbehind the scenes\b/i,
  /\bmaking of\b/i,
  /\binstrumentals?\b/i,
  /\btype beat\b/i,
  /\bconf[eé]rence\b/i,
  /\bcharlie chaplin\b/i,
  /\bmichael jackson\b/i,
  /\bmanchester united\b/i,
  /\btrump\b/i,
  /\bepstein\b/i,
  /\bmaga\b/i,
  /\bdiddy\b/i,
  /\bbitcoin\b/i,
  /\bbook trailer\b/i,
  /\bcrime patrol\b/i,
  /\bpublic domain\b/i,
  /\bhonest review\b/i,
  /\bmovie review\b/i,
  /\breview\s*[-–—:]/i,
  /^live:/i,
  /\bproject update\b/i,
  /\b(?:19[0-6]\d)\b/,
  /\bai news\b/i,
  /\bcrypto\b/i,
  /\baffiliate\b/i,
  // Gaming, esports, retro games
  /\b(?:cs2|cs2clips|counter[- ]?strike|linuxgaming|gameplay|commodore\s*64|c64|mafia\s*[23]|gta\s*[v5]?|minecraft|fortnite|valorant|halo\s*\d|super mario|earthbound|twitch|streamer|temple run|gamingzone|gaming zone|car race)\b/i,
  // Music performances, concerts, audio roleplay
  /\b(?:live performance|babymonster|k[- ]?pop|piano concerto|swedish house mafia|asmr|daddiverse|audio roleplay|song cover)\b/i,
  // Tech, business, news, essays, repairs, meta
  /\b(?:fluorescent tube|led tube|pinball|skyscrapers|curl maintainer|base model|open[- ]?source|propaganda mill|surveillance capitalism|ai hype theater|freedom cities|governance|revenue model|eu parliament|apple lawsuit|tts bot|replicates my voice|demonstration of|biomnigem|how to become|how i made|for \$\d+|commentary|essay|documentary|keynote|interview|engineering teams?|ai[- ]native|what could ai help us)\b/i,
  // Explicit or crude viral clips
  /(?:^|[\s([\-_/+])(?:18\+|\+18)(?:$|[\s)\]\-_!.,])|\b(?:domme|bdsm|shits?\s+pants|poops?\s+pants)\b/i,
  // Pre-1990 classic/retro films
  /(?:\(|\[|\b)(?:19[0-8]\d)(?:\)|\]|\b)/,
];

const DESCRIPTION_NEGATIVE_PATTERNS =
  /\b(?:central park interview|coding assistant|scientific progress|meet the scientists|temple run\s*\d*|gamingzone|my podcast|in this tutorial|in this interview)\b/i;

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

// Regional Tagalog/Filipino terms excluded from default global PineDrama feeds unless explicitly searched
const TAGALOG_REGIONAL_PATTERN =
  /\b(?:pinoy|tagalog|filipino|pilipino|kwento|kuwento|aswang|multo|pulubi|bilyonaryo|tindera|magulang|itinaboy|minaliit|kabanata|asawa|nanay|tatay|pamilya|mahirap|mayaman|nainlove|katatakutan|ofw|doktora|bangketa)\b/i;

// Authentic PineDrama drama/short-film format signals (excludes bare single genre nouns so unrelated clips cannot bypass hasAiEvidence)
const PINEDRAMA_SHORT_DRAMA_PATTERN =
  /\b(?:short drama|complete short drama|full short drama|mini drama|microdrama|micro drama|vertical drama|contract marriage|marriage contract|contract wife|contract husband|short film|horror short|thriller short|fantasy short|sci[- ]?fi short|animated short|mini movie|short movie|full drama|episode\s*\d+|ep\.?\s*\d+)\b/i;

// High-confidence multi-word positive AI drama signals
const STRONG_POSITIVE_PATTERNS: Array<{ pattern: RegExp; weight: number }> = [
  { pattern: /\bai[- ]generated drama\b/i, weight: 45 },
  { pattern: /\bai short (?:movie|film|drama)\b/i, weight: 45 },
  { pattern: /\bai mini movie\b/i, weight: 42 },
  { pattern: /\bai drama full movie\b/i, weight: 45 },
  { pattern: /\bbillionaire ai drama\b/i, weight: 45 },
  { pattern: /\bceo ai (?:short )?drama\b/i, weight: 45 },
  { pattern: /\bcontract (?:marriage|husband|wife|bride)\b/i, weight: 38 },
  { pattern: /\bwerewolf ai\b/i, weight: 45 },
  { pattern: /\balpha romance\b/i, weight: 40 },
  { pattern: /\bmafia ai\b/i, weight: 45 },
  { pattern: /\bmafia (?:romance|boss|don)\b/i, weight: 38 },
  { pattern: /\bsecret heir\b/i, weight: 36 },
  { pattern: /\bhidden billionaire\b/i, weight: 38 },
  { pattern: /\bai revenge (?:story|drama|short)\b/i, weight: 44 },
  { pattern: /\bai love (?:story|drama)\b/i, weight: 42 },
  { pattern: /\bai romance (?:drama|short|movie|series)\b/i, weight: 44 },
  { pattern: /\bai family drama\b/i, weight: 42 },
  { pattern: /\bai horror (?:story|drama|movie|film|short)\b/i, weight: 44 },
  { pattern: /\bai school drama\b/i, weight: 42 },
  { pattern: /\bai animated drama\b/i, weight: 42 },
  { pattern: /\bai comedy (?:drama|story|movie|short)\b/i, weight: 42 },
  { pattern: /\bai romantic comedy\b/i, weight: 42 },
  { pattern: /\bai mystery (?:drama|story|movie|film|short)\b/i, weight: 44 },
  { pattern: /\bai (?:crime )?thriller (?:drama|story|short film|movie)?\b/i, weight: 44 },
  { pattern: /\bai sci[- ]?fi (?:thriller|short film|drama)\b/i, weight: 44 },
  { pattern: /\bai short films?\b/i, weight: 40 },
  { pattern: /\bai drama\b/i, weight: 38 },
  { pattern: /\bai movie\b/i, weight: 34 },
  { pattern: /\bai stor(?:y|ies)\b/i, weight: 34 },
  { pattern: /#(?:aidrama|aistory|shortdrama|minidrama|animateddrama|ceodrama)\b/i, weight: 36 },
  { pattern: /\bpinoy ai drama\b/i, weight: 42 },
  { pattern: /\btagalog ai drama\b/i, weight: 42 },
  { pattern: /\broblox (?:tagalog|pinoy|ai) stor(?:y|ies)\b/i, weight: 42 },
];

// Concrete AI-generation evidence (used strictly before marking aiVerified=true)
const AI_EVIDENCE_PATTERNS: RegExp[] = [
  /\bai[- ]generated\b/i,
  /\bai drama\b/i,
  /\bai movie\b/i,
  /\bai film\b/i,
  /\bai short films?\b/i,
  /\bai short movies?\b/i,
  /\bai short drama\b/i,
  /\bai mini movie\b/i,
  /\bai stor(?:y|ies)\b/i,
  /\bai animated\b/i,
  /\bai animation\b/i,
  /\bai\.?\s*lovestories\b/i,
  /\bai romance\b/i,
  /\bai crime\b/i,
  /\bai thriller\b/i,
  /\bai sci[- ]?fi\b/i,
  /\bai fantasy\b/i,
  /\bai mafia\b/i,
  /\bai billionaire\b/i,
  /\bai horror\b/i,
  /\bai revenge\b/i,
  /\bhero ai\b/i,
  /\bsecretdrama ai\b/i,
  /\blivefable ai\b/i,
  /\bcinedream\b/i,
  /\byoyo ai\b/i,
  /\b(?:made|created|generated)\s+(?:with|using|by)\s+ai\b/i,
  /\b(?:sora\s*\d*|kling\s*\d*|runway\s*gen|runway|hailuo|veo\s*\d*|luma\s*dream|luma|minimax|pika|seedance|midjourney|wan\s*2)\b/i,
  /\bai[- ]assisted\b/i,
  /\bai cinematic\b/i,
  /\bai studio\b/i,
  /\bai video\b/i,
  /#ai\b/i,
  /#ai(?:drama|story|stories|movie|film|films|short|shorts|horror|romance|revenge|tagalog|pinoy|animateddrama)\b/i,
  /#animateddrama\b/i,
  /\bai\s+(?:tales|cinema|series|episode|horror|romance|revenge|family|school)\b/i,
];

// Narrative drama/story signals (blocks generic AI visuals/pet clips)
const STORY_DRAMA_PATTERNS: RegExp[] = [
  /\bdrama\b/i,
  /\bshort drama\b/i,
  /\bmini drama\b/i,
  /\bmicro drama\b/i,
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
  /\bseries\b/i,
  /\brevenge\b/i,
  /\bbetray(?:al|ed)\b/i,
  /\bcomeback\b/i,
  /\bkarma\b/i,
  /\blove story\b/i,
  /\bromance\b/i,
  /\bcontract marriage\b/i,
  /\bcontract husband\b/i,
  /\bwerewolf\b/i,
  /\balpha\b/i,
  /\bwolf\b/i,
  /\bmafia\b/i,
  /\bheir(?:ess)?\b/i,
  /\breborn\b/i,
  /\brebirth\b/i,
  /\babandoned\b/i,
  /\bdivorce\b/i,
  /\bmistress\b/i,
  /\baltar\b/i,
  /\btycoon\b/i,
  /\bblack card\b/i,
  /\bex[- ](?:husband|wife)\b/i,
  /\bstepmother\b/i,
  /\btriplets\b/i,
  /\bqueen\b/i,
  /\bbride\b/i,
  /\bmarried\b/i,
  /\bhusband\b/i,
  /\bwife\b/i,
  /\bfamily\b/i,
  /\bschool\b/i,
  /\bhigh school\b/i,
  /\bbully\b/i,
  /\bclassmate\b/i,
  /\bhorror\b/i,
  /\bghost\b/i,
  /\bhaunted\b/i,
  /\bscary\b/i,
  /\bwitching\b/i,
  /\bbillionaire\b/i,
  /\bmillionaire\b/i,
  /\bceo\b/i,
  /\bcomedy drama\b/i,
  /\bromantic comedy\b/i,
  /\bromcom\b/i,
  /\bmystery\b/i,
  /\bthriller\b/i,
  /\bcrime\b/i,
  /\bsci[- ]?fi\b/i,
  /\bdetective\b/i,
  /\bsuspense\b/i,
  /\bsecret\b/i,
  /\bmissing\b/i,
  /\bpinoy\b/i,
  /\btagalog\b/i,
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
  switch (categorySlug) {
    case 'billionaire':
      return 'Billionaire';
    case 'romance':
    case 'ai-romance':
      return 'Romance';
    case 'revenge':
    case 'ai-revenge':
      return 'Revenge';
    case 'fantasy':
      return 'Fantasy';
    case 'mafia':
      return 'Mafia';
    case 'horror':
    case 'ai-horror':
      return 'Horror';
    case 'mystery':
      return 'Thriller';
    case 'ai-mini-movies':
      return 'Movie';
    case 'shorts':
      return 'Short Drama';
    default:
      return aiVerified ? 'AI Drama' : 'Short Drama';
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

  // 1b. Reject hashtag-soup titles with fewer than 6 readable characters
  const readableTitle = titleText.replace(/#\S+/g, '').replace(/[^a-zA-Z0-9]/g, '');
  if (readableTitle.length < 6) {
    return {
      accepted: false,
      score: 0,
      aiVerified: false,
      aiLabel: 'Excluded',
      reason: 'hashtag_only_title',
      episodeNumber,
      seriesKey,
    };
  }

  // 1c. Keep default global feed aligned to PineDrama AI short dramas (allow Tagalog only when explicitly queried)
  const explicitRegionalQuery = /(?:pinoy|tagalog|filipino|pilipino)/i.test(context.userQuery || '');
  const explicitForeignLangQuery =
    /(?:pinoy|tagalog|filipino|pilipino|spanish|espanol|korean|chinese|japanese|hindi|urdu|arabic|french|turkish)/i.test(
      context.userQuery || ''
    );
  if (!explicitRegionalQuery && TAGALOG_REGIONAL_PATTERN.test(primaryCorpus)) {
    return {
      accepted: false,
      score: 0,
      aiVerified: false,
      aiLabel: 'Excluded',
      reason: 'non_pinedrama_regional_language',
      episodeNumber,
      seriesKey,
    };
  }

  // 1d. Reject predominantly non-Latin titles unless explicitly requested
  if (!explicitForeignLangQuery) {
    const cleanTitleLetters = titleText.replace(/#\S*/g, '');
    const allLetters = cleanTitleLetters.match(/\p{L}/gu) || [];
    const asciiLatinLetters = cleanTitleLetters.match(/[A-Za-z]/g) || [];
    if (allLetters.length >= 6 && asciiLatinLetters.length / allLetters.length < 0.55) {
      return {
        accepted: false,
        score: 0,
        aiVerified: false,
        aiLabel: 'Excluded',
        reason: 'non_english_script',
        episodeNumber,
        seriesKey,
      };
    }
  }

  // 2. Hard negative disqualifiers in title, tags, or channel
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

  // 2b. Check leading description for interview/essay/gaming leaks
  const leadingDesc = (candidate.description || '').slice(0, 260);
  const descMatch = leadingDesc.match(DESCRIPTION_NEGATIVE_PATTERNS);
  if (descMatch) {
    return {
      accepted: false,
      score: 0,
      aiVerified: false,
      aiLabel: 'Excluded',
      reason: `negative_desc_signal:${descMatch[0].toLowerCase()}`,
      episodeNumber,
      seriesKey,
    };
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
    Boolean(candidate.aiUsageHint) ||
    AI_EVIDENCE_PATTERNS.some((re) => re.test(fullCorpus)) ||
    /\b(?:ai|a\.i\.)\b/i.test(channelText);
  const hasStoryDrama = STORY_DRAMA_PATTERNS.some((re) => re.test(fullCorpus));
  const hasPineDramaSignal = PINEDRAMA_SHORT_DRAMA_PATTERN.test(primaryCorpus);
  const hasTagalogPinoy = TAGALOG_REGIONAL_PATTERN.test(fullCorpus);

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

  const allowRobloxStory =
    explicitRegionalQuery && isRobloxMatch && hasStoryDrama && hasTagalogPinoy;
  const allowShortDrama =
    (candidate.provider === 'dailymotion' ||
      candidate.provider === 'peertube' ||
      candidate.provider === 'odysee') &&
    hasStoryDrama &&
    hasPineDramaSignal;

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

  // Reject podcasts/livestreams over 75 minutes unless clearly an AI full movie/drama
  if (
    candidate.durationSeconds > 4500 &&
    !(hasAiEvidence && /\b(?:full movie|full drama|complete)\b/i.test(titleText))
  ) {
    return {
      accepted: false,
      score: 0,
      aiVerified: hasAiEvidence,
      aiLabel: 'Excluded',
      reason: 'duration_too_long',
      episodeNumber,
      seriesKey,
    };
  }

  // Pixabay/Pexels strictly require AI evidence; PeerTube/Odysee/Dailymotion also allow genuine short dramas/short films (keeping aiVerified strictly false unless AI evidence exists).
  if (!hasAiEvidence && !allowRobloxStory && !allowShortDrama) {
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
  else if (allowShortDrama) score += 24;
  if (hasStoryDrama) score += 22;
  if (
    (candidate.provider === 'dailymotion' || candidate.provider === 'odysee') &&
    candidate.orientation === 'vertical'
  ) {
    score += 8;
  }
  if (episodeNumber !== null) score += 8;
  if (/\b(?:ai drama|ai stories|ai story|ai movies?|ai cinema|ai short films|hero ai|secretdrama ai)\b/i.test(channelText)) {
    score += 14;
  }

  // Category-specific coherence boost
  if (context.categorySlug === 'billionaire' && /\b(?:billionaire|ceo|tycoon|contract marriage|contract husband|black card|heiress|rich)\b/i.test(fullCorpus)) {
    score += 14;
  } else if ((context.categorySlug === 'romance' || context.categorySlug === 'ai-romance') && /\b(?:love|romance|crush|heart|wife|husband|bride|marriage)\b/i.test(fullCorpus)) {
    score += 12;
  } else if ((context.categorySlug === 'revenge' || context.categorySlug === 'ai-revenge') && /\b(?:revenge|karma|betray|cheater|comeback|destroy|humiliat|regret|scorn|divorce)\b/i.test(fullCorpus)) {
    score += 12;
  } else if (context.categorySlug === 'fantasy' && /\b(?:werewolf|alpha|wolf|pack|dragon|fantasy|magic|mate|luna)\b/i.test(fullCorpus)) {
    score += 14;
  } else if (context.categorySlug === 'mafia' && /\b(?:mafia|don|boss|cartel|mob|dangerous man|underworld)\b/i.test(fullCorpus)) {
    score += 14;
  } else if ((context.categorySlug === 'horror' || context.categorySlug === 'ai-horror') && /\b(?:horror|ghost|haunted|scary|demon|curse|paranormal|witching|creep)\b/i.test(fullCorpus)) {
    score += 12;
  } else if (context.categorySlug === 'mystery' && /\b(?:mystery|thriller|detective|suspense|secret|missing|crime|twist|sci[- ]?fi)\b/i.test(fullCorpus)) {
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
    reason: accepted
      ? hasAiEvidence
        ? 'verified_ai_drama'
        : 'verified_short_drama'
      : 'score_below_threshold',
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
    hlsUrl: candidate.hlsUrl ?? null,
    embedUrl: candidate.embedUrl ?? null,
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
