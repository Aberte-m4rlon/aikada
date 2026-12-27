import { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { VideoItem } from '../types';
import { VideoCard, VideoCardSkeleton } from './VideoCard';

interface VideoRowProps {
  title: string;
  videos: VideoItem[];
  onPlay: (video: VideoItem) => void;
  onOpenDetails?: (video: VideoItem) => void;
  onSeeAll?: () => void;
  loading?: boolean;
  ranked?: boolean;
  variant?: 'poster' | 'landscape';
  limit?: number;
  getProgressPercent?: (videoId: string) => number | undefined;
}

export function VideoRow({
  title,
  videos,
  onPlay,
  onOpenDetails,
  onSeeAll,
  loading = false,
  ranked = false,
  variant,
  limit = 12,
  getProgressPercent,
}: VideoRowProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [canPrev, setCanPrev] = useState(false);
  const [canNext, setCanNext] = useState(false);

  const visible = videos.slice(0, limit);
  const verticalCount = visible.filter((v) => v.orientation === 'vertical').length;
  const effectiveVariant: 'poster' | 'landscape' =
    variant ??
    (visible.length > 0 && verticalCount >= Math.ceil(visible.length * 0.6)
      ? 'poster'
      : 'landscape');

  const updateArrows = useCallback(() => {
    const el = trackRef.current;
    if (!el) return;
    setCanPrev(el.scrollLeft > 8);
    setCanNext(el.scrollLeft + el.clientWidth < el.scrollWidth - 8);
  }, []);

  useEffect(() => {
    updateArrows();
    const el = trackRef.current;
    if (!el) return;
    const onScroll = () => updateArrows();
    el.addEventListener('scroll', onScroll, { passive: true });
    const ro = new ResizeObserver(() => updateArrows());
    ro.observe(el);
    return () => {
      el.removeEventListener('scroll', onScroll);
      ro.disconnect();
    };
  }, [updateArrows, visible.length, loading]);

  if (!loading && visible.length === 0) return null;

  const scrollShelf = (dir: -1 | 1) => {
    const el = trackRef.current;
    if (!el) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    el.scrollBy({
      left: dir * Math.round(el.clientWidth * 0.78),
      behavior: reduced ? 'auto' : 'smooth',
    });
  };

  const cardWidthClass =
    effectiveVariant === 'landscape'
      ? 'w-[228px] sm:w-[264px] lg:w-[280px]'
      : 'w-[128px] sm:w-[154px] lg:w-[172px]';

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-display font-extrabold text-[17px] sm:text-lg text-white tracking-tight truncate">
          {title}
        </h2>
        {onSeeAll && (
          <button
            type="button"
            onClick={onSeeAll}
            className="inline-flex items-center gap-0.5 min-h-[32px] px-1 text-xs font-semibold text-zinc-400 hover:text-white transition cursor-pointer shrink-0"
          >
            More
            <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        )}
      </div>

      {loading ? (
        <div
          aria-busy="true"
          className="drama-shelf-track scroll-fade-x gap-3 no-scrollbar -mx-4 px-4 scroll-pl-4 lg:mx-0 lg:px-0 lg:scroll-pl-0"
        >
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className={`${cardWidthClass} shrink-0 first:ml-0`}>
              <VideoCardSkeleton variant={effectiveVariant} />
            </div>
          ))}
        </div>
      ) : (
        <div className="relative group/shelf">
          {canPrev && (
            <button
              type="button"
              onClick={() => scrollShelf(-1)}
              aria-label={`Scroll ${title} left`}
              className="hidden lg:flex items-center justify-center w-10 h-10 rounded-full bg-black/75 hover:bg-[#FE2C55] border border-white/15 text-white backdrop-blur-md shadow-xl absolute left-2 top-[38%] -translate-y-1/2 z-10 opacity-0 group-hover/shelf:opacity-100 focus-visible:opacity-100 transition cursor-pointer"
            >
              <ChevronLeft className="w-5 h-5" aria-hidden="true" />
            </button>
          )}

          <div
            ref={trackRef}
            className="drama-shelf-track scroll-fade-x gap-3 no-scrollbar -mx-4 px-4 scroll-pl-4 lg:mx-0 lg:px-0 lg:scroll-pl-0"
          >
            {visible.map((video, idx) => (
              <div key={video.id} className={`${cardWidthClass} shrink-0 snap-start first:ml-0`}>
                <VideoCard
                  video={video}
                  onPlay={onPlay}
                  onOpenDetails={onOpenDetails}
                  variant={effectiveVariant}
                  rank={ranked ? idx + 1 : undefined}
                  progressPercent={getProgressPercent?.(video.id)}
                />
              </div>
            ))}
          </div>

          {canNext && (
            <button
              type="button"
              onClick={() => scrollShelf(1)}
              aria-label={`Scroll ${title} right`}
              className="hidden lg:flex items-center justify-center w-10 h-10 rounded-full bg-black/75 hover:bg-[#FE2C55] border border-white/15 text-white backdrop-blur-md shadow-xl absolute right-2 top-[38%] -translate-y-1/2 z-10 opacity-0 group-hover/shelf:opacity-100 focus-visible:opacity-100 transition cursor-pointer"
            >
              <ChevronRight className="w-5 h-5" aria-hidden="true" />
            </button>
          )}
        </div>
      )}
    </section>
  );
}
