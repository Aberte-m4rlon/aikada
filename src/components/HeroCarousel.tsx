import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Bookmark,
  ChevronLeft,
  ChevronRight,
  Flame,
  Info,
  Play,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { formatRelativeDate, formatViewCount } from '../lib/format';
import type { VideoItem } from '../types';

interface HeroCarouselProps {
  videos: VideoItem[];
  onPlay: (video: VideoItem) => void;
  onOpenDetails: (video: VideoItem) => void;
  loading?: boolean;
}

export function HeroCarousel({
  videos,
  onPlay,
  onOpenDetails,
  loading = false,
}: HeroCarouselProps) {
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
      globalThis.clearTimeout(settleTimer);
      track.removeEventListener('scroll', onScroll);
      track.removeEventListener('scrollend', handleSettled);
    };
  }, [slides]);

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
        className="w-full h-[320px] sm:h-[380px] lg:h-[440px] rounded-3xl skeleton-pulse border border-white/[0.06]"
      />
    );
  }

  if (slides.length === 0) return null;

  return (
    <section
      aria-roledescription="carousel"
      aria-label="Featured AI Dramas"
      className="relative rounded-3xl overflow-hidden border border-white/[0.08] bg-[#111218] shadow-2xl"
    >
      {slides.length > 1 && (
        <div className="hidden sm:flex pointer-events-none absolute inset-y-0 inset-x-3 z-20 items-center justify-between">
          <button
            type="button"
            onClick={() => scrollToSlide(activeIndex - 1)}
            aria-label="Previous featured drama"
            className="pointer-events-auto inline-flex items-center justify-center w-10 h-10 rounded-full bg-black/60 hover:bg-[#E50914] backdrop-blur-md border border-white/15 text-white transition cursor-pointer"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={() => scrollToSlide(activeIndex + 1)}
            aria-label="Next featured drama"
            className="pointer-events-auto inline-flex items-center justify-center w-10 h-10 rounded-full bg-black/60 hover:bg-[#E50914] backdrop-blur-md border border-white/15 text-white transition cursor-pointer"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>
      )}

      <div
        ref={trackRef}
        role="group"
        aria-label="Featured drama slides"
        className="hero-carousel-track no-scrollbar"
      >
        {slides.map((video, index) => {
          const saved = isFavorite(video.id);
          const epText = video.episodeNumber
            ? `Episode ${video.episodeNumber}`
            : video.episodeCount && video.episodeCount > 1
              ? `${video.episodeCount} Episodes`
              : video.duration || 'Full Drama';
          return (
            <div
              key={video.id}
              role="group"
              aria-roledescription="slide"
              aria-label={`${index + 1} of ${slides.length}`}
              className="relative w-full h-[330px] sm:h-[390px] lg:h-[450px] overflow-hidden"
            >
              <img
                src={video.thumbnailHigh || video.thumbnail}
                alt={video.title}
                fetchPriority={index === 0 ? 'high' : 'low'}
                loading={index === 0 ? 'eager' : 'lazy'}
                className="absolute inset-0 w-full h-full object-cover object-center scale-[1.03]"
              />

              {/* Rich dark charcoal & crimson ambient cinema scrims */}
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-[#09090C] via-[#09090C]/60 to-black/25"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-r from-[#09090C] via-[#09090C]/75 to-transparent"
              />
              <div
                aria-hidden="true"
                className="absolute -bottom-24 -left-16 w-96 h-96 rounded-full bg-[#E50914]/20 blur-3xl"
              />

              {/* Foreground Poster + Promotional Copy */}
              <div className="relative z-10 h-full flex items-end md:items-center gap-6 lg:gap-8 p-5 pb-12 sm:px-16 sm:pb-10 lg:px-20">
                {/* Floating Tall Poster on Tablet/Desktop */}
                <button
                  type="button"
                  onClick={() => onOpenDetails(video)}
                  aria-label={`Open ${video.title} details`}
                  className="hidden md:block w-40 lg:w-48 aspect-[2/3] rounded-2xl overflow-hidden shrink-0 border border-white/15 shadow-[0_20px_50px_rgba(0,0,0,0.85)] hover:scale-[1.02] transition-transform cursor-pointer bg-[#14151C]"
                >
                  <img
                    src={video.thumbnailHigh || video.thumbnail}
                    alt=""
                    className="w-full h-full object-cover"
                  />
                </button>

                <div className="max-w-2xl">
                  <div className="flex flex-wrap items-center gap-2 mb-3">
                    <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full brand-gradient text-white text-[11px] font-extrabold uppercase tracking-wider shadow">
                      <Flame className="w-3 h-3 fill-current" aria-hidden="true" />
                      {video.badgeText || 'Featured Drama'}
                    </span>
                    <span className="px-2.5 py-1 rounded-full bg-white/10 backdrop-blur-md border border-white/15 text-[11px] font-semibold text-zinc-100">
                      {video.aiLabel || video.categoryName}
                    </span>
                    <span className="px-2.5 py-1 rounded-full bg-black/60 backdrop-blur-md border border-white/10 text-[11px] font-semibold text-zinc-300">
                      {epText}
                    </span>
                  </div>

                  <h2 className="font-display font-extrabold text-xl sm:text-3xl lg:text-[2.35rem] text-white leading-[1.2] sm:leading-[1.12] pb-0.5 line-clamp-2 drop-shadow">
                    {video.title}
                  </h2>

                  {video.description && (
                    <p className="hidden sm:line-clamp-2 mt-2.5 text-sm text-zinc-300 leading-relaxed max-w-xl">
                      {video.description}
                    </p>
                  )}

                  <p className="mt-2 text-xs sm:text-sm text-zinc-300 flex flex-wrap items-center gap-x-2 gap-y-1">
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
                    <span aria-hidden="true">•</span>
                    <span className="text-[#FB7185] font-semibold">
                      {video.providerName || video.source}
                    </span>
                  </p>

                  <div className="mt-4 sm:mt-6 flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => onPlay(video)}
                      className="inline-flex items-center gap-2 px-5 sm:px-7 py-2.5 sm:py-3 rounded-full brand-gradient text-white text-xs sm:text-sm font-extrabold brand-glow hover:brightness-110 active:scale-[0.98] transition cursor-pointer"
                    >
                      <Play className="w-4 h-4 fill-current" aria-hidden="true" />
                      Play Now
                    </button>

                    <button
                      type="button"
                      onClick={() => onOpenDetails(video)}
                      className="inline-flex items-center gap-2 px-4 sm:px-5 py-2.5 sm:py-3 rounded-full bg-white/12 hover:bg-white/22 border border-white/20 backdrop-blur-md text-white text-xs sm:text-sm font-bold transition cursor-pointer"
                    >
                      <Info className="w-4 h-4" aria-hidden="true" />
                      View Details
                    </button>

                    <button
                      type="button"
                      onClick={() => void toggleFavorite(video)}
                      aria-pressed={saved}
                      aria-label={saved ? 'Remove from saved dramas' : 'Save drama'}
                      className={`inline-flex items-center justify-center w-10 h-10 sm:w-11 sm:h-11 rounded-full border backdrop-blur-md transition cursor-pointer ${
                        saved
                          ? 'bg-[#E50914] border-[#E50914] text-white'
                          : 'bg-black/45 border-white/20 text-white hover:bg-white/15'
                      }`}
                    >
                      <Bookmark className={`w-4 h-4 ${saved ? 'fill-current' : ''}`} />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {slides.length > 1 && (
        <nav
          aria-label="Choose featured drama slide"
          className="absolute bottom-3 left-5 sm:left-auto sm:right-6 sm:bottom-5 z-20 flex items-center gap-1.5"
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
                  className={`block h-1.5 rounded-full transition-all ${
                    isCurrent
                      ? 'w-7 brand-gradient'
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
