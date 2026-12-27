import { useEffect, useId, useRef, useState } from 'react';
import { Film, ListVideo, Play, Sparkles, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { formatCleanTitle, formatViewCount } from '../lib/format';
import type { VideoItem } from '../types';

interface EpisodesSheetProps {
  open: boolean;
  title?: string;
  currentVideo: VideoItem | null;
  episodes: VideoItem[];
  onSelect: (video: VideoItem) => void;
  onClose: () => void;
}

export function EpisodesSheet({
  open,
  title,
  currentVideo,
  episodes,
  onSelect,
  onClose,
}: EpisodesSheetProps) {
  const { getProgress } = useApp();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const headingId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open) {
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [open]);

  const list = episodes.length > 0 ? episodes : currentVideo ? [currentVideo] : [];

  return (
    <dialog
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      closedby="any"
      aria-labelledby={headingId}
      onClose={onClose}
      className="pine-sheet-dialog"
    >
      <div className="pine-sheet flex flex-col w-full h-full max-h-[86dvh] lg:max-h-[100dvh] rounded-t-3xl lg:rounded-none lg:rounded-l-3xl bg-[#141419] border-t lg:border-t-0 lg:border-l border-white/10 shadow-2xl overflow-hidden">
        <div aria-hidden="true" className="lg:hidden flex justify-center pt-2.5 pb-1">
          <span className="w-10 h-1 rounded-full bg-white/20" />
        </div>

        <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-white/[0.08]">
          <div className="min-w-0">
            <h2
              id={headingId}
              className="font-display font-bold text-base text-white flex items-center gap-2"
            >
              <ListVideo className="w-4 h-4 text-[#FE2C55]" aria-hidden="true" />
              <span className="truncate">{title ? formatCleanTitle(title) : 'Episodes'}</span>
            </h2>
            <p className="text-[11px] text-zinc-400 mt-0.5">
              {list.length} {list.length === 1 ? 'Episode' : 'Episodes'} available
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close episodes"
            className="w-10 h-10 rounded-full bg-white/[0.07] hover:bg-white/[0.15] text-zinc-200 flex items-center justify-center transition cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-4 space-y-5 pb-safe">
          {list.length === 0 ? (
            <p className="text-sm text-zinc-400 py-8 text-center">No episodes found for this drama.</p>
          ) : (
            <>
              {/* PineDrama numbered episode selector tile grid */}
              <div>
                <h3 className="text-[11px] font-bold uppercase tracking-wider text-zinc-400 mb-2.5">
                  Select Episode
                </h3>
                <div className="grid grid-cols-5 sm:grid-cols-6 gap-2">
                  {list.map((ep, idx) => {
                    const active = currentVideo?.id === ep.id;
                    const prog = getProgress(ep.id);
                    const watchedPct =
                      prog && prog.durationSeconds > 0
                        ? Math.min(100, (prog.progressSeconds / prog.durationSeconds) * 100)
                        : 0;
                    return (
                      <button
                        key={ep.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => {
                          onSelect(ep);
                          onClose();
                        }}
                        className={`relative h-12 rounded-xl font-display font-extrabold text-sm tabular-nums transition cursor-pointer overflow-hidden border ${
                          active
                            ? 'brand-gradient border-[#FE2C55] text-white brand-glow'
                            : 'bg-[#1D1D24] border-white/[0.07] text-zinc-200 hover:bg-[#262630] hover:text-white'
                        }`}
                      >
                        <span>{ep.episodeNumber || idx + 1}</span>
                        {watchedPct > 3 && !active && (
                          <span
                            aria-hidden="true"
                            className="absolute bottom-0 inset-x-0 h-1 bg-[#FE2C55]/85"
                            style={{ width: `${watchedPct}%` }}
                          />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Detailed episode list */}
              <div className="space-y-2">
                <h3 className="text-[11px] font-bold uppercase tracking-wider text-zinc-400 mb-2">
                  Episode Guide
                </h3>
                {list.map((ep, idx) => {
                  const active = currentVideo?.id === ep.id;
                  const prog = getProgress(ep.id);
                  const pct =
                    prog && prog.durationSeconds > 0
                      ? Math.min(100, (prog.progressSeconds / prog.durationSeconds) * 100)
                      : 0;
                  return (
                    <EpisodeRow
                      key={`row-${ep.id}`}
                      ep={ep}
                      idx={idx}
                      active={active}
                      pct={pct}
                      onPick={() => {
                        onSelect(ep);
                        onClose();
                      }}
                    />
                  );
                })}
              </div>
            </>
          )}
        </div>
      </div>
    </dialog>
  );
}

function EpisodeRow({
  ep,
  idx,
  active,
  pct,
  onPick,
}: {
  ep: VideoItem;
  idx: number;
  active: boolean;
  pct: number;
  onPick: () => void;
}) {
  const [imgFailed, setImgFailed] = useState(false);
  const thumb = ep.thumbnail || ep.thumbnailHigh || '';
  return (
    <button
      type="button"
      onClick={onPick}
      className={`w-full flex items-center gap-3 p-2 rounded-2xl border text-left transition cursor-pointer ${
        active
          ? 'bg-[#FE2C55]/15 border-[#FE2C55]/50'
          : 'bg-[#1D1D24]/70 border-white/[0.06] hover:bg-[#262630]'
      }`}
    >
      <div className="relative w-20 aspect-[16/10] rounded-xl overflow-hidden bg-black shrink-0">
        {imgFailed || !thumb ? (
          <div className="w-full h-full bg-[#1D1D24] flex items-center justify-center">
            <Film className="w-4 h-4 text-[#FE2C55]/70" aria-hidden="true" />
          </div>
        ) : (
          <img
            src={thumb}
            alt=""
            loading="lazy"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover"
          />
        )}
        {active && (
          <span className="absolute inset-0 bg-black/55 flex items-center justify-center">
            <Play className="w-4 h-4 text-[#FE2C55] fill-current" />
          </span>
        )}
        {ep.duration && (
          <span className="absolute bottom-1 right-1 px-1 rounded bg-black/85 text-[9px] font-bold text-white tabular-nums">
            {ep.duration}
          </span>
        )}
        {pct > 2 && (
          <div className="absolute bottom-0 inset-x-0 h-0.5 bg-white/20">
            <div className="h-full bg-[#FE2C55]" style={{ width: `${pct}%` }} />
          </div>
        )}
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-1.5">
          <span className="text-[10px] font-extrabold uppercase tracking-wide text-[#FE2C55]">
            Ep {ep.episodeNumber || idx + 1}
          </span>
          {ep.aiVerified && (
            <Sparkles className="w-3 h-3 text-[#FFB800]" aria-hidden="true" />
          )}
          {active && (
            <span className="text-[10px] font-bold text-white bg-[#FE2C55] px-1.5 py-0.5 rounded-full">
              Playing
            </span>
          )}
        </div>
        <p className="text-xs sm:text-sm font-semibold text-white line-clamp-2 mt-0.5">
          {formatCleanTitle(ep.title)}
        </p>
        <p className="text-[11px] text-zinc-400 mt-0.5 truncate">
          {ep.channelTitle}
          {ep.viewCount !== null ? ` • ${formatViewCount(ep.viewCount)}` : ''}
        </p>
      </div>
    </button>
  );
}
