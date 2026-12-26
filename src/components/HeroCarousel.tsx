import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Heart,
  Play,
  Sparkles,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { formatRelativeDate, formatViewCount } from '../lib/format';
import type { VideoItem } from '../types';

interface HeroCarouselProps {
  videos: VideoItem[];
  onPlay: (video: VideoItem) => void;
  loading?: boolean;
}

export function HeroCarousel({ videos, onPlay, loading = false }: HeroCarouselProps) {
  const { isFavorite, toggleFavorite } = useApp();
  const trackRef = useRef<HTMLDivElement>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [statusText, setStatusText] = useState('');
  const pendingIndexRef = useRef<number | null>(null);
  const userInteractedRef = useRef(false);

  const slides = videos.slice(0, 6);

  const scrollToSlide = useCallback(
    (index: number, announce = true) => {
      const track = trackRef.current;
      if (!track || slides.length === 0) return;
      const wrapped = ((index % slides.length) + slides.length) % slides.length;
      pendingIndexRef.current = wrapped;
      userInteractedRef.current = true;
      setActiveIndex(wrapped);
      track.scrollTo({ left: wrapped * track.clientWidth, behavior: 'smooth' });
      if (announce) {
        setStatusText(`Slide ${wrapped + 1} of ${slides.length}: ${slides[wrapped].title}`);
      }
    },
    [slides]
  );

  // Sync active indicator on native scroll
  useEffect(() => {
    const track = trackRef.current;
    if (!track || slides.length === 0) return;

    let rafId = 0;
    let settleTimer = 0;

    const handleSettled = () => {
      pendingIndexRef.current = null;
      const idx = Math.round(track.scrollLeft / Math.max(1, track.clientWidth));
      const clamped = Math.max(0, Math.min(slides.length - 1, idx));
      setActiveIndex(clamped);
      if (userInteractedRef.current && slides[clamped]) {
        setStatusText(`Slide ${clamped + 1} of ${slides.length}: ${slides[clamped].title}`);
      }
    };

    const onScroll = () => {
      if (pendingIndexRef.current !== null) return;
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        const idx = Math.round(track.scrollLeft / Math.max(1, track.clientWidth));
        const clamped = Math.max(0, Math.min(slides.length - 1, idx));
        setActiveIndex(clamped);
      });
      if (!('onscrollend' in window)) {
        globalThis.clearTimeout(settleTimer);
        settleTimer = globalThis.setTimeout(handleSettled, 150) as unknown as number;
      }
    };

    track.addEventListener('scroll', onScroll, { passive: true });
    track.addEventListener('scrollend', handleSettled);
    return () => {
      cancelAnimationFrame(rafId);
      window.clearTimeout(settleTimer);
      track.removeEventListener('scroll', onScroll);
      track.removeEventListener('scrollend', handleSettled);
    };
  }, [slides]);

  // Subtle auto-advance every 9 seconds if user prefers motion
  useEffect(() => {
    if (slides.length <= 1) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const interval = window.setInterval(() => {
      setActiveIndex((prev) => {
        const next = (prev + 1) % slides.length;
        const track = trackRef.current;
        if (track && document.visibilityState === 'visible') {
          track.scrollTo({ left: next * track.clientWidth, behavior: 'smooth' });
        }
        return next;
      });
    }, 9000);
    return () => window.clearInterval(interval);
  }, [slides.length]);

  if (loading && slides.length === 0) {
    return (
      <div
        aria-busy="true"
        className="w-full h-[250px] sm:h-[320px] lg:h-[380px] rounded-3xl skeleton-pulse border border-white/[0.06]"
      />
    );
  }

  if (slides.length === 0) {
    return null;
  }

  return (
    <section
      aria-roledescription="carousel"
      aria-label="Featured AI Stories"
      className="relative rounded-3xl overflow-hidden border border-white/[0.08] bg-[#111622] shadow-2xl"
    >
      {/* Controls positioned above track */}
      {slides.length > 1 && (
        <div className="hidden sm:flex pointer-events-none absolute inset-y-0 inset-x-3 z-10 items-center justify-between">
          <button
            type="button"
            onClick={() => scrollToSlide(activeIndex - 1)}
            aria-label="Previous featured story"
            className="pointer-events-auto inline-flex items-center justify-center w-10 h-10 rounded-full bg-black/55 hover:bg-black/80 backdrop-blur-md border border-white/15 text-white transition cursor-pointer"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={() => scrollToSlide(activeIndex + 1)}
            aria-label="Next featured story"
            className="pointer-events-auto inline-flex items-center justify-center w-10 h-10 rounded-full bg-black/55 hover:bg-black/80 backdrop-blur-md border border-white/15 text-white transition cursor-pointer"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>
      )}

      {/* Scroll-snap track */}
      <div
        ref={trackRef}
        role="group"
        aria-label="Featured slides"
        className="hero-carousel-track no-scrollbar"
      >
        {slides.map((video, index) => {
          const saved = isFavorite(video.id);
          return (
            <div
              key={video.id}
              role="group"
              aria-roledescription="slide"
              aria-label={`${index + 1} of ${slides.length}`}
              className="relative w-full h-[270px] sm:h-[340px] lg:h-[400px] overflow-hidden"
            >
              <img
                src={video.thumbnailHigh || video.thumbnail}
                alt={video.title}
                fetchPriority={index === 0 ? 'high' : 'low'}
                loading={index === 0 ? 'eager' : 'lazy'}
                className="w-full h-full object-cover object-center scale-[1.01]"
              />
              {/* Cinematic layered dark gradient scrims */}
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-[#090B10] via-[#090B10]/55 to-transparent"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-r from-[#090B10]/95 via-[#090B10]/55 to-transparent"
              />
              <div
                aria-hidden="true"
                className="absolute -bottom-16 -left-16 w-72 h-72 rounded-full bg-[#8B5CF6]/25 blur-3xl"
              />

              {/* Overlay Content */}
              <div className="absolute inset-0 flex flex-col justify-end p-5 pb-12 sm:px-16 sm:pb-9 lg:px-20 lg:pb-10 max-w-4xl">
                <div className="flex flex-wrap items-center gap-2 mb-3">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full brand-gradient text-white text-[11px] font-bold uppercase tracking-wider shadow">
                    <Sparkles className="w-3 h-3" aria-hidden="true" />
                    {video.badgeText || video.aiLabel || video.categoryName}
                  </span>
                  <span className="px-2.5 py-1 rounded-full bg-black/60 backdrop-blur-md border border-white/15 text-[11px] font-semibold text-slate-200">
                    {video.providerName || video.source}
                    {video.duration ? ` · ${video.duration}` : ''}
                  </span>
                  {video.episodeNumber && (
                    <span className="px-2.5 py-1 rounded-full bg-[#EC4899]/85 text-[11px] font-bold text-white">
                      Episode {video.episodeNumber}
                    </span>
                  )}
                </div>

                <h2 className="font-display font-extrabold text-xl sm:text-3xl lg:text-[2.2rem] text-white leading-[1.22] sm:leading-[1.15] pb-0.5 line-clamp-2 drop-shadow">
                  {video.title}
                </h2>

                <p className="mt-2 text-xs sm:text-sm text-slate-300 flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span className="font-semibold text-white">{video.channelTitle}</span>
                  {video.viewCount !== null && (
                    <>
                      <span aria-hidden="true">•</span>
                      <span>{formatViewCount(video.viewCount)}</span>
                    </>
                  )}
                  {video.publishedAt && (
                    <>
                      <span aria-hidden="true">•</span>
                      <span>{formatRelativeDate(video.publishedAt)}</span>
                    </>
                  )}
                </p>

                <div className="mt-4 sm:mt-5 flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => onPlay(video)}
                    className="inline-flex items-center gap-2 px-5 sm:px-6 py-2.5 rounded-full brand-gradient text-white text-xs sm:text-sm font-bold brand-glow hover:brightness-110 active:scale-[0.98] transition cursor-pointer"
                  >
                    <Play className="w-4 h-4 fill-current" aria-hidden="true" />
                    Watch Now
                  </button>

                  <button
                    type="button"
                    onClick={() => void toggleFavorite(video)}
                    aria-pressed={saved}
                    className={`inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full text-xs sm:text-sm font-semibold border backdrop-blur-md transition cursor-pointer ${
                      saved
                        ? 'bg-[#EC4899]/25 border-[#EC4899]/50 text-pink-200'
                        : 'bg-white/10 border-white/15 text-white hover:bg-white/20'
                    }`}
                  >
                    <Heart className={`w-4 h-4 ${saved ? 'fill-current' : ''}`} aria-hidden="true" />
                    {saved ? 'Saved' : 'Save'}
                  </button>

                  <a
                    href={video.youtubeUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-full bg-black/45 border border-white/15 text-xs font-semibold text-slate-200 hover:bg-black/75 hover:text-white transition"
                    aria-label={`Open ${video.title} on YouTube`}
                  >
                    <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                    YouTube
                  </a>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Pagination markers (size/width change + color, not color alone) */}
      {slides.length > 1 && (
        <nav
          aria-label="Choose featured slide"
          className="absolute bottom-3 left-5 sm:left-auto sm:right-6 sm:bottom-5 z-10 flex items-center gap-1.5"
        >
          {slides.map((video, idx) => {
            const isCurrent = idx === activeIndex;
            return (
              <button
                key={video.id}
                type="button"
                aria-current={isCurrent ? 'true' : undefined}
                aria-label={`Go to slide ${idx + 1}: ${video.title}`}
                onClick={() => scrollToSlide(idx)}
                className="p-2 -m-1.5 cursor-pointer flex items-center justify-center"
              >
                <span
                  className={`block h-2 rounded-full transition-all ${
                    isCurrent
                      ? 'w-7 brand-gradient ring-1 ring-white/50'
                      : 'w-2 bg-white/40 hover:bg-white/75'
                  }`}
                />
              </button>
            );
          })}
        </nav>
      )}

      <p className="visually-hidden" role="status" aria-live="polite">
        {statusText}
      </p>
    </section>
  );
}
