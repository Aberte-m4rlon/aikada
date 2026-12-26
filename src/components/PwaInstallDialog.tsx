import { useEffect, useState } from 'react';
import { MoreVertical, Share, Smartphone, X } from 'lucide-react';
import { BrandLogo } from './BrandLogo';

interface PwaInstallDialogProps {
  open: boolean;
  onClose: () => void;
}

export function PwaInstallDialog({ open, onClose }: PwaInstallDialogProps) {
  const [dialogEl, setDialogEl] = useState<HTMLDialogElement | null>(null);

  useEffect(() => {
    if (!dialogEl) return;
    if (open) {
      if (!dialogEl.open) dialogEl.showModal();
    } else if (dialogEl.open) {
      dialogEl.close();
    }
  }, [open, dialogEl]);

  return (
    <dialog
      ref={setDialogEl}
      closedby="any"
      aria-labelledby="pwa-dialog-title"
      onClose={() => {
        if (dialogEl) dialogEl.returnValue = '';
        onClose();
      }}
      className="w-[min(94vw,440px)]"
    >
      <div className="dialog-surface rounded-3xl bg-[#111622] border border-white/10 p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <BrandLogo compact />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close install instructions"
            className="p-2 rounded-full hover:bg-white/10 text-slate-300 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <h1 id="pwa-dialog-title" className="mt-4 font-display font-extrabold text-xl text-white">
          Install AIKADA App
        </h1>
        <p className="mt-1.5 text-sm text-slate-400">
          Add AIKADA to your home screen for fullscreen playback, quick Shorts access, and an offline app shell.
        </p>

        <div className="mt-5 space-y-3">
          <div className="rounded-2xl bg-[#171D28] border border-white/[0.06] p-4 flex gap-3">
            <Smartphone className="w-5 h-5 text-[#A78BFA] shrink-0 mt-0.5" />
            <div className="text-xs sm:text-sm text-slate-300 space-y-1">
              <p className="font-bold text-white">Android (Chrome / Edge)</p>
              <p>
                Tap the browser menu <MoreVertical className="inline w-3.5 h-3.5" /> and choose{' '}
                <strong className="text-white">“Install app”</strong> or{' '}
                <strong className="text-white">“Add to Home screen”</strong>.
              </p>
            </div>
          </div>

          <div className="rounded-2xl bg-[#171D28] border border-white/[0.06] p-4 flex gap-3">
            <Share className="w-5 h-5 text-[#EC4899] shrink-0 mt-0.5" />
            <div className="text-xs sm:text-sm text-slate-300 space-y-1">
              <p className="font-bold text-white">iPhone / iPad (Safari)</p>
              <p>
                Tap <strong className="text-white">Share</strong> in Safari, scroll down, and tap{' '}
                <strong className="text-white">“Add to Home Screen”</strong>.
              </p>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="mt-6 w-full h-11 rounded-full brand-gradient text-white text-sm font-bold cursor-pointer"
        >
          Got it
        </button>
      </div>
    </dialog>
  );
}
