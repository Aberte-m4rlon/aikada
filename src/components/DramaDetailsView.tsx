import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Bookmark,
  CheckCircle2,
  Clock,
  ExternalLink,
  ListVideo,
  Play,
  Share2,
  Sparkles,
  Youtube,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { getVideoDetail } from '../lib/api';
import {
  formatDurationSeconds,
  formatExactDate,
  formatViewCount,
} from '../lib/format';
import type { VideoItem } from '../types';
import { VideoRow } from './VideoRow';

interface DramaDetailsViewProps {
  video: VideoItem;
  relatedFallback: VideoItem[];
  onBack: () => void;
  onPlay: (video: VideoItem) => void;
  onOpenDetails: (video: VideoItem) => void;
}

export function DramaDetailsView({
  video,
  relatedFallback,
  onBack,
  onPlay,
  onOpenDetails,
}: DramaDetailsViewProps) {
  const { isFavorite, toggleFavorite, getProgress, pushToast } = useApp();
  const [liveVideo, setLiveVideo] = useState<VideoItem>(video);
  const [episodes, setEpisodes] = useState<VideoItem[]>([]);
  const [related, setRelated] = useState<VideoItem[]>(
    relatedFallback.filter((v) => v.id !== video.id).slice(0, 10)
  );
  const [loadingEpisodes, setLoadingEpisodes] = useState(true);
  const [synopsisExpanded, setSynopsisExpanded] = useState(false);

  useEffect(() => {
    setSynopsisExpanded(false);
    setLiveVideo(video);
    setEpisodes([]);
    setRelated(relatedFallback.filter((v) => v.id !== video.id).slice(0, 10));
    setLoadingEpisodes(true);

    const controller = new AbortController();
    getVideoDetail(video.id, video.categorySlug, video.provider, controller.signal)
      .then((res) => {
        if (res.video) setLiveVideo(res.video);
        setEpisodes(res.episodes || []);
        if (res.related?.length) {
          setRelated(res.related.filter((v) => v.id !== video.id));
        }
      })
      .catch(() => {
        // Keep initial metadata & fallback recommendations
      })
      .finally(() => setLoadingEpisodes(false));

    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [video.id, video.categorySlug, video.provider]);

  const saved = isFavorite(liveVideo.id);
  const progress = getProgress(liveVideo.id);
  const hasResume =
    progress &&
    progress.progressSeconds > 5 &&
    (progress.durationSeconds === 0 || progress.progressSeconds < progress.durationSeconds - 20);
  const providerName = liveVideo.providerName || liveVideo.source || 'YouTube';
  const sourceUrl = liveVideo.canonicalUrl || liveVideo.youtubeUrl;

  const fullEpisodeList = [liveVideo, ...episodes.filter((e) => e.id !== liveVideo.id)];

  const handleShare = async () => {
    try {
      if (navigator.share) {
        await navigator.share({
          title: liveVideo.title,
          text: `Watch "${liveVideo.title}" on AIKADA`,
          url: sourceUrl,
        });
      } else {
        await navigator.clipboard.writeText(sourceUrl);
        pushToast('Drama link copied!', 'success');
      }
    } catch {
      // dismissed
    }
  };

  return (
    <div className="space-y-8">
      {/* Back / Breadcrumb Header */}
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#181A22] hover:bg-[#252834] border border-white/10 text-xs sm:text-sm font-bold text-white transition cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Back
        </button>

        <span className="text-xs font-semibold text-zinc-400 truncate">
          {liveVideo.categoryName} · {providerName}
        </span>
      </div>

      {/* Cinematic Two-Column Drama Details Hero */}
      <section className="relative rounded-3xl overflow-hidden bg-[#111218] border border-white/[0.08] shadow-2xl">
        {/* Blurred Backdrop */}
        <img
          src={liveVideo.thumbnailHigh || liveVideo.thumbnail}
          alt=""
          aria-hidden="true"
          className="absolute inset-0 w-full h-full object-cover opacity-30 blur-xl scale-110"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-[#09090C] via-[#09090C]/80 to-[#09090C]/65"
        />

        <div className="relative z-10 p-5 sm:p-8 lg:p-10 grid grid-cols-1 md:grid-cols-12 gap-6 lg:gap-9 items-start">
          {/* Tall Cinematic Poster */}
          <div className="md:col-span-4 lg:col-span-3 mx-auto md:mx-0 w-52 sm:w-60 md:w-full">
            <button
              type="button"
              onClick={() => onPlay(liveVideo)}
              aria-label={`Play ${liveVideo.title}`}
              className="group relative block w-full aspect-[2/3] rounded-2xl overflow-hidden border border-white/15 shadow-[0_24px_60px_rgba(0,0,0,0.85)] bg-[#14151C] cursor-pointer"
            >
              <img
                src={liveVideo.thumbnailHigh || liveVideo.thumbnail}
                alt={liveVideo.title}
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
              />
              <div className="absolute inset-0 bg-black/25 group-hover:bg-black/40 transition flex items-center justify-center">
                <span className="w-14 h-14 rounded-full brand-gradient text-white flex items-center justify-center brand-glow group-hover:scale-110 transition-transform">
                  <Play className="w-6 h-6 fill-current ml-0.5" />
                </span>
              </div>
              {liveVideo.duration && (
                <span className="absolute bottom-3 right-3 px-2 py-0.5 rounded-md bg-black/85 text-xs font-bold text-white tabular-nums">
                  {liveVideo.duration}
                </span>
              )}
            </button>
          </div>

          {/* Drama Metadata & Actions */}
          <div className="md:col-span-8 lg:col-span-9 space-y-5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-3 py-1 rounded-full brand-gradient text-white text-xs font-extrabold uppercase tracking-wider">
                {liveVideo.aiLabel || liveVideo.categoryName}
              </span>
              {liveVideo.aiVerified === true && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/10 border border-white/15 text-xs font-bold text-white">
                  <Sparkles className="w-3.5 h-3.5 text-[#FB923C]" />
                  Verified AI Drama
                </span>
              )}
              <span className="px-2.5 py-1 rounded-full bg-black/55 border border-white/10 text-xs font-semibold text-zinc-200">
                {fullEpisodeList.length} {fullEpisodeList.length === 1 ? 'Episode' : 'Episodes'}
              </span>
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-black/55 border border-white/10 text-xs font-semibold text-zinc-200">
                {providerName === 'YouTube' && <Youtube className="w-3.5 h-3.5 text-[#E50914]" />}
                {providerName}
              </span>
            </div>

            <h1 className="font-display font-extrabold text-2xl sm:text-4xl text-white leading-tight">
              {liveVideo.title}
            </h1>

            <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs sm:text-sm text-zinc-300">
              <span className="inline-flex items-center gap-1.5 font-bold text-white">
                {liveVideo.channelTitle}
                {liveVideo.aiVerified === true && (
                  <CheckCircle2 className="w-4 h-4 text-[#FB7185]" />
                )}
              </span>
              {liveVideo.viewCount !== null && (
                <>
                  <span>•</span>
                  <span>{formatViewCount(liveVideo.viewCount)}</span>
                </>
              )}
              {liveVideo.publishedAt && (
                <>
                  <span>•</span>
                  <span>{formatExactDate(liveVideo.publishedAt)}</span>
                </>
              )}
            </div>

            {(() => {
              const synopsisText =
                liveVideo.description && liveVideo.description.trim().length > 20
                  ? liveVideo.description.trim()
                  : `Stream "${liveVideo.title}" by ${liveVideo.channelTitle} in the ${liveVideo.categoryName} collection on AIKADA. Officially discovered via ${providerName}.`;
              const isLongSynopsis = synopsisText.length > 260;
              return (
                <div className="space-y-1.5">
                  <h2 className="text-xs font-bold uppercase tracking-widest text-zinc-400">
                    Synopsis
                  </h2>
                  <p
                    className={`text-sm sm:text-[15px] text-zinc-200 leading-relaxed whitespace-pre-line max-w-3xl ${
                      isLongSynopsis && !synopsisExpanded ? 'line-clamp-4' : ''
                    }`}
                  >
                    {synopsisText}
                  </p>
                  {isLongSynopsis && (
                    <button
                      type="button"
                      onClick={() => setSynopsisExpanded((v) => !v)}
                      className="text-xs font-bold text-[#FB7185] hover:text-white transition cursor-pointer"
                    >
                      {synopsisExpanded ? 'Show less' : 'Read more'}
                    </button>
                  )}
                </div>
              );
            })()}

            {/* Action Buttons */}
            <div className="flex flex-wrap items-center gap-3 pt-2">
              {hasResume ? (
                <>
                  <button
                    type="button"
                    onClick={() => onPlay(liveVideo)}
                    className="inline-flex items-center gap-2 px-7 py-3 rounded-full brand-gradient text-white text-sm font-extrabold brand-glow hover:brightness-110 transition cursor-pointer"
                  >
                    <Clock className="w-4 h-4" />
                    Continue Watching ({formatDurationSeconds(progress.progressSeconds)})
                  </button>
                  <button
                    type="button"
                    onClick={() => onPlay(liveVideo)}
                    className="inline-flex items-center gap-2 px-5 py-3 rounded-full bg-white/12 hover:bg-white/20 border border-white/20 text-white text-sm font-bold transition cursor-pointer"
                  >
                    <Play className="w-4 h-4 fill-current" />
                    Play
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => onPlay(liveVideo)}
                  className="inline-flex items-center gap-2 px-8 py-3 rounded-full brand-gradient text-white text-sm font-extrabold brand-glow hover:brightness-110 transition cursor-pointer"
                >
                  <Play className="w-4 h-4 fill-current" />
                  Play Now
                </button>
              )}

              <button
                type="button"
                onClick={() => void toggleFavorite(liveVideo)}
                aria-pressed={saved}
                className={`inline-flex items-center gap-2 px-5 py-3 rounded-full text-sm font-bold border transition cursor-pointer ${
                  saved
                    ? 'bg-[#E50914]/25 border-[#E50914]/60 text-rose-200'
                    : 'bg-[#181A22] border-white/15 text-white hover:bg-[#252834]'
                }`}
              >
                <Bookmark className={`w-4 h-4 ${saved ? 'fill-current' : ''}`} />
                {saved ? 'Saved' : 'Save Drama'}
              </button>

              <button
                type="button"
                onClick={() => void handleShare()}
                className="inline-flex items-center gap-2 px-4 py-3 rounded-full bg-[#181A22] border border-white/15 text-sm font-semibold text-white hover:bg-[#252834] transition cursor-pointer"
              >
                <Share2 className="w-4 h-4" />
                Share
              </button>

              <a
                href={sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-4 py-3 rounded-full bg-black/50 border border-white/10 text-sm font-semibold text-zinc-300 hover:text-white hover:bg-black/75 transition"
              >
                <ExternalLink className="w-4 h-4" />
                {providerName}
              </a>
            </div>

            <p className="text-[11px] text-zinc-400 pt-1">
              {liveVideo.attribution?.text ||
                `Official source: ${providerName} · ${liveVideo.channelTitle}`}
            </p>
          </div>
        </div>
      </section>

      {/* Episode List */}
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 font-display font-extrabold text-xl text-white">
            <ListVideo className="w-5 h-5 text-[#F43F5E]" />
            Episodes ({fullEpisodeList.length})
          </h2>
          {loadingEpisodes && (
            <span className="text-xs text-zinc-400">Checking more episodes...</span>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {fullEpisodeList.map((ep, idx) => {
            const epProgress = getProgress(ep.id);
            const pct =
              epProgress && epProgress.durationSeconds > 0
                ? Math.min(100, Math.round((epProgress.progressSeconds / epProgress.durationSeconds) * 100))
                : 0;
            const isCurrent = ep.id === liveVideo.id;
            return (
              <button
                key={ep.id}
                type="button"
                onClick={() => onPlay(ep)}
                className={`group flex items-center gap-3.5 p-2.5 rounded-2xl border text-left transition cursor-pointer ${
                  isCurrent
                    ? 'bg-[#E50914]/15 border-[#E50914]/50'
                    : 'bg-[#14151C] border-white/[0.06] hover:bg-[#1C1E28] hover:border-white/15'
                }`}
              >
                <div className="relative w-28 aspect-video rounded-xl overflow-hidden bg-[#09090C] shrink-0">
                  <img
                    src={ep.thumbnail}
                    alt=""
                    loading="lazy"
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                  />
                  <span className="absolute inset-0 bg-black/30 flex items-center justify-center opacity-0 group-hover:opacity-100 transition">
                    <Play className="w-5 h-5 text-white fill-current" />
                  </span>
                  {ep.duration && (
                    <span className="absolute bottom-1 right-1 px-1 py-0.5 rounded bg-black/85 text-[10px] font-bold text-white tabular-nums">
                      {ep.duration}
                    </span>
                  )}
                  {pct > 0 && (
                    <span className="absolute bottom-0 inset-x-0 h-1 bg-white/25">
                      <span className="block h-full brand-gradient" style={{ width: `${pct}%` }} />
                    </span>
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#FB7185]">
                    {ep.episodeNumber ? `Episode ${ep.episodeNumber}` : `Part ${idx + 1}`}
                    {isCurrent && ' · Selected'}
                  </p>
                  <p className="mt-0.5 text-xs sm:text-sm font-bold text-white line-clamp-2 group-hover:text-[#FDA4AF]">
                    {ep.title}
                  </p>
                  <p className="mt-1 text-[11px] text-zinc-400 truncate">
                    {ep.viewCount !== null ? formatViewCount(ep.viewCount) : ep.categoryName}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Recommended Dramas */}
      <VideoRow
        title="Recommended Dramas"
        icon="sparkles"
        videos={related}
        onPlay={onPlay}
        onOpenDetails={onOpenDetails}
        limit={10}
      />
    </div>
  );
}
