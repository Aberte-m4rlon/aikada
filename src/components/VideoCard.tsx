import { useEffect, useState } from 'react';
import { Film } from 'lucide-react';
import { formatCleanTitle } from '../lib/format';
import type { VideoItem } from '../types';

interface VideoCardProps {
  video: VideoItem;
  onPlay: (video: VideoItem) => void;
  onOpenDetails?: (video: VideoItem) => void;
  variant?: 'poster' | 'landscape';
  rank?: number;
  progressPercent?: number;
}

export function VideoCard({
  video,
  onPlay,
  onOpenDetails,
  variant = 'poster',
  rank,
  progressPercent,
}: VideoCardProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const thumbUrl = video.thumbnailHigh || video.thumbnail || '';

  useEffect(() => {
    setImgFailed(false);
  }, [video.id, thumbUrl]);

  const displayTitle = formatCleanTitle(video.title);
  const handleClick = () => {
    if (onOpenDetails) onOpenDetails(video);
    else onPlay(video);
  };

  const tagText = video.episodeNumber
    ? `EP ${video.episodeNumber}`
    : video.episodeCount && video.episodeCount > 1
      ? `${video.episodeCount} EPS`
      : video.duration || 'EP 1';

  const metaSubtext = `${video.aiLabel || video.categoryName}${video.duration ? ` · ${video.duration}` : ''}`;
  const showFallback = imgFailed || !thumbUrl;

  if (variant === 'landscape') {
    return (
      <article className="group">
        <button
          type="button"
          onClick={handleClick}
          className="block w-full text-left cursor-pointer"
        >
          <div className="relative aspect-video w-full rounded-xl overflow-hidden bg-[#141419]">
            {showFallback ? (
              <div className="w-full h-full bg-gradient-to-br from-[#1D1D24] via-[#141419] to-[#2A1019] flex flex-col items-center justify-center gap-1.5 text-zinc-400">
                <Film className="w-7 h-7 text-[#FE2C55]/80" aria-hidden="true" />
                <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-300">
                  {video.aiLabel || video.categoryName}
                </span>
              </div>
            ) : (
              <img
                src={thumbUrl}
                alt={displayTitle}
                loading="lazy"
                onError={() => setImgFailed(true)}
                className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
              />
            )}
            <div
              aria-hidden="true"
              className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-black/85 via-black/25 to-transparent"
            />
            {typeof rank === 'number' && (
              <span className="rank-numeral absolute left-2 bottom-1 text-4xl sm:text-5xl font-black leading-none select-none">
                {rank}
              </span>
            )}
            {video.duration && (
              <span className="absolute bottom-2 right-2 px-1.5 py-0.5 rounded bg-black/80 text-[10px] font-bold text-white tabular-nums">
                {video.duration}
              </span>
            )}
            {typeof progressPercent === 'number' && progressPercent > 0 && (
              <div className="absolute bottom-0 inset-x-0 h-1 bg-white/25">
                <div
                  className="h-full bg-[#FE2C55]"
                  style={{ width: `${Math.min(100, Math.max(4, progressPercent))}%` }}
                />
              </div>
            )}
          </div>
          <h3 className="mt-2 font-display font-semibold text-[13px] text-white leading-snug line-clamp-2 group-hover:text-[#FF8DA1] transition-colors">
            {displayTitle}
          </h3>
          <p className="mt-0.5 text-[11px] text-zinc-400 truncate">
            {metaSubtext}
          </p>
        </button>
      </article>
    );
  }

  return (
    <article className="group">
      <button
        type="button"
        onClick={handleClick}
        className="block w-full text-left cursor-pointer"
      >
        <div className="relative aspect-[2/3] w-full rounded-xl overflow-hidden bg-[#141419]">
          {showFallback ? (
            <div className="w-full h-full bg-gradient-to-br from-[#1D1D24] via-[#141419] to-[#2A1019] flex flex-col items-center justify-center gap-1.5 px-2 text-center text-zinc-400">
              <Film className="w-7 h-7 text-[#FE2C55]/80" aria-hidden="true" />
              <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-300">
                {video.aiLabel || video.categoryName}
              </span>
            </div>
          ) : (
            <img
              src={thumbUrl}
              alt={displayTitle}
              loading="lazy"
              onError={() => setImgFailed(true)}
              className="w-full h-full object-cover object-center transition-transform duration-500 group-hover:scale-105"
            />
          )}
          <div
            aria-hidden="true"
            className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-black/85 via-black/25 to-transparent"
          />

          <div className="absolute left-2 bottom-2 flex items-end">
            {typeof rank === 'number' ? (
              <span className="rank-numeral text-5xl font-black leading-none -mb-1 select-none">
                {rank}
              </span>
            ) : (
              <span className="px-1.5 py-0.5 rounded bg-black/75 backdrop-blur-sm text-[10px] font-bold text-white tabular-nums">
                {tagText}
              </span>
            )}
          </div>

          {typeof progressPercent === 'number' && progressPercent > 0 && (
            <div className="absolute bottom-0 inset-x-0 h-1 bg-white/25">
              <div
                className="h-full bg-[#FE2C55]"
                style={{ width: `${Math.min(100, Math.max(4, progressPercent))}%` }}
              />
            </div>
          )}
        </div>

        <h3 className="mt-2 font-display font-semibold text-[13px] text-white leading-snug line-clamp-2 group-hover:text-[#FF8DA1] transition-colors">
          {displayTitle}
        </h3>
        <p className="mt-0.5 text-[11px] text-zinc-400 truncate">
          {metaSubtext}
        </p>
      </button>
    </article>
  );
}

export function VideoCardSkeleton({ variant = 'poster' }: { variant?: 'poster' | 'landscape' }) {
  if (variant === 'landscape') {
    return (
      <div aria-hidden="true">
        <div className="aspect-video w-full rounded-xl skeleton-pulse" />
        <div className="mt-2 h-3.5 w-4/5 rounded skeleton-pulse" />
      </div>
    );
  }
  return (
    <div aria-hidden="true">
      <div className="aspect-[2/3] w-full rounded-xl skeleton-pulse" />
      <div className="mt-2 h-3.5 w-11/12 rounded skeleton-pulse" />
      <div className="mt-1 h-3 w-1/2 rounded skeleton-pulse" />
    </div>
  );
}
