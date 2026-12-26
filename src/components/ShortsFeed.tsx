import { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Heart,
  Play,
  Share2,
  Volume2,
  VolumeX,
  Youtube,
  Zap,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { formatCompactNumber, formatRelativeDate } from '../lib/format';
import type { VideoItem } from '../types';
import { YouTubePlayer } from './YouTubePlayer';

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
  const [activeIndex, setActiveIndex] = useState(0);
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [muted, setMuted] = useState(preferences.prefer_shorts_muted);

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

  const handleShare = async (video: VideoItem) => {
    try {
      if (navigator.share) {
        await navigator.share({
          title: video.title,
          url: video.youtubeUrl,
        });
      } else {
        await navigator.clipboard.writeText(video.youtubeUrl);
        pushToast('Short link copied!', 'success');
      }
    } catch {
      // cancelled
    }
  };

  if (loading && videos.length === 0) {
    return (
      <div className="flex items-center justify-center h-[calc(100dvh-9rem)] px-4">
        <div className="w-full max-w-[400px] aspect-[9/16] max-h-[82dvh] rounded-3xl skeleton-pulse border border-white/10" />
      </div>
    );
  }

  if (videos.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60dvh] px-6 text-center">
        <div className="w-14 h-14 rounded-2xl bg-[#8B5CF6]/20 border border-[#8B5CF6]/35 flex items-center justify-center text-[#C4B5FD] mb-4">
          <Zap className="w-7 h-7" />
        </div>
        <h1 className="font-display font-bold text-xl text-white">No AI Shorts discovered yet</h1>
        <p className="mt-2 text-sm text-slate-400 max-w-sm">
          Try refreshing to fetch the latest short-form AI stories directly from YouTube.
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
    <div className="relative flex items-center justify-center w-full">
      {/* Main Vertical Scroll-Snap Container */}
      <div
        ref={containerRef}
        className="shorts-feed-track h-[calc(100dvh-8.25rem)] lg:h-[calc(100dvh-5.5rem)] w-full max-w-[440px] mx-auto overflow-y-auto no-scrollbar rounded-none sm:rounded-3xl"
      >
        {videos.map((video, idx) => {
          const isCurrent = idx === activeIndex;
          const isPlaying = playingId === video.id && isCurrent;
          const saved = isFavorite(video.id);

          return (
            <article
              key={video.id}
              data-short-index={idx}
              className="shorts-slide relative w-full h-full bg-[#090B10] overflow-hidden sm:border sm:border-white/10 sm:rounded-3xl"
            >
              {isPlaying ? (
                <YouTubePlayer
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
                    className="absolute inset-0 bg-gradient-to-t from-[#090B10] via-[#090B10]/20 to-[#090B10]/40"
                  />
                  <button
                    type="button"
                    onClick={() => setPlayingId(video.id)}
                    aria-label={`Play short: ${video.title}`}
                    className="absolute inset-0 flex items-center justify-center cursor-pointer group"
                  >
                    <span className="w-16 h-16 rounded-full brand-gradient flex items-center justify-center text-white shadow-2xl brand-glow group-hover:scale-105 transition-transform">
                      <Play className="w-7 h-7 fill-current ml-1" />
                    </span>
                  </button>
                </>
              )}

              {/* Top pill badge */}
              <div className="pointer-events-none absolute top-4 left-4 flex items-center gap-2 z-10">
                <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full brand-gradient text-white text-[11px] font-extrabold uppercase tracking-wider shadow-lg">
                  <Zap className="w-3 h-3" aria-hidden="true" />
                  AI Short
                </span>
                <span className="px-2.5 py-1 rounded-full bg-black/55 backdrop-blur-md text-[11px] font-semibold text-white/90 border border-white/15">
                  {idx + 1} / {videos.length}
                </span>
              </div>

              {/* Right-side floating vertical actions */}
              <div className="absolute right-3 bottom-24 z-10 flex flex-col items-center gap-4">
                <button
                  type="button"
                  onClick={() => void toggleFavorite(video)}
                  aria-pressed={saved}
                  aria-label={saved ? 'Remove favorite' : 'Save favorite'}
                  className="flex flex-col items-center gap-1 cursor-pointer"
                >
                  <span
                    className={`w-12 h-12 rounded-full flex items-center justify-center backdrop-blur-md border transition ${
                      saved
                        ? 'bg-[#EC4899] border-[#EC4899] text-white'
                        : 'bg-black/55 border-white/20 text-white hover:bg-black/75'
                    }`}
                  >
                    <Heart className={`w-5 h-5 ${saved ? 'fill-current' : ''}`} />
                  </span>
                  <span className="text-[11px] font-bold text-white drop-shadow">
                    {video.likeCount !== null ? formatCompactNumber(video.likeCount) : 'Save'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => onOpenWatch(video)}
                  aria-label="Open full player and related videos"
                  className="flex flex-col items-center gap-1 cursor-pointer"
                >
                  <span className="w-12 h-12 rounded-full flex items-center justify-center bg-black/55 border border-white/20 text-white backdrop-blur-md hover:bg-black/75 transition">
                    <Youtube className="w-5 h-5 text-rose-400" />
                  </span>
                  <span className="text-[11px] font-bold text-white drop-shadow">Details</span>
                </button>

                <button
                  type="button"
                  onClick={() => void handleShare(video)}
                  aria-label="Share short"
                  className="flex flex-col items-center gap-1 cursor-pointer"
                >
                  <span className="w-12 h-12 rounded-full flex items-center justify-center bg-black/55 border border-white/20 text-white backdrop-blur-md hover:bg-black/75 transition">
                    <Share2 className="w-5 h-5" />
                  </span>
                  <span className="text-[11px] font-bold text-white drop-shadow">Share</span>
                </button>

                <button
                  type="button"
                  onClick={toggleMute}
                  aria-label={muted ? 'Unmute shorts' : 'Mute shorts'}
                  className="flex flex-col items-center gap-1 cursor-pointer"
                >
                  <span className="w-11 h-11 rounded-full flex items-center justify-center bg-black/55 border border-white/20 text-white backdrop-blur-md hover:bg-black/75 transition">
                    {muted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
                  </span>
                </button>

                <a
                  href={video.youtubeUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Open on YouTube"
                  className="w-11 h-11 rounded-full flex items-center justify-center bg-black/55 border border-white/20 text-white backdrop-blur-md hover:bg-black/75 transition"
                >
                  <ExternalLink className="w-4 h-4" />
                </a>
              </div>

              {/* Bottom creator & title overlay */}
              <div className="pointer-events-none absolute inset-x-0 bottom-0 p-4 pr-20 bg-gradient-to-t from-[#090B10] via-[#090B10]/75 to-transparent">
                <div className="flex items-center gap-2 mb-2">
                  <div className="w-8 h-8 rounded-full brand-gradient flex items-center justify-center text-white text-xs font-extrabold ring-2 ring-white/25">
                    {video.channelTitle.slice(0, 1).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-white truncate">{video.channelTitle}</p>
                    <p className="text-[10px] text-slate-300">
                      {video.viewCount !== null ? `${formatCompactNumber(video.viewCount)} views · ` : ''}
                      {formatRelativeDate(video.publishedAt)}
                    </p>
                  </div>
                </div>
                <h2 className="font-display font-bold text-sm text-white line-clamp-2 drop-shadow">
                  {video.title}
                </h2>
                <p className="mt-1 text-[11px] text-[#C4B5FD] font-medium">
                  Source: YouTube · Official Embedded Player
                </p>
              </div>
            </article>
          );
        })}
      </div>

      {/* Desktop Previous / Next Floating Controls */}
      <div className="hidden md:flex flex-col gap-3 ml-6">
        <button
          type="button"
          onClick={() => jumpTo(activeIndex - 1)}
          disabled={activeIndex === 0}
          aria-label="Previous AI Short"
          className="w-12 h-12 rounded-full bg-[#171D28] border border-white/10 text-white flex items-center justify-center hover:bg-[#8B5CF6] disabled:opacity-35 transition cursor-pointer"
        >
          <ChevronUp className="w-6 h-6" />
        </button>
        <button
          type="button"
          onClick={() => jumpTo(activeIndex + 1)}
          disabled={activeIndex >= videos.length - 1}
          aria-label="Next AI Short"
          className="w-12 h-12 rounded-full bg-[#171D28] border border-white/10 text-white flex items-center justify-center hover:bg-[#8B5CF6] disabled:opacity-35 transition cursor-pointer"
        >
          <ChevronDown className="w-6 h-6" />
        </button>
      </div>
    </div>
  );
}
