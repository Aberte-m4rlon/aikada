import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ExternalLink,
  Heart,
  ListVideo,
  Share2,
  Sparkles,
  Tv,
  X,
  Youtube,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { getVideoDetail } from '../lib/api';
import { formatDurationSeconds, formatExactDate, formatViewCount } from '../lib/format';
import type { VideoItem } from '../types';
import { VideoPlayer } from './VideoPlayer';

interface WatchDialogProps {
  video: VideoItem | null;
  relatedFallback: VideoItem[];
  onClose: () => void;
  onSelectVideo: (video: VideoItem) => void;
}

export function WatchDialog({
  video,
  relatedFallback,
  onClose,
  onSelectVideo,
}: WatchDialogProps) {
  const {
    isFavorite,
    toggleFavorite,
    getProgress,
    recordProgress,
    preferences,
    updatePreferences,
    pushToast,
  } = useApp();

  const [dialogEl, setDialogEl] = useState<HTMLDialogElement | null>(null);
  const [liveVideo, setLiveVideo] = useState<VideoItem | null>(null);
  const [episodes, setEpisodes] = useState<VideoItem[]>([]);
  const [related, setRelated] = useState<VideoItem[]>([]);
  const [descExpanded, setDescExpanded] = useState(false);
  const [theater, setTheater] = useState(false);

  const activeVideo = liveVideo || video;

  useEffect(() => {
    if (!dialogEl) return;
    if (video) {
      if (!dialogEl.open) dialogEl.showModal();
    } else if (dialogEl.open) {
      dialogEl.close();
    }
  }, [dialogEl, video]);

  useEffect(() => {
    if (!video) {
      setLiveVideo(null);
      setEpisodes([]);
      setRelated([]);
      return;
    }

    setLiveVideo(video);
    setDescExpanded(false);
    setRelated(relatedFallback.filter((v) => v.id !== video.id).slice(0, 10));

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
        // Keep fallback metadata gracefully
      });

    return () => controller.abort();
  }, [video, relatedFallback]);

  const saved = activeVideo ? isFavorite(activeVideo.id) : false;
  const resumeEntry = activeVideo ? getProgress(activeVideo.id) : undefined;
  const startSeconds =
    resumeEntry &&
    resumeEntry.durationSeconds > 0 &&
    resumeEntry.progressSeconds < resumeEntry.durationSeconds - 20
      ? resumeEntry.progressSeconds
      : 0;

  const providerName = activeVideo?.providerName || activeVideo?.source || 'YouTube';
  const sourceUrl = activeVideo?.canonicalUrl || activeVideo?.youtubeUrl || '#';
  const providerHomeUrl =
    activeVideo?.attribution?.providerUrl ||
    (providerName === 'Pexels'
      ? 'https://www.pexels.com'
      : providerName === 'Pixabay'
        ? 'https://pixabay.com'
        : 'https://www.youtube.com');

  const navQueue = episodes.length > 0 ? episodes : related;
  const handlePrev = () => {
    if (navQueue.length > 0) onSelectVideo(navQueue[navQueue.length - 1]);
  };
  const handleNext = () => {
    if (navQueue.length > 0) onSelectVideo(navQueue[0]);
  };

  const handleShare = async () => {
    if (!activeVideo) return;
    try {
      if (navigator.share) {
        await navigator.share({
          title: activeVideo.title,
          text: `Watch "${activeVideo.title}" on AIKADA`,
          url: sourceUrl,
        });
      } else {
        await navigator.clipboard.writeText(sourceUrl);
        pushToast('Video link copied!', 'success');
      }
    } catch {
      // dismissed
    }
  };

  return (
    <dialog
      ref={setDialogEl}
      closedby="any"
      aria-labelledby="watch-dialog-title"
      onClose={() => {
        if (dialogEl) dialogEl.returnValue = '';
        onClose();
      }}
      className="w-[min(97vw,1220px)] rounded-3xl overflow-hidden"
    >
      {activeVideo && (
        <div className="dialog-surface w-full max-h-[94dvh] overflow-y-auto bg-[#080A11] border border-white/10 rounded-3xl shadow-[0_32px_90px_rgba(0,0,0,0.9)]">
          {/* Header bar */}
          <div className="sticky top-0 z-20 flex items-center justify-between gap-3 px-4 sm:px-6 py-3 bg-[#080A11]/95 backdrop-blur-xl border-b border-white/[0.08]">
            <div className="flex items-center gap-2 min-w-0">
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#8B5CF6]/20 border border-[#8B5CF6]/40 text-[11px] font-bold text-[#DDD6FE] shrink-0">
                <Sparkles className="w-3 h-3 text-[#EC4899]" aria-hidden="true" />
                {activeVideo.aiLabel || activeVideo.categoryName}
              </span>
              {activeVideo.episodeNumber && (
                <span className="px-2 py-0.5 rounded-full brand-gradient text-[11px] font-extrabold text-white shrink-0">
                  Ep {activeVideo.episodeNumber}
                </span>
              )}
              {startSeconds > 5 && (
                <span className="hidden sm:inline-block text-xs text-slate-400">
                  Resuming at {formatDurationSeconds(startSeconds)}
                </span>
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setTheater((t) => !t)}
                className="hidden lg:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/[0.07] hover:bg-white/[0.14] text-xs font-semibold text-slate-200 cursor-pointer"
              >
                <Tv className="w-3.5 h-3.5" />
                {theater ? 'Standard' : 'Theater'}
              </button>
              <a
                href={sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/[0.07] hover:bg-white/[0.14] text-xs font-semibold text-slate-200 transition"
              >
                {providerName === 'YouTube' && (
                  <Youtube className="w-3.5 h-3.5 text-rose-400" aria-hidden="true" />
                )}
                Open on {providerName}
              </a>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close movie player"
                className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-white/[0.08] hover:bg-white/[0.18] text-white transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 p-4 sm:p-6">
            {/* Full-Length Movie / Episode Player + Details */}
            <div className={theater ? 'lg:col-span-12 space-y-4' : 'lg:col-span-8 space-y-4'}>
              <VideoPlayer
                key={activeVideo.id}
                video={activeVideo}
                startSeconds={startSeconds}
                autoplay
                onProgress={(sec, dur) => recordProgress(activeVideo, sec, dur)}
                onEnded={() => {
                  if (preferences.autoplay_next && navQueue.length > 0) handleNext();
                }}
                onNext={navQueue.length > 0 ? handleNext : undefined}
              />

              {/* Episode Navigation Bar */}
              {navQueue.length > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-2xl bg-[#111520] border border-white/[0.06]">
                  <button
                    type="button"
                    onClick={handlePrev}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-white/[0.06] hover:bg-white/[0.12] text-xs font-semibold text-slate-200 cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" /> Prev {episodes.length > 0 ? 'Episode' : 'Video'}
                  </button>
                  <span className="text-[11px] font-semibold text-slate-400">
                    {episodes.length > 0
                      ? `${episodes.length} episode(s) from this series/creator`
                      : 'Continuous AI drama queue'}
                  </span>
                  <button
                    type="button"
                    onClick={handleNext}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full brand-gradient text-xs font-bold text-white cursor-pointer"
                  >
                    Next {episodes.length > 0 ? 'Episode' : 'Drama'} <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              )}

              <div>
                <h1
                  id="watch-dialog-title"
                  className="font-display font-extrabold text-lg sm:text-2xl text-white leading-snug"
                >
                  {activeVideo.title}
                </h1>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-10 h-10 rounded-full brand-gradient flex items-center justify-center text-white font-bold text-sm shrink-0">
                      {activeVideo.channelTitle.slice(0, 1).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <p className="flex items-center gap-1.5 text-sm font-bold text-white truncate">
                        {activeVideo.channelTitle}
                        {activeVideo.aiVerified === true && (
                          <CheckCircle2 className="w-4 h-4 text-[#A78BFA] shrink-0" aria-hidden="true" />
                        )}
                      </p>
                      <p className="text-xs text-slate-400">
                        {[
                          activeVideo.viewCount !== null
                            ? formatViewCount(activeVideo.viewCount)
                            : null,
                          activeVideo.publishedAt ? formatExactDate(activeVideo.publishedAt) : null,
                          providerName,
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void toggleFavorite(activeVideo)}
                      aria-pressed={saved}
                      className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs sm:text-sm font-bold border transition cursor-pointer ${
                        saved
                          ? 'bg-[#EC4899]/25 border-[#EC4899]/55 text-pink-200'
                          : 'bg-[#141926] border-white/10 text-white hover:bg-[#1E263B]'
                      }`}
                    >
                      <Heart className={`w-4 h-4 ${saved ? 'fill-current' : ''}`} />
                      {saved ? 'Liked & Saved' : 'Like & Save'}
                    </button>

                    <button
                      type="button"
                      onClick={() => void handleShare()}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#141926] border border-white/10 text-xs sm:text-sm font-semibold text-white hover:bg-[#1E263B] transition cursor-pointer"
                    >
                      <Share2 className="w-4 h-4" />
                      Share
                    </button>

                    <a
                      href={sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#141926] border border-white/10 text-xs sm:text-sm font-semibold text-slate-200 hover:bg-[#1E263B] transition"
                    >
                      <ExternalLink className="w-4 h-4" />
                      {providerName}
                    </a>
                  </div>
                </div>
              </div>

              {/* Description & Official Provider Attribution */}
              <div className="rounded-2xl bg-[#111520] border border-white/[0.06] p-4 space-y-2.5">
                {activeVideo.description && (
                  <>
                    <p
                      className={`text-xs sm:text-sm text-slate-300 leading-relaxed whitespace-pre-line ${
                        descExpanded ? '' : 'line-clamp-3'
                      }`}
                    >
                      {activeVideo.description}
                    </p>
                    {activeVideo.description.length > 180 && (
                      <button
                        type="button"
                        onClick={() => setDescExpanded((v) => !v)}
                        className="inline-flex items-center gap-1 text-xs font-bold text-[#C4B5FD] hover:text-white cursor-pointer"
                      >
                        {descExpanded ? (
                          <>
                            Show less <ChevronUp className="w-3.5 h-3.5" />
                          </>
                        ) : (
                          <>
                            Read more <ChevronDown className="w-3.5 h-3.5" />
                          </>
                        )}
                      </button>
                    )}
                  </>
                )}

                <div className="pt-2 border-t border-white/[0.06] flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
                  <span className="inline-flex items-center gap-1.5">
                    {providerName === 'YouTube' && (
                      <Youtube className="w-4 h-4 text-rose-400" aria-hidden="true" />
                    )}
                    {activeVideo.attribution?.text ||
                      `Provided by ${providerName} · ${activeVideo.channelTitle}`}
                  </span>
                  <div className="flex items-center gap-3">
                    {activeVideo.creatorUrl && (
                      <a
                        href={activeVideo.creatorUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[#C4B5FD] hover:text-white font-semibold"
                      >
                        Creator ↗
                      </a>
                    )}
                    <a
                      href={providerHomeUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-slate-300 hover:text-white font-semibold"
                    >
                      {providerName} ↗
                    </a>
                  </div>
                </div>
              </div>
            </div>

            {/* Episodes & Related AI Dramas Rail */}
            <aside className={theater ? 'lg:col-span-12 space-y-5' : 'lg:col-span-4 space-y-5'}>
              {episodes.length > 0 && (
                <div className="space-y-2.5">
                  <h2 className="flex items-center gap-2 font-display font-bold text-sm sm:text-base text-white">
                    <ListVideo className="w-4 h-4 text-[#EC4899]" />
                    Episodes & Series
                  </h2>
                  <ul
                    className={
                      theater ? 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5' : 'space-y-2'
                    }
                  >
                    {episodes.slice(0, 6).map((ep) => (
                      <QueueRow key={ep.id} item={ep} onSelect={onSelectVideo} />
                    ))}
                  </ul>
                </div>
              )}

              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-display font-bold text-sm sm:text-base text-white">
                    Related AI Dramas
                  </h2>
                  <button
                    type="button"
                    onClick={() =>
                      void updatePreferences({ autoplay_next: !preferences.autoplay_next })
                    }
                    aria-pressed={preferences.autoplay_next}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border transition cursor-pointer ${
                      preferences.autoplay_next
                        ? 'bg-[#8B5CF6]/20 border-[#8B5CF6]/45 text-[#DDD6FE]'
                        : 'bg-white/[0.05] border-white/10 text-slate-400'
                    }`}
                  >
                    Autoplay {preferences.autoplay_next ? 'On' : 'Off'}
                  </button>
                </div>

                {related.length === 0 ? (
                  <p className="rounded-2xl bg-[#111520] p-4 text-xs text-slate-400">
                    No related verified AI dramas cached yet.
                  </p>
                ) : (
                  <ul
                    className={
                      theater ? 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5' : 'space-y-2'
                    }
                  >
                    {related.slice(0, 8).map((item) => (
                      <QueueRow key={item.id} item={item} onSelect={onSelectVideo} />
                    ))}
                  </ul>
                )}
              </div>
            </aside>
          </div>
        </div>
      )}
    </dialog>
  );
}

function QueueRow({
  item,
  onSelect,
}: {
  item: VideoItem;
  onSelect: (video: VideoItem) => void;
}) {
  return (
    <li>
      <button
        type="button"
        onClick={() => onSelect(item)}
        className="w-full flex gap-3 p-2 rounded-2xl bg-[#111520] hover:bg-[#192030] border border-white/[0.05] hover:border-[#8B5CF6]/40 transition text-left cursor-pointer group"
      >
        <div className="relative w-28 aspect-video rounded-xl overflow-hidden bg-[#090B10] shrink-0">
          <img
            src={item.thumbnail}
            alt=""
            loading="lazy"
            className="w-full h-full object-cover group-hover:scale-105 transition-transform"
          />
          {item.episodeNumber && (
            <span className="absolute top-1 left-1 px-1.5 py-0.5 rounded brand-gradient text-[9px] font-extrabold text-white">
              Ep {item.episodeNumber}
            </span>
          )}
          {item.duration && (
            <span className="absolute bottom-1 right-1 px-1 py-0.5 rounded bg-black/80 text-[10px] font-bold text-white tabular-nums">
              {item.duration}
            </span>
          )}
        </div>
        <div className="min-w-0 flex-1 flex flex-col justify-center">
          <p className="text-xs font-bold text-white line-clamp-2 group-hover:text-[#E9D5FF]">
            {item.title}
          </p>
          <p className="mt-1 text-[11px] text-slate-400 truncate">{item.channelTitle}</p>
          <p className="text-[10px] text-slate-500 mt-0.5">
            {item.aiLabel || item.categoryName} · {item.providerName || item.source}
          </p>
        </div>
      </button>
    </li>
  );
}
