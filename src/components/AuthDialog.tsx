import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { AuthForm } from './AuthView';

export function AuthDialog() {
  const { authDialogOpen, authMode, setAuthMode, setAuthDialogOpen } = useApp();
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (authDialogOpen) {
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [authDialogOpen]);

  return (
    <dialog
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      closedby="any"
      aria-label="Account sign in"
      onClose={() => setAuthDialogOpen(false)}
      className="w-[min(94vw,440px)]"
    >
      <div className="dialog-surface relative rounded-3xl bg-[#141419] border border-white/10 p-6 sm:p-7 shadow-2xl">
        <button
          type="button"
          onClick={() => setAuthDialogOpen(false)}
          aria-label="Close sign in dialog"
          className="absolute top-4 right-4 w-9 h-9 rounded-full bg-white/[0.07] hover:bg-white/[0.15] text-zinc-200 flex items-center justify-center cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        <AuthForm
          mode={authMode}
          onModeChange={setAuthMode}
          onSuccess={() => setAuthDialogOpen(false)}
          embedded
        />
      </div>
    </dialog>
  );
}
