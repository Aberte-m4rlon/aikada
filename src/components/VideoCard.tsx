import { CheckCircle2, Heart, Play, Sparkles, Youtube } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { formatExactDate, formatRelativeDate, formatViewCount } from '../lib/format';
import type { VideoItem } from '../types';

interface VideoCardProps {
  video: VideoItem;
  onPlay: (video: VideoItem) => void;
  compact?: boolean;
  progressPercent?: number;
}

export function VideoCard({ video, onPlay, compact = false, progressPercent }: VideoCardProps) {
  const { isFavorite, toggleFavorite } = useApp();
  const saved = isFavorite(video.id);

  const providerName = video.providerName || video.source || 'YouTube';
  const sourceUrl = video.canonicalUrl || video.youtubeUrl;
  const dateLabel = video.publishedAt ? formatRelativeDate(video.publishedAt) : '';

  return (
    <article className="group flex flex-col rounded-2xl bg-[#111520] border border-white/[0.06] hover:border-[#8B5CF6]/50 hover:bg-[#161C2B] transition-all duration-200 overflow-hidden shadow-md hover:shadow-[0_14px_34px_rgba(139,92,246,0.18)]">
      {/* Thumbnail */}
      <div className="relative aspect-video w-full overflow-hidden bg-[#0B0D14]">
        <button
          type="button"
          onClick={() => onPlay(video)}
          className="block w-full h-full cursor-pointer"
          aria-label={`Play ${video.title}`}
        >
          <img
            src={video.thumbnail}
            alt={video.title}
            loading="lazy"
            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent opacity-75 group-hover:opacity-95 transition-opacity"
          />
          <span
            aria-hidden="true"
            className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
          >
            <span className="w-12 h-12 rounded-full brand-gradient flex items-center justify-center text-white shadow-xl scale-90 group-hover:scale-100 transition-transform">
              <Play className="w-5 h-5 fill-current ml-0.5" />
            </span>
          </span>
        </button>

        {/* Top-left badges */}
        <div className="absolute top-2 left-2 flex flex-wrap items-center gap-1 pointer-events-none max-w-[78%]">
          {video.episodeNumber ? (
            <span className="px-2 py-0.5 rounded-md brand-gradient text-[10px] font-extrabold uppercase tracking-wider text-white shadow">
              Ep {video.episodeNumber}
            </span>
          ) : video.orientation === 'vertical' || video.isShort ? (
            <span className="px-2 py-0.5 rounded-md bg-[#EC4899]/90 text-[10px] font-extrabold uppercase tracking-wider text-white">
              9:16
            </span>
          ) : video.durationSeconds >= 240 ? (
            <span className="px-2 py-0.5 rounded-md bg-[#8B5CF6]/90 text-[10px] font-extrabold uppercase tracking-wider text-white">
              Movie
            </span>
          ) : null}

          {video.aiVerified === true && !compact && (
            <span className="hidden sm:inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-black/70 backdrop-blur-sm border border-[#A78BFA]/35 text-[9px] font-bold text-[#DDD6FE]">
              <Sparkles className="w-2.5 h-2.5 text-[#EC4899]" aria-hidden="true" />
              AI
            </span>
          )}

          {!video.embeddable && (
            <span className="px-2 py-0.5 rounded-md bg-amber-500/90 text-[10px] font-bold text-black">
              External
            </span>
          )}
        </div>

        {/* Quick Favorite toggle */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            void toggleFavorite(video);
          }}
          aria-pressed={saved}
          aria-label={saved ? `Remove ${video.title} from favorites` : `Save ${video.title} to favorites`}
          className={`absolute top-2 right-2 inline-flex items-center justify-center w-8 h-8 rounded-full backdrop-blur-md border transition cursor-pointer ${
            saved
              ? 'bg-[#EC4899]/90 border-[#EC4899] text-white'
              : 'bg-black/55 border-white/15 text-white/90 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 hover:bg-black/80'
          }`}
        >
          <Heart className={`w-4 h-4 ${saved ? 'fill-current' : ''}`} />
        </button>

        {/* Duration pill */}
        {video.duration && (
          <span className="absolute bottom-2 right-2 px-1.5 py-0.5 rounded-md bg-black/85 backdrop-blur-sm text-[11px] font-bold text-white tabular-nums pointer-events-none">
            {video.duration}
          </span>
        )}

        {/* Continue watching progress bar */}
        {typeof progressPercent === 'number' && progressPercent > 0 && (
          <div className="absolute bottom-0 inset-x-0 h-1 bg-white/20">
            <div
              className="h-full brand-gradient"
              style={{ width: `${Math.min(100, Math.max(4, progressPercent))}%` }}
            />
          </div>
        )}
      </div>

      {/* Metadata */}
      <div className={`flex-1 flex flex-col ${compact ? 'p-2.5' : 'p-3.5'}`}>
        <button type="button" onClick={() => onPlay(video)} className="text-left cursor-pointer">
          <h3
            className={`font-display font-bold text-white leading-snug line-clamp-2 group-hover:text-[#E9D5FF] transition-colors ${
              compact ? 'text-xs sm:text-sm' : 'text-[13px] sm:text-[15px]'
            }`}
          >
            {video.title}
          </h3>
        </button>

        <div className="mt-1.5 flex items-center gap-1 text-xs text-slate-300 min-w-0">
          <span className="truncate">{video.channelTitle}</span>
          {video.aiVerified === true && (
            <CheckCircle2 className="w-3.5 h-3.5 text-[#A78BFA] shrink-0" aria-hidden="true" />
          )}
        </div>

        <div className="mt-auto pt-2 flex items-center justify-between gap-2 text-[11px] text-slate-400">
          <span
            className="truncate"
            title={video.publishedAt ? formatExactDate(video.publishedAt) : undefined}
          >
            {[
              video.viewCount !== null ? formatViewCount(video.viewCount) : null,
              dateLabel || null,
            ]
              .filter(Boolean)
              .join(' · ') || providerName}
          </span>
          <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-slate-300 bg-white/[0.06] px-2 py-0.5 rounded-full shrink-0">
            {providerName === 'YouTube' && (
              <Youtube className="w-3 h-3 text-rose-400" aria-hidden="true" />
            )}
            {providerName}
          </span>
        </div>

        {!compact && (
          <div className="hidden sm:flex mt-2 pt-2 border-t border-white/[0.05] items-center justify-between gap-2 text-[10px]">
            <span className="px-2 py-0.5 rounded-md bg-[#8B5CF6]/15 text-[#D8B4FE] font-semibold truncate">
              {video.aiLabel || video.categoryName}
            </span>
            <a
              href={sourceUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-slate-400 hover:text-white transition shrink-0"
              aria-label={`Open ${video.title} on ${providerName}`}
            >
              Source ↗
            </a>
          </div>
        )}
      </div>
    </article>
  );
}

export function VideoCardSkeleton() {
  return (
    <div
      aria-hidden="true"
      className="rounded-2xl bg-[#111520] border border-white/[0.05] overflow-hidden"
    >
      <div className="aspect-video w-full skeleton-pulse" />
      <div className="p-3.5 space-y-2.5">
        <div className="h-4 w-11/12 rounded-md skeleton-pulse" />
        <div className="h-4 w-7/12 rounded-md skeleton-pulse" />
        <div className="h-3 w-1/2 rounded-md skeleton-pulse" />
        <div className="h-3 w-2/3 rounded-md skeleton-pulse" />
      </div>
    </div>
  );
}
