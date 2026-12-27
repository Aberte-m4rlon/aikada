import { ChevronRight } from 'lucide-react';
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
  variant = 'poster',
  limit = 12,
  getProgressPercent,
}: VideoRowProps) {
  const visible = videos.slice(0, limit);
  if (!loading && visible.length === 0) return null;

  const cardWidthClass =
    variant === 'landscape'
      ? 'w-[228px] sm:w-[268px] lg:w-[288px]'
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
            className="inline-flex items-center gap-0.5 text-xs font-semibold text-zinc-400 hover:text-white transition cursor-pointer shrink-0"
          >
            More
            <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        )}
      </div>

      {loading ? (
        <div
          aria-busy="true"
          className="drama-shelf-track gap-3 no-scrollbar -mx-4 px-4 lg:mx-0 lg:px-0"
        >
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className={`${cardWidthClass} shrink-0`}>
              <VideoCardSkeleton variant={variant} />
            </div>
          ))}
        </div>
      ) : (
        <div className="drama-shelf-track gap-3 no-scrollbar -mx-4 px-4 lg:mx-0 lg:px-0">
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
