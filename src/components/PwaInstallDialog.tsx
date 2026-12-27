import { useEffect, useRef } from 'react';
import { Download, Share, Smartphone, X } from 'lucide-react';

interface PwaInstallDialogProps {
  open: boolean;
  canPrompt: boolean;
  onPrompt: () => void;
  onClose: () => void;
}

export function PwaInstallDialog({
  open,
  canPrompt,
  onPrompt,
  onClose,
}: PwaInstallDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open) {
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      closedby="any"
      aria-labelledby="pwa-install-title"
      onClose={onClose}
      className="w-[min(92vw,420px)]"
    >
      <div className="dialog-surface relative rounded-3xl bg-[#141419] border border-white/10 p-6 shadow-2xl space-y-4">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close install dialog"
          className="absolute top-4 right-4 w-8 h-8 rounded-full bg-white/[0.07] hover:bg-white/[0.15] text-zinc-200 flex items-center justify-center cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="w-12 h-12 rounded-2xl brand-gradient flex items-center justify-center text-white brand-glow">
          <Smartphone className="w-6 h-6" />
        </div>

        <div>
          <h2 id="pwa-install-title" className="font-display font-extrabold text-xl text-white">
            Install AIKADA App
          </h2>
          <p className="mt-1 text-xs sm:text-sm text-zinc-400">
            Watch AI short dramas fullscreen directly from your home screen with offline shell caching.
          </p>
        </div>

        {canPrompt ? (
          <button
            type="button"
            onClick={() => {
              onPrompt();
              onClose();
            }}
            className="w-full py-3 rounded-full brand-gradient text-sm font-extrabold text-white brand-glow flex items-center justify-center gap-2 cursor-pointer"
          >
            <Download className="w-4 h-4" /> Install Now
          </button>
        ) : (
          <div className="rounded-2xl bg-[#0B0B0E] border border-white/[0.08] p-4 space-y-2 text-xs text-zinc-300">
            <p className="font-bold text-white">How to install manually:</p>
            <p>
              <strong>Android (Chrome):</strong> Tap the menu (⋮) and select{' '}
              <em>Install app</em> or <em>Add to Home screen</em>.
            </p>
            <p className="flex items-center gap-1.5">
              <strong>iPhone/iPad (Safari):</strong> Tap <Share className="w-3.5 h-3.5 text-[#FE2C55]" />{' '}
              then <em>Add to Home Screen</em>.
            </p>
          </div>
        )}
      </div>
    </dialog>
  );
}
