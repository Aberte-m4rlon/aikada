import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Bookmark,
  Check,
  ExternalLink,
  Film,
  Play,
  Share2,
  Sparkles,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { getVideoDetail } from '../lib/api';
import { formatCleanSynopsis, formatCleanTitle, formatDurationSeconds } from '../lib/format';
import type { VideoItem } from '../types';
import { VideoRow } from './VideoRow';

interface DramaDetailsViewProps {
  video: VideoItem;
  relatedFallback: VideoItem[];
  onBack: () => void;
  onPlay: (video: VideoItem, queue?: VideoItem[]) => void;
  onOpenDetails: (video: VideoItem) => void;
  onOpenComments: (video: VideoItem) => void;
}

export function DramaDetailsView({
  video,
  relatedFallback,
  onBack,
  onPlay,
  onOpenDetails,
}: DramaDetailsViewProps) {
  const {
    isFavorite,
    toggleFavorite,
    isFollowingCreator,
    toggleFollowCreator,
    getProgress,
    pushToast,
  } = useApp();

  const fallbackSameCreator = (target: VideoItem) =>
    relatedFallback.filter(
      (v) =>
        v.id !== target.id &&
        v.provider === target.provider &&
        v.channelTitle.toLowerCase() === target.channelTitle.toLowerCase()
    );

  const [liveVideo, setLiveVideo] = useState<VideoItem>(video);
  const [episodes, setEpisodes] = useState<VideoItem[]>(() => fallbackSameCreator(video));
  const [related, setRelated] = useState<VideoItem[]>(
    relatedFallback.filter((v) => v.id !== video.id).slice(0, 12)
  );
  const [synopsisExpanded, setSynopsisExpanded] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setSynopsisExpanded(false);
    setImgFailed(false);
    setLiveVideo(video);
    setEpisodes(fallbackSameCreator(video));
    setRelated(relatedFallback.filter((v) => v.id !== video.id).slice(0, 12));

    const controller = new AbortController();
    getVideoDetail(video.id, video.categorySlug, video.provider, controller.signal)
      .then((res) => {
        if (res.video) setLiveVideo(res.video);
        if (res.episodes?.length) {
          setEpisodes((prev) => {
            const seen = new Set<string>();
            return [...res.episodes!, ...prev].filter((item) => {
              if (item.id === video.id || seen.has(item.id)) return false;
              seen.add(item.id);
              return true;
            });
          });
        }
        if (res.related?.length) {
          setRelated(res.related.filter((v) => v.id !== video.id));
        }
      })
      .catch(() => {});

    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [video.id, video.categorySlug, video.provider]);

  const saved = isFavorite(liveVideo.id);
  const followed = isFollowingCreator(liveVideo.channelTitle);
  const progress = getProgress(liveVideo.id);
  const hasResume =
    progress &&
    progress.progressSeconds > 5 &&
    (progress.durationSeconds === 0 || progress.progressSeconds < progress.durationSeconds - 20);
  const providerName = liveVideo.providerName || liveVideo.source || 'AIKADA Source';
  const sourceUrl = liveVideo.canonicalUrl || liveVideo.youtubeUrl;

  const fullEpisodeList = [liveVideo, ...episodes.filter((e) => e.id !== liveVideo.id)].sort(
    (a, b) => {
      const epA = a.episodeNumber ?? 9999;
      const epB = b.episodeNumber ?? 9999;
      if (epA !== epB) return epA - epB;
      const ta = a.publishedAt ? new Date(a.publishedAt).getTime() : 0;
      const tb = b.publishedAt ? new Date(b.publishedAt).getTime() : 0;
      return tb - ta;
    }
  );

  const handleShare = async () => {
    try {
      const shareUrl = window.location.href;
      if (navigator.share) {
        await navigator.share({ title: formatCleanTitle(liveVideo.title), url: shareUrl });
      } else {
        await navigator.clipboard.writeText(shareUrl);
        pushToast('Link copied', 'success');
      }
    } catch {
      // dismissed
    }
  };

  const cleanTitle = formatCleanTitle(liveVideo.title);
  const synopsisText = formatCleanSynopsis(liveVideo.description, liveVideo.title);
  const collapsedSynopsis = synopsisText.replace(/\s*\n+\s*/g, ' ').trim();
  const isLong = synopsisText.length > 140;
  const thumbUrl = liveVideo.thumbnailHigh || liveVideo.thumbnail || '';
  const isVerticalCover = liveVideo.orientation === 'vertical';

  return (
    <div className="space-y-7 max-w-5xl mx-auto">
      {/* Minimal Top Bar */}
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={onBack}
          aria-label="Back"
          className="w-11 h-11 rounded-full bg-white/[0.07] hover:bg-white/[0.14] text-white flex items-center justify-center cursor-pointer"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>

        <button
          type="button"
          onClick={() => void handleShare()}
          aria-label="Share"
          className="w-11 h-11 rounded-full bg-white/[0.07] hover:bg-white/[0.14] text-white flex items-center justify-center cursor-pointer"
        >
          <Share2 className="w-4 h-4" />
        </button>
      </div>

      {/* Cinematic Cover Hero Card */}
      <section className="relative rounded-3xl overflow-hidden bg-[#141419] border border-white/[0.07] p-5 sm:p-7">
        {thumbUrl && !imgFailed && (
          <img
            src={thumbUrl}
            alt=""
            aria-hidden="true"
            className="absolute inset-0 w-full h-full object-cover opacity-25 blur-2xl scale-110 pointer-events-none"
          />
        )}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-[#0B0B0E]/95 via-[#0B0B0E]/75 to-[#0B0B0E]/50 pointer-events-none"
        />

        <div className="relative z-10 flex flex-col sm:flex-row gap-5 sm:gap-7 items-start">
          <button
            type="button"
            onClick={() => onPlay(liveVideo, fullEpisodeList)}
            aria-label={`Play ${cleanTitle}`}
            className={`relative rounded-2xl overflow-hidden bg-[#0B0B0E] shrink-0 mx-auto sm:mx-0 shadow-2xl cursor-pointer group ${
              isVerticalCover ? 'w-40 sm:w-48 aspect-[2/3]' : 'w-full sm:w-80 aspect-video'
            }`}
          >
            {imgFailed || !thumbUrl ? (
              <div className="w-full h-full bg-gradient-to-br from-[#1D1D24] via-[#141419] to-[#2A1019] flex flex-col items-center justify-center gap-2 text-zinc-400">
                <Film className="w-10 h-10 text-[#FE2C55]/80" aria-hidden="true" />
              </div>
            ) : (
              <img
                src={thumbUrl}
                alt={cleanTitle}
                onError={() => setImgFailed(true)}
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
              />
            )}
            <span className="absolute inset-0 bg-black/25 group-hover:bg-black/40 flex items-center justify-center transition">
              <span className="w-12 h-12 rounded-full bg-[#FE2C55]/90 text-white flex items-center justify-center shadow-lg">
                <Play className="w-5 h-5 fill-current ml-0.5" aria-hidden="true" />
              </span>
            </span>
          </button>

          <div className="flex-1 min-w-0 space-y-3 w-full">
            <h1 className="font-display font-extrabold text-xl sm:text-3xl text-white leading-tight">
              {cleanTitle}
            </h1>

            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2.5 py-1 rounded-full bg-white/10 text-[11px] font-bold text-white">
                {liveVideo.aiLabel || liveVideo.categoryName}
              </span>
              {liveVideo.aiVerified && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#FFB800]/15 text-[11px] font-bold text-[#FFD166]">
                  <Sparkles className="w-3 h-3" aria-hidden="true" />
                  AI Verified
                </span>
              )}
              {liveVideo.duration && (
                <span className="px-2.5 py-1 rounded-full bg-white/[0.07] text-[11px] font-semibold text-zinc-200 tabular-nums">
                  {liveVideo.duration}
                </span>
              )}
              <span className="px-2.5 py-1 rounded-full bg-white/[0.07] text-[11px] font-semibold text-zinc-300">
                {fullEpisodeList.length} {fullEpisodeList.length === 1 ? 'Ep' : 'Eps'}
              </span>
            </div>

            <div>
              <p
                className={`text-xs sm:text-sm text-zinc-200 leading-relaxed ${
                  synopsisExpanded || !isLong ? 'whitespace-pre-line' : 'line-clamp-3'
                }`}
              >
                {synopsisExpanded || !isLong ? synopsisText : collapsedSynopsis}
              </p>
              {isLong && (
                <button
                  type="button"
                  onClick={() => setSynopsisExpanded((v) => !v)}
                  className="mt-1.5 min-h-[32px] text-xs font-bold text-[#FF8DA1] hover:text-white cursor-pointer"
                >
                  {synopsisExpanded ? 'Show less' : 'Read more'}
                </button>
              )}
            </div>

            {/* Compact 3-Action Bar */}
            <div className="flex flex-wrap items-center gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => onPlay(liveVideo, fullEpisodeList)}
                className="inline-flex items-center gap-2 min-h-[44px] px-6 py-2.5 rounded-full bg-[#FE2C55] hover:bg-[#FF3F66] text-white text-sm font-bold shadow-lg transition cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current" />
                {hasResume
                  ? `Continue (${formatDurationSeconds(progress.progressSeconds)})`
                  : 'Watch Now'}
              </button>

              <button
                type="button"
                onClick={() => void toggleFavorite(liveVideo)}
                aria-pressed={saved}
                aria-label={saved ? 'Remove from watchlist' : 'Save to watchlist'}
                className={`w-11 h-11 rounded-full border flex items-center justify-center transition cursor-pointer ${
                  saved
                    ? 'bg-[#FFB800]/20 border-[#FFB800]/50 text-[#FFB800]'
                    : 'bg-[#0B0B0E]/70 border-white/15 text-white hover:bg-[#1D1D24]'
                }`}
              >
                <Bookmark className={`w-4 h-4 ${saved ? 'fill-current' : ''}`} />
              </button>

              <button
                type="button"
                aria-pressed={followed}
                onClick={() => void toggleFollowCreator(liveVideo.channelTitle, liveVideo)}
                className={`inline-flex items-center gap-1.5 px-4 min-h-[44px] rounded-full text-xs font-bold border transition cursor-pointer ${
                  followed
                    ? 'bg-white/15 border-white/25 text-white'
                    : 'bg-[#0B0B0E]/70 border-white/15 text-zinc-200 hover:bg-[#1D1D24]'
                }`}
              >
                {followed && <Check className="w-3.5 h-3.5" />}
                {followed ? 'Following' : 'Follow'}
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Numbered Episodes Grid Only */}
      <section className="space-y-3">
        <h2 className="font-display font-extrabold text-base text-white">
          Episodes ({fullEpisodeList.length})
        </h2>
        <div className="grid grid-cols-5 sm:grid-cols-8 md:grid-cols-10 gap-2">
          {fullEpisodeList.map((ep, idx) => {
            const isCurrent = ep.id === liveVideo.id;
            return (
              <button
                key={ep.id}
                type="button"
                onClick={() => onPlay(ep, fullEpisodeList)}
                aria-label={`Episode ${ep.episodeNumber || idx + 1}`}
                className={`h-11 rounded-xl font-display font-bold text-sm tabular-nums transition cursor-pointer border ${
                  isCurrent
                    ? 'bg-[#FE2C55] border-[#FE2C55] text-white'
                    : 'bg-[#141419] border-white/[0.08] text-zinc-200 hover:bg-[#1D1D24]'
                }`}
              >
                {ep.episodeNumber || idx + 1}
              </button>
            );
          })}
        </div>

        {liveVideo.provider && liveVideo.provider !== 'youtube' && (
          <a
            href={sourceUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 pt-2 text-[11px] font-medium text-zinc-400 hover:text-white"
          >
            Watch on {providerName}
            <ExternalLink className="w-3 h-3" />
          </a>
        )}
      </section>

      <VideoRow
        title="More Like This"
        videos={related}
        onPlay={(v) => onPlay(v, related)}
        onOpenDetails={onOpenDetails}
        limit={12}
      />
    </div>
  );
}
