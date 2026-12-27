import { useCallback, useEffect, useRef, useState } from 'react';
import { Play } from 'lucide-react';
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
  const slides = videos.slice(0, 6);

  const scrollToSlide = useCallback(
    (index: number) => {
      const track = trackRef.current;
      if (!track || slides.length === 0) return;
      const wrapped = ((index % slides.length) + slides.length) % slides.length;
      setActiveIndex(wrapped);
      track.scrollTo({ left: wrapped * track.clientWidth, behavior: 'smooth' });
    },
    [slides.length]
  );

  useEffect(() => {
    const track = trackRef.current;
    if (!track || slides.length === 0) return;
    let rafId = 0;
    const onScroll = () => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        const idx = Math.round(track.scrollLeft / Math.max(1, track.clientWidth));
        setActiveIndex(Math.max(0, Math.min(slides.length - 1, idx)));
      });
    };
    track.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(rafId);
      track.removeEventListener('scroll', onScroll);
    };
  }, [slides.length]);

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
      className="relative rounded-2xl overflow-hidden bg-[#141419]"
    >
      <div ref={trackRef} className="hero-carousel-track no-scrollbar">
        {slides.map((video, index) => (
          <div
            key={video.id}
            role="button"
            tabIndex={0}
            onClick={() => onOpenDetails(video)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onOpenDetails(video);
              }
            }}
            className="relative w-full h-[240px] sm:h-[310px] lg:h-[360px] overflow-hidden cursor-pointer"
          >
            <img
              src={video.thumbnailHigh || video.thumbnail}
              alt={formatCleanTitle(video.title)}
              fetchPriority={index === 0 ? 'high' : 'low'}
              loading={index === 0 ? 'eager' : 'lazy'}
              className="absolute inset-0 w-full h-full object-cover object-center"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/40 to-transparent"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-r from-black/75 via-black/25 to-transparent"
            />

            <div className="relative z-10 h-full flex flex-col justify-end p-5 pb-9 sm:p-8 sm:pb-10 max-w-xl">
              <span className="w-fit px-2 py-0.5 rounded bg-[#FE2C55] text-[10px] font-extrabold uppercase tracking-wide text-white mb-2">
                {video.badgeText || video.aiLabel || video.categoryName}
              </span>
              <h2 className="font-display font-extrabold text-lg sm:text-2xl lg:text-3xl text-white leading-tight line-clamp-2 drop-shadow">
                {formatCleanTitle(video.title)}
              </h2>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onPlay(video);
                }}
                className="mt-3.5 w-fit inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-[#FE2C55] hover:bg-[#FF3F66] text-white text-xs sm:text-sm font-bold shadow-lg transition cursor-pointer"
              >
                <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                Watch
              </button>
            </div>
          </div>
        ))}
      </div>

      {slides.length > 1 && (
        <div className="absolute bottom-3 right-4 z-20 flex items-center gap-1.5">
          {slides.map((v, idx) => (
            <button
              key={v.id}
              type="button"
              onClick={() => scrollToSlide(idx)}
              aria-label={`Slide ${idx + 1}`}
              className={`h-1.5 rounded-full transition-all cursor-pointer ${
                idx === activeIndex ? 'w-5 bg-[#FE2C55]' : 'w-1.5 bg-white/45 hover:bg-white/80'
              }`}
            />
          ))}
        </div>
      )}
    </section>
  );
}
