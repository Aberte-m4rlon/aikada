import { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Heart,
  Maximize2,
  Play,
  Share2,
  Tv,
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
}

export function ShortsFeed({ videos, loading, onRefresh, onOpenWatch }: ShortsFeedProps) {
  const { isFavorite, toggleFavorite, preferences, updatePreferences, pushToast, recordProgress } =
    useApp();

  const containerRef = useRef<HTMLDivElement>(null);
  const feedShellRef = useRef<HTMLDivElement>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [muted, setMuted] = useState(preferences.prefer_shorts_muted);
  const [heartBurstId, setHeartBurstId] = useState<string | null>(null);
  const lastTapRef = useRef(0);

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
        if (bestRatio >= 0.55) {
          setActiveIndex(bestIdx);
        }
      },
      { root: container, threshold: [0.35, 0.55, 0.8] }
    );

    for (const el of slides) observer.observe(el);
    return () => observer.disconnect();
  }, [videos, activeIndex]);

  const jumpTo = (index: number) => {
    const container = containerRef.current;
    if (!container || videos.length === 0) return;
    const clamped = Math.max(0, Math.min(videos.length - 1, index));
    setActiveIndex(clamped);
    setPlayingId(null);
    const target = container.querySelector<HTMLElement>(`[data-short-index="${clamped}"]`);
    target?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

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

  const handleSurfaceTap = (video: VideoItem) => {
    const now = Date.now();
    if (now - lastTapRef.current < 280) {
      // Double-tap to Like with heart burst
      if (!isFavorite(video.id)) void toggleFavorite(video);
      setHeartBurstId(video.id);
      window.setTimeout(() => setHeartBurstId(null), 750);
    } else {
      setPlayingId((prev) => (prev === video.id ? null : video.id));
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
        pushToast('Reel link copied!', 'success');
      }
    } catch {
      // cancelled
    }
  };

  if (loading && videos.length === 0) {
    return (
      <div className="flex items-center justify-center h-[calc(100dvh-8.5rem)] px-4">
        <div className="w-full max-w-[420px] aspect-[9/16] max-h-[82dvh] rounded-3xl skeleton-pulse border border-white/10" />
      </div>
    );
  }

  if (videos.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60dvh] px-6 text-center">
        <div className="w-14 h-14 rounded-2xl bg-[#8B5CF6]/20 border border-[#8B5CF6]/35 flex items-center justify-center text-[#C4B5FD] mb-4">
          <Zap className="w-7 h-7" />
        </div>
        <h1 className="font-display font-bold text-xl text-white">No Verified AI Reels Found</h1>
        <p className="mt-2 text-sm text-slate-400 max-w-sm">
          We strictly filter out unrelated clips and stock videos. Try refreshing to check for new AI drama reels.
        </p>
        <button
          type="button"
          onClick={onRefresh}
          className="mt-5 px-6 py-2.5 rounded-full brand-gradient text-white text-sm font-bold cursor-pointer"
        >
          Refresh Reels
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
          const isPlaying = playingId === video.id && isCurrent;
          const saved = isFavorite(video.id);
          const providerName = video.providerName || video.source || 'YouTube';
          const sourceUrl = video.canonicalUrl || video.youtubeUrl;

          return (
            <article
              key={video.id}
              data-short-index={idx}
              className="shorts-slide relative w-full h-full bg-[#05060A] overflow-hidden sm:border sm:border-white/10 sm:rounded-3xl"
            >
              {isPlaying ? (
                <VideoPlayer
                  video={video}
                  vertical
                  autoplay
                  muted={muted}
                  onProgress={(sec, dur) => recordProgress(video, sec, dur)}
                  onNext={() => jumpTo(idx + 1)}
                />
              ) : (
                <>
                  <img
                    src={video.thumbnailHigh || video.thumbnail}
                    alt={video.title}
                    loading={idx < 2 ? 'eager' : 'lazy'}
                    className="w-full h-full object-cover object-center"
                  />
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 bg-gradient-to-t from-[#05060A] via-[#05060A]/15 to-[#05060A]/45"
                  />
                  <button
                    type="button"
                    onClick={() => handleSurfaceTap(video)}
                    aria-label={`Play reel: ${video.title}. Double tap to like.`}
                    className="absolute inset-0 flex items-center justify-center cursor-pointer group"
                  >
                    <span className="w-16 h-16 rounded-full brand-gradient flex items-center justify-center text-white shadow-2xl brand-glow group-hover:scale-105 transition-transform">
                      <Play className="w-7 h-7 fill-current ml-1" />
                    </span>
                  </button>
                </>
              )}

              {/* Double-tap heart burst animation */}
              {heartBurstId === video.id && (
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center z-20">
                  <Heart className="w-24 h-24 text-[#EC4899] fill-current drop-shadow-2xl heart-burst" />
                </div>
              )}

              {/* Top pill badges */}
              <div className="pointer-events-none absolute top-4 left-4 right-4 flex items-center justify-between gap-2 z-10">
                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full brand-gradient text-white text-[11px] font-extrabold uppercase tracking-wider shadow-lg">
                    <Zap className="w-3 h-3" aria-hidden="true" />
                    {video.aiLabel || 'AI Reel'}
                  </span>
                  <span className="px-2.5 py-1 rounded-full bg-black/60 backdrop-blur-md text-[11px] font-semibold text-white/90 border border-white/15">
                    {idx + 1} / {videos.length}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={toggleFullscreen}
                  aria-label="Toggle fullscreen Reels"
                  className="pointer-events-auto w-9 h-9 rounded-full bg-black/55 backdrop-blur-md border border-white/20 text-white flex items-center justify-center hover:bg-black/80 cursor-pointer"
                >
                  <Maximize2 className="w-4 h-4" />
                </button>
              </div>

              {/* Right-side swipe-friendly vertical actions */}
              <div className="absolute right-3 bottom-24 z-10 flex flex-col items-center gap-3.5">
                <button
                  type="button"
                  onClick={() => void toggleFavorite(video)}
                  aria-pressed={saved}
                  aria-label={saved ? 'Remove favorite' : 'Like and save'}
                  className="flex flex-col items-center gap-1 cursor-pointer"
                >
                  <span
                    className={`w-12 h-12 rounded-full flex items-center justify-center backdrop-blur-md border transition ${
                      saved
                        ? 'bg-[#EC4899] border-[#EC4899] text-white'
                        : 'bg-black/55 border-white/20 text-white hover:bg-black/80'
                    }`}
                  >
                    <Heart className={`w-5 h-5 ${saved ? 'fill-current' : ''}`} />
                  </span>
                  <span className="text-[11px] font-bold text-white drop-shadow">
                    {video.likeCount !== null ? formatCompactNumber(video.likeCount) : saved ? 'Saved' : 'Like'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => onOpenWatch(video)}
                  aria-label="Open in full movie player"
                  className="flex flex-col items-center gap-1 cursor-pointer"
                >
                  <span className="w-12 h-12 rounded-full flex items-center justify-center bg-black/55 border border-white/20 text-white backdrop-blur-md hover:bg-black/80 transition">
                    <Tv className="w-5 h-5 text-[#C4B5FD]" />
                  </span>
                  <span className="text-[11px] font-bold text-white drop-shadow">Player</span>
                </button>

                <button
                  type="button"
                  onClick={() => void handleShare(video)}
                  aria-label="Share reel"
                  className="flex flex-col items-center gap-1 cursor-pointer"
                >
                  <span className="w-12 h-12 rounded-full flex items-center justify-center bg-black/55 border border-white/20 text-white backdrop-blur-md hover:bg-black/80 transition">
                    <Share2 className="w-5 h-5" />
                  </span>
                  <span className="text-[11px] font-bold text-white drop-shadow">Share</span>
                </button>

                <button
                  type="button"
                  onClick={toggleMute}
                  aria-label={muted ? 'Unmute reels' : 'Mute reels'}
                  className="w-11 h-11 rounded-full flex items-center justify-center bg-black/55 border border-white/20 text-white backdrop-blur-md hover:bg-black/80 transition cursor-pointer"
                >
                  {muted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
                </button>

                <a
                  href={sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`Open on ${providerName}`}
                  className="w-11 h-11 rounded-full flex items-center justify-center bg-black/55 border border-white/20 text-white backdrop-blur-md hover:bg-black/80 transition"
                >
                  <ExternalLink className="w-4 h-4" />
                </a>
              </div>

              {/* Bottom creator & attribution overlay */}
              <div className="pointer-events-none absolute inset-x-0 bottom-0 p-4 pr-20 bg-gradient-to-t from-[#05060A] via-[#05060A]/80 to-transparent">
                <div className="flex items-center gap-2 mb-2">
                  <div className="w-8 h-8 rounded-full brand-gradient flex items-center justify-center text-white text-xs font-extrabold ring-2 ring-white/25">
                    {video.channelTitle.slice(0, 1).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-white truncate">{video.channelTitle}</p>
                    <p className="text-[10px] text-slate-300">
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
                <p className="mt-1 text-[11px] text-[#D8B4FE] font-medium">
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
          aria-label="Previous AI Reel"
          className="w-12 h-12 rounded-full bg-[#111520] border border-white/10 text-white flex items-center justify-center hover:bg-[#8B5CF6] disabled:opacity-35 transition cursor-pointer"
        >
          <ChevronUp className="w-6 h-6" />
        </button>
        <button
          type="button"
          onClick={() => jumpTo(activeIndex + 1)}
          disabled={activeIndex >= videos.length - 1}
          aria-label="Next AI Reel"
          className="w-12 h-12 rounded-full bg-[#111520] border border-white/10 text-white flex items-center justify-center hover:bg-[#8B5CF6] disabled:opacity-35 transition cursor-pointer"
        >
          <ChevronDown className="w-6 h-6" />
        </button>
      </div>
    </div>
  );
}
