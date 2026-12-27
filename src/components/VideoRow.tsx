import { useRef } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { VideoItem } from '../types';
import { CategoryIcon } from './CategoryIcon';
import { VideoCard, VideoCardSkeleton } from './VideoCard';

interface VideoRowProps {
  title: string;
  subtitle?: string;
  icon?: string;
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
  subtitle,
  icon = 'sparkles',
  videos,
  onPlay,
  onOpenDetails,
  onSeeAll,
  loading = false,
  ranked = false,
  variant = 'poster',
  limit = 12,
  getProgressPercent,
}: VideoRowProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const visible = videos.slice(0, limit);

  if (!loading && visible.length === 0) return null;

  const scrollShelf = (dir: -1 | 1) => {
    const el = trackRef.current;
    if (!el) return;
    el.scrollBy({ left: dir * Math.max(300, el.clientWidth * 0.78), behavior: 'smooth' });
  };

  const cardWidthClass =
    variant === 'landscape'
      ? 'w-[252px] sm:w-[292px] lg:w-[310px]'
      : 'w-[148px] sm:w-[176px] lg:w-[200px]';

  return (
    <section className="space-y-3.5 relative group/shelf">
      <div className="flex items-end justify-between gap-3">
        <div className="min-w-0">
          <h2 className="flex items-center gap-2 font-display font-extrabold text-lg sm:text-xl text-white tracking-tight">
            <span className="inline-flex items-center justify-center w-8 h-8 rounded-xl bg-gradient-to-br from-[#FE2C55]/25 to-[#FF6B5B]/15 border border-[#FE2C55]/35 text-[#FF6B85] shrink-0">
              <CategoryIcon name={icon} className="w-4 h-4" />
            </span>
            <span className="truncate">{title}</span>
          </h2>
          {subtitle && (
            <p className="mt-0.5 text-xs text-zinc-400 pl-10">{subtitle}</p>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {!loading && visible.length > 3 && (
            <div className="hidden md:flex items-center gap-1">
              <button
                type="button"
                onClick={() => scrollShelf(-1)}
                aria-label={`Scroll ${title} left`}
                className="w-8 h-8 rounded-full bg-[#1D1D24] hover:bg-[#262630] border border-white/10 text-zinc-200 flex items-center justify-center transition cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => scrollShelf(1)}
                aria-label={`Scroll ${title} right`}
                className="w-8 h-8 rounded-full bg-[#1D1D24] hover:bg-[#262630] border border-white/10 text-zinc-200 flex items-center justify-center transition cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}
          {onSeeAll && (
            <button
              type="button"
              onClick={onSeeAll}
              className="inline-flex items-center gap-0.5 text-xs sm:text-sm font-bold text-[#FF6B85] hover:text-white transition cursor-pointer"
            >
              See All
              <ChevronRight className="w-4 h-4" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {loading ? (
        <div
          aria-busy="true"
          className="drama-shelf-track gap-3.5 sm:gap-4 no-scrollbar pb-2"
        >
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className={`${cardWidthClass} shrink-0`}>
              <VideoCardSkeleton variant={variant} />
            </div>
          ))}
        </div>
      ) : (
        <div
          ref={trackRef}
          className="drama-shelf-track gap-3.5 sm:gap-4 no-scrollbar pb-2 -mx-4 px-4 lg:mx-0 lg:px-0"
        >
          {visible.map((video, idx) => (
            <div key={video.id} className={`${cardWidthClass} shrink-0 snap-start`}>
              <VideoCard
                video={video}
                onPlay={onPlay}
                onOpenDetails={onOpenDetails}
                variant={variant}
                rank={ranked ? idx + 1 : undefined}
                progressPercent={getProgressPercent?.(video.id)}
              />
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
