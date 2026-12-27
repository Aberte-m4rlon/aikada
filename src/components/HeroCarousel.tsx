import { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Film, Play } from 'lucide-react';
import { formatCleanTitle } from '../lib/format';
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
  const trackRef = useRef<HTMLDivElement>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [announcedText, setAnnouncedText] = useState('');
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const hasInteractedRef = useRef(false);
  const slides = videos.slice(0, 6);

  const scrollToSlide = useCallback(
    (index: number, fromUser = true) => {
      const track = trackRef.current;
      if (!track || slides.length === 0) return;
      if (fromUser) hasInteractedRef.current = true;
      const wrapped = ((index % slides.length) + slides.length) % slides.length;
      setActiveIndex(wrapped);
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      track.scrollTo({ left: wrapped * track.clientWidth, behavior: reduced ? 'auto' : 'smooth' });
      if (fromUser) {
        setAnnouncedText(`Slide ${wrapped + 1} of ${slides.length}: ${formatCleanTitle(slides[wrapped].title)}`);
      }
    },
    [slides]
  );

  useEffect(() => {
    const track = trackRef.current;
    if (!track || slides.length === 0) return;
    let rafId = 0;
    const onScroll = () => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        const idx = Math.round(track.scrollLeft / Math.max(1, track.clientWidth));
        const clamped = Math.max(0, Math.min(slides.length - 1, idx));
        setActiveIndex((prev) => {
          if (prev !== clamped && hasInteractedRef.current) {
            setAnnouncedText(`Slide ${clamped + 1} of ${slides.length}: ${formatCleanTitle(slides[clamped].title)}`);
          }
          return clamped;
        });
      });
    };
    track.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(rafId);
      track.removeEventListener('scroll', onScroll);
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
    }, 8000);
    return () => window.clearInterval(interval);
  }, [slides.length]);

  if (loading && slides.length === 0) {
    return (
      <div
        aria-busy="true"
        className="w-full h-[240px] sm:h-[310px] lg:h-[360px] rounded-2xl skeleton-pulse"
      />
    );
  }

  if (slides.length === 0) return null;

  return (
    <section
      aria-roledescription="carousel"
      aria-label="Featured dramas"
      className="group/hero relative rounded-2xl overflow-hidden bg-[#141419]"
    >
      {slides.length > 1 && (
        <div className="pointer-events-none hidden sm:flex items-center justify-between absolute inset-x-3 top-1/2 -translate-y-1/2 z-20">
          <button
            type="button"
            onClick={() => scrollToSlide(activeIndex - 1)}
            aria-label="Previous slide"
            className="pointer-events-auto w-10 h-10 rounded-full bg-black/65 hover:bg-[#FE2C55] border border-white/15 text-white flex items-center justify-center backdrop-blur-md opacity-0 group-hover/hero:opacity-100 focus-visible:opacity-100 transition cursor-pointer"
          >
            <ChevronLeft className="w-5 h-5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => scrollToSlide(activeIndex + 1)}
            aria-label="Next slide"
            className="pointer-events-auto w-10 h-10 rounded-full bg-black/65 hover:bg-[#FE2C55] border border-white/15 text-white flex items-center justify-center backdrop-blur-md opacity-0 group-hover/hero:opacity-100 focus-visible:opacity-100 transition cursor-pointer"
          >
            <ChevronRight className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>
      )}

      <div ref={trackRef} className="hero-carousel-track no-scrollbar">
        {slides.map((video, index) => {
          const cleanTitle = formatCleanTitle(video.title);
          const thumbUrl = video.thumbnailHigh || video.thumbnail || '';
          const showFallback = failedImages[video.id] || !thumbUrl;

          return (
            <div
              key={video.id}
              role="group"
              aria-roledescription="slide"
              aria-label={`${index + 1} of ${slides.length}`}
              className="relative w-full h-[240px] sm:h-[310px] lg:h-[360px] overflow-hidden"
            >
              {showFallback ? (
                <div className="absolute inset-0 bg-gradient-to-br from-[#1D1D24] via-[#141419] to-[#2A1019] flex items-center justify-center">
                  <Film className="w-12 h-12 text-[#FE2C55]/60" aria-hidden="true" />
                </div>
              ) : (
                <img
                  src={thumbUrl}
                  alt={cleanTitle}
                  fetchPriority={index === 0 ? 'high' : 'low'}
                  loading={index === 0 ? 'eager' : 'lazy'}
                  onError={() =>
                    setFailedImages((prev) => ({ ...prev, [video.id]: true }))
                  }
                  className="absolute inset-0 w-full h-full object-cover object-center"
                />
              )}

              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/70 to-black/15"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-r from-black/92 via-black/60 to-transparent"
              />

              {/* Dedicated non-wrapping backdrop button to open details */}
              <button
                type="button"
                onClick={() => onOpenDetails(video)}
                aria-label={`View details for ${cleanTitle}`}
                className="absolute inset-0 z-0 cursor-pointer"
              />

              <div className="pointer-events-none relative z-10 h-full flex flex-col justify-end p-5 pb-9 sm:p-8 sm:pb-10 max-w-xl">
                <span className="w-fit px-2 py-0.5 rounded bg-[#FE2C55] text-[10px] font-extrabold uppercase tracking-wide text-white mb-2">
                  {video.badgeText || video.aiLabel || video.categoryName}
                </span>
                <h2 className="font-display font-extrabold text-lg sm:text-2xl lg:text-3xl text-white leading-tight line-clamp-2 drop-shadow">
                  {cleanTitle}
                </h2>
                <div className="pointer-events-auto mt-3.5 flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => onPlay(video)}
                    className="inline-flex items-center gap-1.5 min-h-[38px] px-5 py-2 rounded-full bg-[#FE2C55] hover:bg-[#FF3F66] text-white text-xs sm:text-sm font-bold shadow-lg transition cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                    Watch
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenDetails(video)}
                    className="inline-flex items-center min-h-[38px] px-4 py-2 rounded-full bg-white/15 hover:bg-white/25 backdrop-blur-md text-white text-xs sm:text-sm font-bold transition cursor-pointer"
                  >
                    Details
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <p className="visually-hidden" role="status" aria-live="polite">
        {announcedText}
      </p>

      {slides.length > 1 && (
        <nav aria-label="Choose featured slide" className="absolute bottom-2 right-3 z-20 flex items-center gap-0.5">
          {slides.map((v, idx) => {
            const active = idx === activeIndex;
            return (
              <button
                key={v.id}
                type="button"
                aria-current={active ? 'true' : undefined}
                onClick={() => scrollToSlide(idx)}
                aria-label={`Slide ${idx + 1}`}
                className="h-6 min-w-[24px] px-1 flex items-center justify-center cursor-pointer"
              >
                <span
                  className={`block h-1.5 rounded-full transition-all ${
                    active ? 'w-5 bg-[#FE2C55]' : 'w-1.5 bg-white/50 hover:bg-white/85'
                  }`}
                />
              </button>
            );
          })}
        </nav>
      )}
    </section>
  );
}
