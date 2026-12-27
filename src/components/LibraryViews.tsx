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
  recommendedVideos: VideoItem[];
  onPlay: (video: VideoItem, queue?: VideoItem[]) => void;
  onOpenDetails?: (video: VideoItem) => void;
  onExplore: () => void;
}

type LibraryTab = 'all' | 'continue' | 'favorites' | 'history';

export function LibraryViews({
  recommendedVideos,
  onPlay,
  onOpenDetails,
  onExplore,
}: LibraryViewProps) {
  const { favorites, history, removeHistoryItem, clearHistory, user, setAuthDialogOpen } = useApp();
  const [confirmDialogEl, setConfirmDialogEl] = useState<HTMLDialogElement | null>(null);
  const [tab, setTab] = useState<LibraryTab>('all');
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

  const tabs: { id: LibraryTab; label: string; count: number }[] = [
    { id: 'all', label: 'All', count: favorites.length + history.length },
    { id: 'continue', label: 'Continue Watching', count: continueWatching.length },
    { id: 'favorites', label: 'Favorites', count: favorites.length },
    { id: 'history', label: 'Watch History', count: history.length },
  ];

  return (
    <div className="space-y-7">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2.5 font-display font-extrabold text-2xl sm:text-3xl text-white">
            <Bookmark className="w-7 h-7 text-[#FE2C55]" aria-hidden="true" />
            Library
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-zinc-400">
            {user
              ? 'Synced securely with your Supabase account.'
              : 'Saved locally. Sign in to sync Favorites & History across devices.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!user && (
            <button
              type="button"
              onClick={() => setAuthDialogOpen(true, 'signin')}
              className="px-4 py-2 rounded-full bg-[#FE2C55]/18 border border-[#FE2C55]/45 text-xs font-bold text-[#FF8DA1] hover:bg-[#FE2C55]/30 transition cursor-pointer"
            >
              Sign In to Sync
            </button>
          )}
          {history.length > 0 && (
            <button
              type="button"
              onClick={openClearConfirm}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#1D1D24] border border-white/10 text-xs font-bold text-[#FF8DA1] hover:bg-[#FE2C55]/15 transition cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Clear History
            </button>
          )}
        </div>
      </div>

      {/* Segmented Underline Tabs */}
      <div
        role="tablist"
        aria-label="Library sections"
        className="flex items-center gap-2 overflow-x-auto no-scrollbar border-b border-white/[0.08]"
      >
        {tabs.map((t) => {
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTab(t.id)}
              className={`shrink-0 inline-flex items-center gap-1.5 px-3 py-2.5 text-xs sm:text-sm font-bold whitespace-nowrap transition cursor-pointer ${
                active ? 'pine-tab-active text-white' : 'text-zinc-400 hover:text-white'
              }`}
            >
              {t.label}
              <span className="text-[11px] opacity-70 tabular-nums">{t.count}</span>
            </button>
          );
        })}
      </div>

      {/* Continue Watching */}
      {(tab === 'all' || tab === 'continue') && (
        <section className="space-y-4">
          <h2 className="flex items-center gap-2 font-display font-bold text-lg text-white">
            <Clock className="w-5 h-5 text-[#FE2C55]" aria-hidden="true" />
            Continue Watching
          </h2>
          {continueWatching.length === 0 ? (
            <div className="rounded-3xl bg-[#141419] border border-white/[0.06] p-8 text-center">
              <p className="text-sm font-semibold text-white">Nothing paused right now</p>
              <p className="text-xs text-zinc-400 mt-1">
                Start watching any drama and we&apos;ll remember your spot.
              </p>
            </div>
          ) : (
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
                    onPlay={(v) => onPlay(v, continueWatching.map((c) => c.video))}
                    onOpenDetails={onOpenDetails}
                    progressPercent={pct}
                  />
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Favorites */}
      {(tab === 'all' || tab === 'favorites') && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="flex items-center gap-2 font-display font-bold text-lg text-white">
              <Heart className="w-5 h-5 text-[#FE2C55]" aria-hidden="true" />
              Saved Dramas ({favorites.length})
            </h2>
            {favCategories.length > 1 && (
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                <button
                  type="button"
                  onClick={() => setFavFilter('all')}
                  className={`px-3 py-1 rounded-full text-xs font-semibold cursor-pointer ${
                    favFilter === 'all' ? 'brand-gradient text-white' : 'bg-[#1D1D24] text-zinc-300'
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
                      favFilter === cat ? 'brand-gradient text-white' : 'bg-[#1D1D24] text-zinc-300'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            )}
          </div>

          {visibleFavorites.length === 0 ? (
            <div className="rounded-3xl bg-[#141419] border border-white/[0.06] p-10 text-center">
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
                  onPlay={(v) => onPlay(v, visibleFavorites.map((f) => f.video))}
                  onOpenDetails={onOpenDetails}
                />
              ))}
            </div>
          )}
        </section>
      )}

      {/* Watch History */}
      {(tab === 'all' || tab === 'history') && (
        <section className="space-y-4">
          <h2 className="flex items-center gap-2 font-display font-bold text-lg text-white">
            <History className="w-5 h-5 text-[#FF6B5B]" aria-hidden="true" />
            Recently Watched ({history.length})
          </h2>

          {history.length === 0 ? (
            <div className="rounded-3xl bg-[#141419] border border-white/[0.06] p-10 text-center">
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
                    className="flex items-center gap-3 sm:gap-4 p-2.5 rounded-2xl bg-[#141419] border border-white/[0.06] hover:border-[#FE2C55]/40 transition"
                  >
                    <button
                      type="button"
                      onClick={() => onPlay(entry.video, history.map((h) => h.video))}
                      className="relative w-28 sm:w-40 aspect-video rounded-xl overflow-hidden bg-black shrink-0 cursor-pointer group"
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
                        onClick={() =>
                          onOpenDetails ? onOpenDetails(entry.video) : onPlay(entry.video)
                        }
                        className="text-left cursor-pointer"
                      >
                        <h3 className="font-display font-bold text-sm sm:text-base text-white line-clamp-2 hover:text-[#FF8DA1]">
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
                      className="p-2 rounded-full text-zinc-400 hover:text-[#FE2C55] hover:bg-[#FE2C55]/10 transition cursor-pointer shrink-0"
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

      {/* Recommended */}
      {recommendedVideos.length > 0 && (
        <section className="space-y-4">
          <h2 className="flex items-center gap-2 font-display font-bold text-lg text-white">
            <Sparkles className="w-5 h-5 text-[#FE2C55]" aria-hidden="true" />
            Recommended Dramas
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-3.5 sm:gap-4">
            {recommendedVideos.slice(0, 5).map((video) => (
              <VideoCard
                key={video.id}
                video={video}
                variant="poster"
                onPlay={(v) => onPlay(v, recommendedVideos)}
                onOpenDetails={onOpenDetails}
              />
            ))}
          </div>
        </section>
      )}

      {/* Native Confirm Clear History Dialog */}
      <dialog
        ref={setConfirmDialogEl}
        closedby="any"
        aria-labelledby="clear-history-title"
        className="w-[min(92vw,380px)]"
      >
        <div className="dialog-surface rounded-3xl bg-[#141419] border border-white/10 p-6 shadow-2xl">
          <h2 id="clear-history-title" className="font-display font-bold text-lg text-white">
            Clear watch history?
          </h2>
          <p className="mt-2 text-sm text-zinc-400">
            This removes all {history.length} watched dramas and resume timestamps from your history.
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
              className="px-4 py-2 rounded-full bg-[#FE2C55] text-sm font-bold text-white hover:bg-[#FF3F66] cursor-pointer"
            >
              Clear All
            </button>
          </div>
        </div>
      </dialog>
    </div>
  );
}
