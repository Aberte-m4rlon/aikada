import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Bookmark,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  ExternalLink,
  Heart,
  Info,
  Maximize2,
  Share2,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { formatCompactNumber, formatRelativeDate } from '../lib/format';
import type { VideoItem } from '../types';
import { VideoPlayer } from './VideoPlayer';

interface ShortsFeedProps {
  videos: VideoItem[];
  loading: boolean;
  onRefresh: () => void;
  onOpenWatch: (video: VideoItem) => void;
  onOpenDetails: (video: VideoItem) => void;
}

export function ShortsFeed({
  videos,
  loading,
  onRefresh,
  onOpenWatch,
  onOpenDetails,
}: ShortsFeedProps) {
  const { isFavorite, toggleFavorite, preferences, updatePreferences, pushToast, recordProgress } =
    useApp();

  const containerRef = useRef<HTMLDivElement>(null);
  const feedShellRef = useRef<HTMLDivElement>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [muted, setMuted] = useState(preferences.prefer_shorts_muted);
  const [heartBurstId, setHeartBurstId] = useState<string | null>(null);
  const lastTapRef = useRef(0);

  const jumpTo = useCallback(
    (index: number) => {
      const container = containerRef.current;
      if (!container || videos.length === 0) return;
      const clamped = Math.max(0, Math.min(videos.length - 1, index));
      setActiveIndex(clamped);
      const target = container.querySelector<HTMLElement>(`[data-short-index="${clamped}"]`);
      target?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    },
    [videos.length]
  );

  // Track actively snapped vertical Short for automatic playback
  useEffect(() => {
    const container = containerRef.current;
    if (!container || videos.length === 0) return;

    const slides = Array.from(container.querySelectorAll<HTMLElement>('[data-short-index]'));
    const observer = new IntersectionObserver(
      (entries) => {
        let bestIdx = activeIndex;
        let bestRatio = 0;
        for (const entry of entries) {
          if (entry.intersectionRatio > bestRatio) {
            bestRatio = entry.intersectionRatio;
            const raw = entry.target.getAttribute('data-short-index');
            if (raw !== null) bestIdx = parseInt(raw, 10);
          }
        }
        if (bestRatio >= 0.6 && bestIdx !== activeIndex) {
          setActiveIndex(bestIdx);
        }
      },
      { root: container, threshold: [0.4, 0.6, 0.85] }
    );

    for (const el of slides) observer.observe(el);
    return () => observer.disconnect();
  }, [videos, activeIndex]);

  // Keyboard ArrowUp/ArrowDown navigation
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        jumpTo(activeIndex + 1);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        jumpTo(activeIndex - 1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeIndex, jumpTo]);

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    void updatePreferences({ prefer_shorts_muted: next });
  };

  const toggleFullscreen = () => {
    const el = feedShellRef.current;
    if (!el) return;
    if (document.fullscreenElement) {
      void document.exitFullscreen().catch(() => {});
    } else {
      void el.requestFullscreen?.().catch(() => {});
    }
  };

  const handleDoubleTap = (video: VideoItem) => {
    const now = Date.now();
    if (now - lastTapRef.current < 280) {
      if (!isFavorite(video.id)) void toggleFavorite(video);
      setHeartBurstId(video.id);
      window.setTimeout(() => setHeartBurstId(null), 750);
    }
    lastTapRef.current = now;
  };

  const handleShare = async (video: VideoItem) => {
    const url = video.canonicalUrl || video.youtubeUrl;
    try {
      if (navigator.share) {
        await navigator.share({ title: video.title, url });
      } else {
        await navigator.clipboard.writeText(url);
        pushToast('Short drama link copied!', 'success');
      }
    } catch {
      // dismissed
    }
  };

  if (loading && videos.length === 0) {
    return (
      <div className="flex items-center justify-center h-[calc(100dvh-8.5rem)] px-4">
        <div className="w-full max-w-[430px] aspect-[9/16] max-h-[82dvh] rounded-3xl skeleton-pulse border border-white/10" />
      </div>
    );
  }

  if (videos.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60dvh] px-6 text-center">
        <div className="w-14 h-14 rounded-2xl bg-[#E50914]/20 border border-[#E50914]/35 flex items-center justify-center text-[#FB7185] mb-4">
          <Zap className="w-7 h-7" />
        </div>
        <h1 className="font-display font-bold text-xl text-white">No Verified Shorts Found</h1>
        <p className="mt-2 text-sm text-zinc-400 max-w-sm">
          We strictly exclude unrelated clips and stock videos. Refresh to check for new AI drama shorts.
        </p>
        <button
          type="button"
          onClick={onRefresh}
          className="mt-5 px-6 py-2.5 rounded-full brand-gradient text-white text-sm font-bold cursor-pointer"
        >
          Refresh Shorts
        </button>
      </div>
    );
  }

  return (
    <div ref={feedShellRef} className="relative flex items-center justify-center w-full">
      <div
        ref={containerRef}
        className="shorts-feed-track h-[calc(100dvh-8rem)] lg:h-[calc(100dvh-5.25rem)] w-full max-w-[440px] mx-auto overflow-y-auto no-scrollbar rounded-none sm:rounded-3xl"
      >
        {videos.map((video, idx) => {
          const isCurrent = idx === activeIndex;
          const saved = isFavorite(video.id);
          const providerName = video.providerName || video.source || 'YouTube';
          const sourceUrl = video.canonicalUrl || video.youtubeUrl;

          return (
            <article
              key={video.id}
              data-short-index={idx}
              onClick={() => handleDoubleTap(video)}
              className="shorts-slide relative w-full h-full bg-[#09090C] overflow-hidden sm:border sm:border-white/10 sm:rounded-3xl"
            >
              {/* Automatic playback for the actively snapped vertical 9:16 Short */}
              {isCurrent ? (
                <VideoPlayer
                  key={video.id}
                  video={video}
                  vertical
                  autoplay
                  muted={muted}
                  onProgress={(sec, dur) => recordProgress(video, sec, dur)}
                  onEnded={() => {
                    if (preferences.autoplay_next && idx < videos.length - 1) {
                      jumpTo(idx + 1);
                    }
                  }}
                  onNext={idx < videos.length - 1 ? () => jumpTo(idx + 1) : undefined}
                />
              ) : (
                <>
                  <img
                    src={video.thumbnailHigh || video.thumbnail}
                    alt={video.title}
                    loading={Math.abs(idx - activeIndex) <= 2 ? 'eager' : 'lazy'}
                    className="w-full h-full object-cover object-center"
                  />
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 bg-gradient-to-t from-[#09090C] via-[#09090C]/20 to-[#09090C]/45"
                  />
                </>
              )}

              {/* Double-tap heart burst */}
              {heartBurstId === video.id && (
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center z-30">
                  <Heart className="w-24 h-24 text-[#E50914] fill-current drop-shadow-2xl heart-burst" />
                </div>
              )}

              {/* Top Overlay: Episode counter + Fullscreen */}
              <div className="pointer-events-none absolute top-4 left-4 right-4 flex items-center justify-between gap-2 z-20">
                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full brand-gradient text-white text-[11px] font-extrabold uppercase tracking-wider shadow-lg">
                    <Zap className="w-3 h-3 fill-current" aria-hidden="true" />
                    {video.episodeNumber ? `Ep ${video.episodeNumber}` : video.aiLabel || 'Short'}
                  </span>
                  <span className="px-2.5 py-1 rounded-full bg-black/60 backdrop-blur-md text-[11px] font-semibold text-white/90 border border-white/15">
                    {idx + 1} / {videos.length}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleFullscreen();
                  }}
                  aria-label="Toggle fullscreen Shorts"
                  className="pointer-events-auto w-9 h-9 rounded-full bg-black/60 backdrop-blur-md border border-white/20 text-white flex items-center justify-center hover:bg-[#E50914] cursor-pointer"
                >
                  <Maximize2 className="w-4 h-4" />
                </button>
              </div>

              {/* Right Floating Action Rail: Like, Save, Details, Share, Volume, Source */}
              <div className="absolute right-3 bottom-28 z-20 flex flex-col items-center gap-3">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    void toggleFavorite(video);
                  }}
                  aria-pressed={saved}
                  aria-label={saved ? 'Unlike drama' : 'Like drama'}
                  className="flex flex-col items-center gap-1 cursor-pointer"
                >
                  <span
                    className={`w-11 h-11 rounded-full flex items-center justify-center backdrop-blur-md border transition ${
                      saved
                        ? 'bg-[#E50914] border-[#E50914] text-white'
                        : 'bg-black/60 border-white/20 text-white hover:bg-black/85'
                    }`}
                  >
                    <Heart className={`w-5 h-5 ${saved ? 'fill-current' : ''}`} />
                  </span>
                  <span className="text-[10px] font-bold text-white drop-shadow">
                    {video.likeCount !== null ? formatCompactNumber(video.likeCount) : 'Like'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    void toggleFavorite(video);
                  }}
                  aria-label={saved ? 'Saved' : 'Favorite'}
                  className="flex flex-col items-center gap-1 cursor-pointer"
                >
                  <span
                    className={`w-11 h-11 rounded-full flex items-center justify-center backdrop-blur-md border transition ${
                      saved
                        ? 'bg-[#F97316] border-[#F97316] text-white'
                        : 'bg-black/60 border-white/20 text-white hover:bg-black/85'
                    }`}
                  >
                    <Bookmark className={`w-5 h-5 ${saved ? 'fill-current' : ''}`} />
                  </span>
                  <span className="text-[10px] font-bold text-white drop-shadow">
                    {saved ? 'Saved' : 'Save'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onOpenDetails(video);
                  }}
                  aria-label="Open drama details and episode list"
                  className="flex flex-col items-center gap-1 cursor-pointer"
                >
                  <span className="w-11 h-11 rounded-full flex items-center justify-center bg-black/60 border border-white/20 text-white backdrop-blur-md hover:bg-black/85 transition">
                    <Info className="w-5 h-5 text-[#FDA4AF]" />
                  </span>
                  <span className="text-[10px] font-bold text-white drop-shadow">Details</span>
                </button>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    void handleShare(video);
                  }}
                  aria-label="Share short drama"
                  className="flex flex-col items-center gap-1 cursor-pointer"
                >
                  <span className="w-11 h-11 rounded-full flex items-center justify-center bg-black/60 border border-white/20 text-white backdrop-blur-md hover:bg-black/85 transition">
                    <Share2 className="w-5 h-5" />
                  </span>
                  <span className="text-[10px] font-bold text-white drop-shadow">Share</span>
                </button>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleMute();
                  }}
                  aria-label={muted ? 'Unmute' : 'Mute'}
                  className="w-10 h-10 rounded-full flex items-center justify-center bg-black/60 border border-white/20 text-white backdrop-blur-md hover:bg-black/85 transition cursor-pointer"
                >
                  {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                </button>

                <a
                  href={sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={(e) => e.stopPropagation()}
                  aria-label={`Open on ${providerName}`}
                  className="w-10 h-10 rounded-full flex items-center justify-center bg-black/60 border border-white/20 text-white backdrop-blur-md hover:bg-black/85 transition"
                >
                  <ExternalLink className="w-4 h-4" />
                </a>
              </div>

              {/* Bottom Drama Info + Next Episode Button */}
              <div className="pointer-events-none absolute inset-x-0 bottom-0 p-4 pr-20 pb-5 bg-gradient-to-t from-[#09090C] via-[#09090C]/85 to-transparent z-10">
                <div className="flex items-center gap-2 mb-1.5">
                  <div className="w-7 h-7 rounded-full brand-gradient flex items-center justify-center text-white text-xs font-extrabold ring-2 ring-white/25">
                    {video.channelTitle.slice(0, 1).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-white truncate">{video.channelTitle}</p>
                    <p className="text-[10px] text-zinc-300">
                      {[
                        video.viewCount !== null ? `${formatCompactNumber(video.viewCount)} views` : null,
                        video.publishedAt ? formatRelativeDate(video.publishedAt) : null,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </p>
                  </div>
                </div>

                <h2 className="font-display font-bold text-sm text-white line-clamp-2 drop-shadow">
                  {video.title}
                </h2>

                <div className="pointer-events-auto mt-2.5 flex flex-wrap items-center gap-2">
                  {idx < videos.length - 1 && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        jumpTo(idx + 1);
                      }}
                      className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full brand-gradient text-[11px] font-extrabold text-white shadow hover:brightness-110 cursor-pointer"
                    >
                      Next Episode <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onOpenWatch(video);
                    }}
                    className="px-3 py-1.5 rounded-full bg-white/15 hover:bg-white/25 text-[11px] font-bold text-white backdrop-blur-md cursor-pointer"
                  >
                    Full Player
                  </button>
                </div>

                <p className="mt-1.5 text-[10px] text-zinc-400">
                  {video.attribution?.text || `Source: ${providerName}`}
                </p>
              </div>
            </article>
          );
        })}
      </div>

      {/* Desktop prev/next controls */}
      <div className="hidden md:flex flex-col gap-3 ml-6">
        <button
          type="button"
          onClick={() => jumpTo(activeIndex - 1)}
          disabled={activeIndex === 0}
          aria-label="Previous Short"
          className="w-12 h-12 rounded-full bg-[#181A22] border border-white/10 text-white flex items-center justify-center hover:bg-[#E50914] disabled:opacity-35 transition cursor-pointer"
        >
          <ChevronUp className="w-6 h-6" />
        </button>
        <button
          type="button"
          onClick={() => jumpTo(activeIndex + 1)}
          disabled={activeIndex >= videos.length - 1}
          aria-label="Next Short"
          className="w-12 h-12 rounded-full bg-[#181A22] border border-white/10 text-white flex items-center justify-center hover:bg-[#E50914] disabled:opacity-35 transition cursor-pointer"
        >
          <ChevronDown className="w-6 h-6" />
        </button>
      </div>
    </div>
  );
}
