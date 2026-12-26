import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Heart,
  Share2,
  Sparkles,
  X,
  Youtube,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { getVideoDetail } from '../lib/api';
import { formatDurationSeconds, formatExactDate, formatViewCount } from '../lib/format';
import type { VideoItem } from '../types';
import { YouTubePlayer } from './YouTubePlayer';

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
  const [related, setRelated] = useState<VideoItem[]>([]);
  const [descExpanded, setDescExpanded] = useState(false);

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
      setRelated([]);
      return;
    }

    setLiveVideo(video);
    setDescExpanded(false);
    setRelated(relatedFallback.filter((v) => v.id !== video.id).slice(0, 10));

    const controller = new AbortController();
    getVideoDetail(video.id, video.categorySlug, controller.signal)
      .then((res) => {
        if (res.video) setLiveVideo(res.video);
        if (res.related?.length) {
          setRelated(res.related.filter((v) => v.id !== video.id));
        }
      })
      .catch(() => {
        // Keep fallback metadata/related list gracefully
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

  const handleShare = async () => {
    if (!activeVideo) return;
    try {
      if (navigator.share) {
        await navigator.share({
          title: activeVideo.title,
          text: `Watch "${activeVideo.title}" on AIKADA`,
          url: activeVideo.youtubeUrl,
        });
      } else {
        await navigator.clipboard.writeText(activeVideo.youtubeUrl);
        pushToast('YouTube link copied!', 'success');
      }
    } catch {
      // user dismissed share sheet
    }
  };

  const handleNext = () => {
    if (related.length > 0) {
      onSelectVideo(related[0]);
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
      className="w-[min(96vw,1180px)] rounded-3xl overflow-hidden"
    >
      {activeVideo && (
        <div className="dialog-surface w-full max-h-[92dvh] overflow-y-auto bg-[#0D111A] border border-white/10 rounded-3xl shadow-[0_32px_90px_rgba(0,0,0,0.85)]">
          {/* Header bar */}
          <div className="sticky top-0 z-20 flex items-center justify-between gap-3 px-4 sm:px-6 py-3.5 bg-[#0D111A]/95 backdrop-blur-xl border-b border-white/[0.07]">
            <div className="flex items-center gap-2 min-w-0">
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#8B5CF6]/20 border border-[#8B5CF6]/35 text-[11px] font-bold text-[#C4B5FD] shrink-0">
                <Sparkles className="w-3 h-3" aria-hidden="true" />
                {activeVideo.categoryName}
              </span>
              {startSeconds > 5 && (
                <span className="hidden sm:inline-block text-xs text-slate-400">
                  Resuming at {formatDurationSeconds(startSeconds)}
                </span>
              )}
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <a
                href={activeVideo.youtubeUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/[0.07] hover:bg-white/[0.14] text-xs font-semibold text-slate-200 transition"
              >
                <Youtube className="w-3.5 h-3.5 text-rose-400" aria-hidden="true" />
                Watch on YouTube
              </a>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close video player"
                className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-white/[0.08] hover:bg-white/[0.16] text-white transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 p-4 sm:p-6">
            {/* Main Player + Details */}
            <div className="lg:col-span-8 space-y-4">
              <YouTubePlayer
                key={activeVideo.id}
                video={activeVideo}
                startSeconds={startSeconds}
                autoplay
                onProgress={(sec, dur) => recordProgress(activeVideo, sec, dur)}
                onEnded={() => {
                  if (preferences.autoplay_next && related.length > 0) {
                    handleNext();
                  }
                }}
                onNext={related.length > 0 ? handleNext : undefined}
              />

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
                        <CheckCircle2 className="w-4 h-4 text-[#8B5CF6] shrink-0" aria-hidden="true" />
                      </p>
                      <p className="text-xs text-slate-400">
                        {[
                          activeVideo.viewCount !== null
                            ? formatViewCount(activeVideo.viewCount)
                            : null,
                          formatExactDate(activeVideo.publishedAt),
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
                          ? 'bg-[#EC4899]/25 border-[#EC4899]/50 text-pink-200'
                          : 'bg-[#171D28] border-white/10 text-white hover:bg-[#222B3B]'
                      }`}
                    >
                      <Heart className={`w-4 h-4 ${saved ? 'fill-current' : ''}`} />
                      {saved ? 'Saved' : 'Favorite'}
                    </button>

                    <button
                      type="button"
                      onClick={() => void handleShare()}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#171D28] border border-white/10 text-xs sm:text-sm font-semibold text-white hover:bg-[#222B3B] transition cursor-pointer"
                    >
                      <Share2 className="w-4 h-4" />
                      Share
                    </button>

                    <a
                      href={activeVideo.youtubeUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#171D28] border border-white/10 text-xs sm:text-sm font-semibold text-slate-200 hover:bg-[#222B3B] transition"
                    >
                      <ExternalLink className="w-4 h-4" />
                      YouTube
                    </a>
                  </div>
                </div>
              </div>

              {/* Description & Source Attribution */}
              <div className="rounded-2xl bg-[#171D28]/80 border border-white/[0.06] p-4 space-y-2.5">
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
                        className="inline-flex items-center gap-1 text-xs font-bold text-[#A78BFA] hover:text-white cursor-pointer"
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
                    <Youtube className="w-4 h-4 text-rose-400" aria-hidden="true" />
                    Streamed via official YouTube IFrame Player · Metadata from YouTube Data API v3
                  </span>
                  <a
                    href={`https://www.youtube.com/channel/${activeVideo.channelId}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[#C4B5FD] hover:text-white font-semibold"
                  >
                    Visit creator channel ↗
                  </a>
                </div>
              </div>
            </div>

            {/* Related Videos Sidebar */}
            <aside className="lg:col-span-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display font-bold text-sm sm:text-base text-white">
                  Up Next & Related
                </h2>
                <button
                  type="button"
                  onClick={() =>
                    void updatePreferences({ autoplay_next: !preferences.autoplay_next })
                  }
                  aria-pressed={preferences.autoplay_next}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border transition cursor-pointer ${
                    preferences.autoplay_next
                      ? 'bg-[#8B5CF6]/20 border-[#8B5CF6]/45 text-[#C4B5FD]'
                      : 'bg-white/[0.05] border-white/10 text-slate-400'
                  }`}
                >
                  Autoplay {preferences.autoplay_next ? 'On' : 'Off'}
                </button>
              </div>

              {related.length === 0 ? (
                <p className="rounded-2xl bg-[#171D28]/60 p-4 text-xs text-slate-400">
                  No related stories loaded yet.
                </p>
              ) : (
                <ul className="space-y-2.5">
                  {related.slice(0, 8).map((item) => (
                    <li key={item.id}>
                      <button
                        type="button"
                        onClick={() => onSelectVideo(item)}
                        className="w-full flex gap-3 p-2 rounded-2xl bg-[#171D28]/70 hover:bg-[#1E2636] border border-white/[0.05] hover:border-[#8B5CF6]/35 transition text-left cursor-pointer group"
                      >
                        <div className="relative w-28 aspect-video rounded-xl overflow-hidden bg-[#111622] shrink-0">
                          <img
                            src={item.thumbnail}
                            alt=""
                            loading="lazy"
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                          />
                          {item.duration && (
                            <span className="absolute bottom-1 right-1 px-1 py-0.5 rounded bg-black/80 text-[10px] font-bold text-white tabular-nums">
                              {item.duration}
                            </span>
                          )}
                        </div>
                        <div className="min-w-0 flex-1 flex flex-col justify-center">
                          <p className="text-xs font-bold text-white line-clamp-2 group-hover:text-[#DDD6FE]">
                            {item.title}
                          </p>
                          <p className="mt-1 text-[11px] text-slate-400 truncate">
                            {item.channelTitle}
                          </p>
                          <p className="text-[10px] text-slate-500 mt-0.5">
                            {item.categoryName} · YouTube
                          </p>
                        </div>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </aside>
          </div>
        </div>
      )}
    </dialog>
  );
}
