import { ChevronRight, Play } from 'lucide-react';
import type { VideoItem } from '../types';
import { CategoryIcon } from './CategoryIcon';
import { VideoCard, VideoCardSkeleton } from './VideoCard';

interface VideoRowProps {
  title: string;
  icon?: string;
  videos: VideoItem[];
  onPlay: (video: VideoItem) => void;
  onSeeAll?: () => void;
  loading?: boolean;
  spotlight?: boolean;
  limit?: number;
  getProgressPercent?: (videoId: string) => number | undefined;
}

export function VideoRow({
  title,
  icon = 'sparkles',
  videos,
  onPlay,
  onSeeAll,
  loading = false,
  spotlight = false,
  limit = 4,
  getProgressPercent,
}: VideoRowProps) {
  const visible = videos.slice(0, limit);

  if (!loading && visible.length === 0) return null;

  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 font-display font-bold text-lg sm:text-xl text-white">
          <span className="inline-flex items-center justify-center w-8 h-8 rounded-xl bg-gradient-to-br from-[#8B5CF6]/25 to-[#EC4899]/20 border border-[#8B5CF6]/30 text-[#C4B5FD]">
            <CategoryIcon name={icon} className="w-4 h-4" />
          </span>
          {title}
        </h2>
        {onSeeAll && (
          <button
            type="button"
            onClick={onSeeAll}
            className="inline-flex items-center gap-1 text-xs sm:text-sm font-semibold text-slate-300 hover:text-white transition cursor-pointer shrink-0"
          >
            See All
            <ChevronRight className="w-4 h-4" aria-hidden="true" />
          </button>
        )}
      </div>

      {loading ? (
        <div
          aria-busy="true"
          className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-4"
        >
          {Array.from({ length: 4 }).map((_, i) => (
            <VideoCardSkeleton key={i} />
          ))}
        </div>
      ) : spotlight && visible.length >= 4 ? (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
          {/* Desktop Spotlight Left Card matching mockup */}
          <div className="xl:col-span-5 relative rounded-2xl overflow-hidden bg-[#171D28] border border-[#8B5CF6]/30 min-h-[240px] group">
            <img
              src={visible[0].thumbnailHigh || visible[0].thumbnail}
              alt={visible[0].title}
              loading="lazy"
              className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-t from-[#090B10] via-[#090B10]/55 to-transparent"
            />
            <div className="absolute inset-0 p-5 flex flex-col justify-end">
              <span className="inline-flex w-fit items-center px-2.5 py-1 rounded-full bg-[#EC4899]/90 text-[10px] font-extrabold uppercase tracking-wider text-white mb-2">
                {visible[0].categoryName} Spotlight
              </span>
              <h3 className="font-display font-extrabold text-lg sm:text-xl text-white line-clamp-2">
                {visible[0].title}
              </h3>
              <p className="mt-1 text-xs text-slate-300">{visible[0].channelTitle}</p>
              <button
                type="button"
                onClick={() => onPlay(visible[0])}
                className="mt-3 w-fit inline-flex items-center gap-2 px-5 py-2 rounded-full brand-gradient text-white text-xs font-bold brand-glow hover:brightness-110 transition cursor-pointer"
              >
                <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                Watch Story
              </button>
            </div>
          </div>

          <div className="xl:col-span-7 grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-4">
            {visible.slice(1, 4).map((video) => (
              <VideoCard
                key={video.id}
                video={video}
                onPlay={onPlay}
                compact
                progressPercent={getProgressPercent?.(video.id)}
              />
            ))}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-4">
          {visible.map((video) => (
            <VideoCard
              key={video.id}
              video={video}
              onPlay={onPlay}
              progressPercent={getProgressPercent?.(video.id)}
            />
          ))}
        </div>
      )}
    </section>
  );
}
