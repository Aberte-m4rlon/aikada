import { useState } from 'react';
import {
  Bookmark,
  Clock,
  Heart,
  History,
  Play,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { formatDurationSeconds, formatRelativeDate } from '../lib/format';
import type { VideoItem } from '../types';
import { VideoCard } from './VideoCard';

interface LibraryViewProps {
  mode: 'library' | 'history' | 'favorites';
  recommendedVideos: VideoItem[];
  onPlay: (video: VideoItem) => void;
  onOpenDetails?: (video: VideoItem) => void;
  onExplore: () => void;
}

export function LibraryViews({
  mode,
  recommendedVideos,
  onPlay,
  onOpenDetails,
  onExplore,
}: LibraryViewProps) {
  const { favorites, history, removeHistoryItem, clearHistory, user, setAuthDialogOpen } = useApp();
  const [confirmDialogEl, setConfirmDialogEl] = useState<HTMLDialogElement | null>(null);
  const [favFilter, setFavFilter] = useState<string>('all');

  const continueWatching = history.filter(
    (h) => h.progressSeconds > 5 && (h.durationSeconds === 0 || h.progressSeconds < h.durationSeconds - 20)
  );

  const favCategories = Array.from(
    new Set(favorites.map((f) => f.video.categoryName).filter(Boolean))
  );
  const visibleFavorites =
    favFilter === 'all'
      ? favorites
      : favorites.filter((f) => f.video.categoryName === favFilter);

  const openClearConfirm = () => confirmDialogEl?.showModal();
  const closeClearConfirm = () => confirmDialogEl?.close();

  const headerIcon =
    mode === 'favorites' ? (
      <Heart className="w-7 h-7 text-[#F43F5E]" aria-hidden="true" />
    ) : mode === 'history' ? (
      <History className="w-7 h-7 text-[#F97316]" aria-hidden="true" />
    ) : (
      <Bookmark className="w-7 h-7 text-[#FB7185]" aria-hidden="true" />
    );

  const title =
    mode === 'favorites'
      ? 'Your Favorites'
      : mode === 'history'
        ? 'Watch History'
        : 'Your Library';

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2.5 font-display font-extrabold text-2xl sm:text-3xl text-white">
            {headerIcon}
            {title}
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-zinc-400">
            {user
              ? 'Synced securely with your Supabase account.'
              : 'Saved on this device. Sign in to sync Favorites and History across devices.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!user && (
            <button
              type="button"
              onClick={() => setAuthDialogOpen(true)}
              className="px-4 py-2 rounded-full bg-[#E50914]/20 border border-[#E50914]/45 text-xs font-bold text-[#FECDD3] hover:bg-[#E50914]/35 transition cursor-pointer"
            >
              Sign In to Sync
            </button>
          )}
          {(mode === 'history' || mode === 'library') && history.length > 0 && (
            <button
              type="button"
              onClick={openClearConfirm}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-rose-500/15 border border-rose-400/30 text-xs font-bold text-rose-200 hover:bg-rose-500/25 transition cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Clear History
            </button>
          )}
        </div>
      </div>

      {/* Continue Watching */}
      {(mode === 'library' || mode === 'history') && continueWatching.length > 0 && (
        <section className="space-y-4">
          <h2 className="flex items-center gap-2 font-display font-bold text-lg text-white">
            <Clock className="w-5 h-5 text-[#F43F5E]" aria-hidden="true" />
            Continue Watching
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5 sm:gap-4">
            {continueWatching.slice(0, 8).map((item) => {
              const pct =
                item.durationSeconds > 0
                  ? Math.round((item.progressSeconds / item.durationSeconds) * 100)
                  : 15;
              return (
                <VideoCard
                  key={item.videoId}
                  video={item.video}
                  variant="landscape"
                  onPlay={onPlay}
                  onOpenDetails={onOpenDetails}
                  progressPercent={pct}
                />
              );
            })}
          </div>
        </section>
      )}

      {/* Favorites Section */}
      {(mode === 'favorites' || mode === 'library') && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="flex items-center gap-2 font-display font-bold text-lg text-white">
              <Heart className="w-5 h-5 text-[#E50914]" aria-hidden="true" />
              Saved Dramas ({favorites.length})
            </h2>
            {favCategories.length > 1 && (
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                <button
                  type="button"
                  onClick={() => setFavFilter('all')}
                  className={`px-3 py-1 rounded-full text-xs font-semibold cursor-pointer ${
                    favFilter === 'all'
                      ? 'brand-gradient text-white'
                      : 'bg-[#181A22] text-zinc-300'
                  }`}
                >
                  All
                </button>
                {favCategories.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setFavFilter(cat)}
                    className={`px-3 py-1 rounded-full text-xs font-semibold cursor-pointer whitespace-nowrap ${
                      favFilter === cat
                        ? 'brand-gradient text-white'
                        : 'bg-[#181A22] text-zinc-300'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            )}
          </div>

          {visibleFavorites.length === 0 ? (
            <div className="rounded-3xl bg-[#111218] border border-white/[0.06] p-10 text-center">
              <Heart className="mx-auto w-9 h-9 text-zinc-600 mb-3" />
              <p className="font-display font-bold text-white">No saved dramas yet</p>
              <p className="mt-1 text-xs text-zinc-400">
                Tap the bookmark icon on any AI drama poster to build your personal watchlist.
              </p>
              <button
                type="button"
                onClick={onExplore}
                className="mt-4 px-5 py-2 rounded-full brand-gradient text-white text-xs font-bold cursor-pointer"
              >
                Discover Dramas
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-3.5 sm:gap-4">
              {visibleFavorites.map((entry) => (
                <VideoCard
                  key={entry.videoId}
                  video={entry.video}
                  variant="poster"
                  onPlay={onPlay}
                  onOpenDetails={onOpenDetails}
                />
              ))}
            </div>
          )}
        </section>
      )}

      {/* Chronological History List */}
      {(mode === 'history' || mode === 'library') && (
        <section className="space-y-4">
          <h2 className="flex items-center gap-2 font-display font-bold text-lg text-white">
            <History className="w-5 h-5 text-[#F97316]" aria-hidden="true" />
            Recently Watched ({history.length})
          </h2>

          {history.length === 0 ? (
            <div className="rounded-3xl bg-[#111218] border border-white/[0.06] p-10 text-center">
              <Clock className="mx-auto w-9 h-9 text-zinc-600 mb-3" />
              <p className="font-display font-bold text-white">Your watch history is empty</p>
              <p className="mt-1 text-xs text-zinc-400">
                Dramas you watch appear here with automatic resume timestamps.
              </p>
            </div>
          ) : (
            <ul className="space-y-2.5">
              {history.map((entry) => {
                const pct =
                  entry.durationSeconds > 0
                    ? Math.min(100, Math.round((entry.progressSeconds / entry.durationSeconds) * 100))
                    : 0;
                return (
                  <li
                    key={entry.videoId}
                    className="flex items-center gap-3 sm:gap-4 p-2.5 rounded-2xl bg-[#14151C] border border-white/[0.06] hover:border-[#E50914]/40 transition"
                  >
                    <button
                      type="button"
                      onClick={() => onPlay(entry.video)}
                      className="relative w-28 sm:w-40 aspect-video rounded-xl overflow-hidden bg-[#09090C] shrink-0 cursor-pointer group"
                    >
                      <img
                        src={entry.video.thumbnail}
                        alt={entry.video.title}
                        loading="lazy"
                        className="w-full h-full object-cover"
                      />
                      <span className="absolute inset-0 bg-black/35 flex items-center justify-center opacity-0 group-hover:opacity-100 transition">
                        <Play className="w-6 h-6 text-white fill-current" />
                      </span>
                      {pct > 0 && (
                        <span className="absolute bottom-0 inset-x-0 h-1 bg-white/20">
                          <span className="block h-full brand-gradient" style={{ width: `${pct}%` }} />
                        </span>
                      )}
                    </button>

                    <div className="min-w-0 flex-1">
                      <button
                        type="button"
                        onClick={() => (onOpenDetails ? onOpenDetails(entry.video) : onPlay(entry.video))}
                        className="text-left cursor-pointer"
                      >
                        <h3 className="font-display font-bold text-sm sm:text-base text-white line-clamp-2 hover:text-[#FDA4AF]">
                          {entry.video.title}
                        </h3>
                      </button>
                      <p className="mt-1 text-xs text-zinc-400 truncate">
                        {entry.video.channelTitle} · {entry.video.categoryName}
                      </p>
                      <p className="mt-1 text-[11px] text-zinc-500">
                        Watched {formatRelativeDate(entry.lastWatchedAt)}
                        {entry.progressSeconds > 5 && (
                          <> · Stopped at {formatDurationSeconds(entry.progressSeconds)}</>
                        )}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => void removeHistoryItem(entry.videoId)}
                      aria-label={`Remove ${entry.video.title} from history`}
                      className="p-2 rounded-full text-zinc-400 hover:text-rose-300 hover:bg-rose-500/10 transition cursor-pointer shrink-0"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}

      {/* Recommended For You */}
      {mode === 'library' && recommendedVideos.length > 0 && (
        <section className="space-y-4">
          <h2 className="flex items-center gap-2 font-display font-bold text-lg text-white">
            <Sparkles className="w-5 h-5 text-[#F43F5E]" aria-hidden="true" />
            Recommended Dramas
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-3.5 sm:gap-4">
            {recommendedVideos.slice(0, 5).map((video) => (
              <VideoCard
                key={video.id}
                video={video}
                variant="poster"
                onPlay={onPlay}
                onOpenDetails={onOpenDetails}
              />
            ))}
          </div>
        </section>
      )}

      {/* Confirm Clear History native dialog */}
      <dialog
        ref={setConfirmDialogEl}
        closedby="any"
        aria-labelledby="clear-history-title"
        className="w-[min(92vw,380px)]"
      >
        <div className="dialog-surface rounded-3xl bg-[#111218] border border-white/10 p-6 shadow-2xl">
          <h1 id="clear-history-title" className="font-display font-bold text-lg text-white">
            Clear watch history?
          </h1>
          <p className="mt-2 text-sm text-slate-400">
            This will remove all {history.length} watched videos and resume timestamps from your history.
          </p>
          <div className="mt-5 flex items-center justify-end gap-2.5">
            <button
              type="button"
              autoFocus
              onClick={closeClearConfirm}
              className="px-4 py-2 rounded-full bg-white/10 text-sm font-semibold text-white hover:bg-white/20 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                void clearHistory();
                closeClearConfirm();
              }}
              className="px-4 py-2 rounded-full bg-rose-500 text-sm font-bold text-white hover:bg-rose-400 cursor-pointer"
            >
              Clear All
            </button>
          </div>
        </div>
      </dialog>
    </div>
  );
}
