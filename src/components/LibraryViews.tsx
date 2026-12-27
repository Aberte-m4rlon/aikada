import { useState } from 'react';
import { useApp } from '../context/AppContext';
import type { VideoItem } from '../types';
import { VideoCard } from './VideoCard';

interface LibraryViewProps {
  onPlay: (video: VideoItem, queue?: VideoItem[]) => void;
  onOpenDetails?: (video: VideoItem) => void;
  onExplore: () => void;
}

type LibraryTab = 'continue' | 'saved' | 'history';

export function LibraryViews({ onPlay, onOpenDetails, onExplore }: LibraryViewProps) {
  const { favorites, history, clearHistory } = useApp();
  const [confirmDialogEl, setConfirmDialogEl] = useState<HTMLDialogElement | null>(null);
  const [tab, setTab] = useState<LibraryTab>('continue');

  const continueWatching = history.filter(
    (h) => h.progressSeconds > 5 && (h.durationSeconds === 0 || h.progressSeconds < h.durationSeconds - 20)
  );

  return (
    <div className="max-w-5xl mx-auto space-y-5">
      <div className="flex items-center justify-between gap-3">
        <h1 className="font-display font-extrabold text-2xl text-white">Library</h1>
        {tab === 'history' && history.length > 0 && (
          <button
            type="button"
            onClick={() => confirmDialogEl?.showModal()}
            className="text-xs font-bold text-[#FF8DA1] hover:text-white cursor-pointer"
          >
            Clear
          </button>
        )}
      </div>

      <div role="tablist" aria-label="Library" className="flex gap-5 border-b border-white/[0.07]">
        {(
          [
            { id: 'continue', label: 'Continue' },
            { id: 'saved', label: 'Saved' },
            { id: 'history', label: 'History' },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={`py-2.5 text-sm font-bold cursor-pointer ${
              tab === t.id ? 'pine-tab-active text-white' : 'text-zinc-400 hover:text-white'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'continue' &&
        (continueWatching.length === 0 ? (
          <EmptyLib text="Nothing paused right now" onExplore={onExplore} />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {continueWatching.map((item) => (
              <VideoCard
                key={item.videoId}
                video={item.video}
                variant="landscape"
                onPlay={(v) => onPlay(v, continueWatching.map((c) => c.video))}
                onOpenDetails={onOpenDetails}
                progressPercent={
                  item.durationSeconds > 0
                    ? Math.round((item.progressSeconds / item.durationSeconds) * 100)
                    : 15
                }
              />
            ))}
          </div>
        ))}

      {tab === 'saved' &&
        (favorites.length === 0 ? (
          <EmptyLib text="No saved dramas yet" onExplore={onExplore} />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {favorites.map((entry) => (
              <VideoCard
                key={entry.videoId}
                video={entry.video}
                variant={entry.video.orientation === 'vertical' ? 'poster' : 'landscape'}
                onPlay={(v) => onPlay(v, favorites.map((f) => f.video))}
                onOpenDetails={onOpenDetails}
              />
            ))}
          </div>
        ))}

      {tab === 'history' &&
        (history.length === 0 ? (
          <EmptyLib text="No watch history yet" onExplore={onExplore} />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {history.map((entry) => (
              <VideoCard
                key={entry.videoId}
                video={entry.video}
                variant={entry.video.orientation === 'vertical' ? 'poster' : 'landscape'}
                onPlay={(v) => onPlay(v, history.map((h) => h.video))}
                onOpenDetails={onOpenDetails}
                progressPercent={
                  entry.durationSeconds > 0
                    ? Math.round((entry.progressSeconds / entry.durationSeconds) * 100)
                    : 0
                }
              />
            ))}
          </div>
        ))}

      <dialog
        ref={setConfirmDialogEl}
        role="dialog"
        aria-modal="true"
        closedby="any"
        aria-labelledby="clear-history-title"
        className="w-[min(92vw,340px)]"
      >
        <div className="dialog-surface rounded-2xl bg-[#141419] border border-white/10 p-5 shadow-2xl">
          <h2 id="clear-history-title" className="font-display font-bold text-base text-white">
            Clear watch history?
          </h2>
          <div className="mt-4 flex justify-end gap-2">
            <button
              type="button"
              autoFocus
              onClick={() => confirmDialogEl?.close()}
              className="px-4 py-1.5 rounded-full bg-white/10 text-xs font-semibold text-white cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                void clearHistory();
                confirmDialogEl?.close();
              }}
              className="px-4 py-1.5 rounded-full bg-[#FE2C55] text-xs font-bold text-white cursor-pointer"
            >
              Clear
            </button>
          </div>
        </div>
      </dialog>
    </div>
  );
}

function EmptyLib({ text, onExplore }: { text: string; onExplore: () => void }) {
  return (
    <div className="py-16 text-center space-y-3">
      <p className="text-sm text-zinc-400">{text}</p>
      <button
        type="button"
        onClick={onExplore}
        className="px-5 py-2 rounded-full bg-[#FE2C55] text-white text-xs font-bold cursor-pointer"
      >
        Explore Dramas
      </button>
    </div>
  );
}
