import { Bookmark, Play, Sparkles, Youtube } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { formatCompactNumber } from '../lib/format';
import type { VideoItem } from '../types';

interface VideoCardProps {
  video: VideoItem;
  onPlay: (video: VideoItem) => void;
  onOpenDetails?: (video: VideoItem) => void;
  variant?: 'poster' | 'landscape';
  rank?: number;
  compact?: boolean;
  progressPercent?: number;
}

export function VideoCard({
  video,
  onPlay,
  onOpenDetails,
  variant = 'poster',
  rank,
  compact = false,
  progressPercent,
}: VideoCardProps) {
  const { isFavorite, toggleFavorite } = useApp();
  const saved = isFavorite(video.id);
  const handlePrimaryClick = () => {
    if (onOpenDetails) onOpenDetails(video);
    else onPlay(video);
  };

  const providerName = video.providerName || video.source || 'YouTube';
  const epLabel = video.episodeNumber
    ? `Ep ${video.episodeNumber}`
    : video.episodeCount && video.episodeCount > 1
      ? `${video.episodeCount} Eps`
      : video.durationSeconds >= 240
        ? 'Mini Movie'
        : video.duration || '1 Ep';

  if (variant === 'landscape') {
    return (
      <article className="group flex flex-col rounded-2xl bg-[#14151C] border border-white/[0.06] hover:border-[#F43F5E]/45 transition-all duration-200 overflow-hidden shadow-lg">
        <div className="relative aspect-video w-full overflow-hidden bg-[#0D0E13]">
          <button
            type="button"
            onClick={() => onPlay(video)}
            className="block w-full h-full cursor-pointer"
            aria-label={`Play ${video.title}`}
          >
            <img
              src={video.thumbnailHigh || video.thumbnail}
              alt={video.title}
              loading="lazy"
              className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent"
            />
            <span
              aria-hidden="true"
              className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
            >
              <span className="w-11 h-11 rounded-full brand-gradient flex items-center justify-center text-white shadow-xl">
                <Play className="w-5 h-5 fill-current ml-0.5" />
              </span>
            </span>
          </button>

          {video.duration && (
            <span className="absolute bottom-2 right-2 px-1.5 py-0.5 rounded bg-black/85 text-[10px] font-bold text-white tabular-nums">
              {video.duration}
            </span>
          )}

          {typeof progressPercent === 'number' && progressPercent > 0 && (
            <div className="absolute bottom-0 inset-x-0 h-1 bg-white/20">
              <div
                className="h-full brand-gradient"
                style={{ width: `${Math.min(100, Math.max(4, progressPercent))}%` }}
              />
            </div>
          )}
        </div>

        <div className="p-3 flex-1 flex flex-col">
          <button
            type="button"
            onClick={handlePrimaryClick}
            className="text-left cursor-pointer"
          >
            <h3 className="font-display font-bold text-sm text-white line-clamp-1 group-hover:text-[#FDA4AF] transition-colors">
              {video.title}
            </h3>
          </button>
          <p className="mt-1 text-[11px] text-zinc-400 flex items-center justify-between gap-2">
            <span className="truncate">{video.aiLabel || video.categoryName}</span>
            <span className="shrink-0 font-semibold text-zinc-300">
              {typeof progressPercent === 'number' && progressPercent > 0
                ? `${Math.min(100, Math.round(progressPercent))}%`
                : epLabel}
            </span>
          </p>
        </div>
      </article>
    );
  }

  return (
    <article className="group relative flex flex-col rounded-2xl bg-[#14151C] border border-white/[0.06] hover:border-[#E50914]/50 transition-all duration-300 overflow-hidden shadow-lg hover:shadow-[0_16px_36px_rgba(229,9,20,0.2)] hover:-translate-y-0.5">
      {/* Tall PineDrama-style 2:3 Poster Frame */}
      <div className="relative aspect-[2/3] w-full overflow-hidden bg-[#0E0F15]">
        <button
          type="button"
          onClick={handlePrimaryClick}
          className="block w-full h-full cursor-pointer text-left"
          aria-label={`View details for ${video.title}`}
        >
          <img
            src={video.thumbnailHigh || video.thumbnail}
            alt={video.title}
            loading="lazy"
            className="w-full h-full object-cover object-center transition-transform duration-500 group-hover:scale-105"
          />
          {/* Rich cinema bottom vignette */}
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-[#09090C] via-[#09090C]/20 to-black/35"
          />
        </button>

        {/* Quick Play Button Overlay */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onPlay(video);
          }}
          aria-label={`Play ${video.title} now`}
          className="absolute inset-0 m-auto w-12 h-12 rounded-full brand-gradient text-white flex items-center justify-center shadow-2xl brand-glow opacity-0 group-hover:opacity-100 scale-90 group-hover:scale-100 transition-all cursor-pointer"
        >
          <Play className="w-5 h-5 fill-current ml-0.5" />
        </button>

        {/* Top-left Genre + Episode Pill */}
        <div className="pointer-events-none absolute top-2.5 left-2.5 flex flex-col items-start gap-1 max-w-[75%]">
          <span className="px-2 py-0.5 rounded-md bg-black/75 backdrop-blur-md border border-white/10 text-[10px] font-bold text-white truncate max-w-full">
            {video.aiLabel || video.categoryName}
          </span>
          {video.aiVerified === true && !compact && (
            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md brand-gradient text-[9px] font-extrabold uppercase tracking-wide text-white shadow">
              <Sparkles className="w-2.5 h-2.5" aria-hidden="true" />
              AI
            </span>
          )}
        </div>

        {/* Top-right Save / Bookmark Button */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            void toggleFavorite(video);
          }}
          aria-pressed={saved}
          aria-label={saved ? `Remove ${video.title} from saved dramas` : `Save ${video.title}`}
          className={`absolute top-2.5 right-2.5 inline-flex items-center justify-center w-8 h-8 rounded-full backdrop-blur-md border transition cursor-pointer ${
            saved
              ? 'bg-[#E50914] border-[#E50914] text-white'
              : 'bg-black/60 border-white/15 text-white/90 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 hover:bg-black/85'
          }`}
        >
          <Bookmark className={`w-3.5 h-3.5 ${saved ? 'fill-current' : ''}`} />
        </button>

        {/* Bottom Overlay: Rank Numeral + Episode/Duration Pill */}
        <div className="pointer-events-none absolute inset-x-2.5 bottom-2.5 flex items-end justify-between gap-2">
          {typeof rank === 'number' ? (
            <span className="rank-numeral text-5xl font-black leading-none -mb-1 select-none">
              {rank}
            </span>
          ) : (
            <span className="px-2 py-0.5 rounded-md bg-[#E50914]/90 text-[10px] font-extrabold text-white shadow">
              {epLabel}
            </span>
          )}
          {video.viewCount !== null && (
            <span className="px-1.5 py-0.5 rounded-md bg-black/75 backdrop-blur-sm text-[10px] font-semibold text-zinc-200 tabular-nums">
              {formatCompactNumber(video.viewCount)} views
            </span>
          )}
        </div>

        {typeof progressPercent === 'number' && progressPercent > 0 && (
          <div className="absolute bottom-0 inset-x-0 h-1 bg-white/20">
            <div
              className="h-full brand-gradient"
              style={{ width: `${Math.min(100, Math.max(4, progressPercent))}%` }}
            />
          </div>
        )}
      </div>

      {/* Card Footer */}
      <div className="p-2.5 sm:p-3 flex-1 flex flex-col">
        <button
          type="button"
          onClick={handlePrimaryClick}
          className="text-left cursor-pointer"
        >
          <h3 className="font-display font-bold text-[13px] sm:text-sm text-white leading-snug line-clamp-2 group-hover:text-[#FDA4AF] transition-colors">
            {video.title}
          </h3>
        </button>

        <div className="mt-auto pt-2 flex items-center justify-between gap-1.5 text-[10px] sm:text-[11px] text-zinc-400">
          <span className="truncate">{video.categoryName}</span>
          <span className="inline-flex items-center gap-1 font-semibold text-zinc-300 shrink-0">
            {providerName === 'YouTube' && (
              <Youtube className="w-3 h-3 text-[#E50914]" aria-hidden="true" />
            )}
            {providerName}
          </span>
        </div>
      </div>
    </article>
  );
}

export function VideoCardSkeleton({ variant = 'poster' }: { variant?: 'poster' | 'landscape' }) {
  if (variant === 'landscape') {
    return (
      <div aria-hidden="true" className="rounded-2xl bg-[#14151C] border border-white/[0.05] overflow-hidden">
        <div className="aspect-video w-full skeleton-pulse" />
        <div className="p-3 space-y-2">
          <div className="h-4 w-5/6 rounded skeleton-pulse" />
          <div className="h-3 w-1/2 rounded skeleton-pulse" />
        </div>
      </div>
    );
  }
  return (
    <div aria-hidden="true" className="rounded-2xl bg-[#14151C] border border-white/[0.05] overflow-hidden">
      <div className="aspect-[2/3] w-full skeleton-pulse" />
      <div className="p-3 space-y-2">
        <div className="h-3.5 w-11/12 rounded skeleton-pulse" />
        <div className="h-3.5 w-2/3 rounded skeleton-pulse" />
        <div className="h-3 w-1/2 rounded skeleton-pulse" />
      </div>
    </div>
  );
}
