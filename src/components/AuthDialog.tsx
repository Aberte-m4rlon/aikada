import { useEffect, useState } from 'react';
import { Loader2, Mail, Shield, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { BrandLogo } from './BrandLogo';

export function AuthDialog() {
  const { authDialogOpen, setAuthDialogOpen, signIn, signUp } = useApp();
  const [dialogEl, setDialogEl] = useState<HTMLDialogElement | null>(null);
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!dialogEl) return;
    if (authDialogOpen) {
      if (!dialogEl.open) dialogEl.showModal();
    } else if (dialogEl.open) {
      dialogEl.close();
    }
  }, [authDialogOpen, dialogEl]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setBusy(true);

    try {
      if (mode === 'signin') {
        const res = await signIn(email.trim(), password);
        if (res.error) setError(res.error);
        else setAuthDialogOpen(false);
      } else {
        const res = await signUp(email.trim(), password, displayName.trim());
        if (res.error) setError(res.error);
        else if (res.needsConfirmation) {
          setNotice('Check your email to confirm your account, then sign in.');
        } else {
          setAuthDialogOpen(false);
        }
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <dialog
      ref={setDialogEl}
      closedby="any"
      aria-labelledby="auth-dialog-title"
      onClose={() => {
        if (dialogEl) dialogEl.returnValue = '';
        setAuthDialogOpen(false);
      }}
      className="w-[min(94vw,430px)]"
    >
      <div className="dialog-surface rounded-3xl bg-[#111622] border border-white/10 p-6 sm:p-7 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <BrandLogo compact />
          <button
            type="button"
            onClick={() => setAuthDialogOpen(false)}
            aria-label="Close sign in dialog"
            className="p-2 rounded-full hover:bg-white/10 text-slate-300 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <h1 id="auth-dialog-title" className="mt-5 font-display font-extrabold text-xl text-white">
          {mode === 'signin' ? 'Sign in to AIKADA' : 'Create your AIKADA account'}
        </h1>
        <p className="mt-1 text-xs sm:text-sm text-slate-400">
          Sync your favorites, watch history, continue watching progress, and saved preferences via Supabase.
        </p>

        <form onSubmit={handleSubmit} className="mt-5 space-y-3.5">
          {mode === 'signup' && (
            <div>
              <label htmlFor="auth-name" className="block text-xs font-semibold text-slate-300 mb-1.5">
                Display Name
              </label>
              <input
                id="auth-name"
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="e.g. Juan Dela Cruz"
                className="w-full h-11 px-3.5 rounded-xl bg-[#171D28] border border-white/10 text-sm text-white placeholder:text-slate-500 focus:border-[#8B5CF6]"
              />
            </div>
          )}

          <div>
            <label htmlFor="auth-email" className="block text-xs font-semibold text-slate-300 mb-1.5">
              Email address
            </label>
            <input
              id="auth-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full h-11 px-3.5 rounded-xl bg-[#171D28] border border-white/10 text-sm text-white placeholder:text-slate-500 focus:border-[#8B5CF6]"
            />
          </div>

          <div>
            <label htmlFor="auth-password" className="block text-xs font-semibold text-slate-300 mb-1.5">
              Password
            </label>
            <input
              id="auth-password"
              type="password"
              required
              minLength={6}
              autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 6 characters"
              className="w-full h-11 px-3.5 rounded-xl bg-[#171D28] border border-white/10 text-sm text-white placeholder:text-slate-500 focus:border-[#8B5CF6]"
            />
          </div>

          {error && (
            <p role="alert" className="rounded-xl bg-rose-500/15 border border-rose-400/30 px-3 py-2 text-xs text-rose-200">
              {error}
            </p>
          )}
          {notice && (
            <p role="status" className="rounded-xl bg-emerald-500/15 border border-emerald-400/30 px-3 py-2 text-xs text-emerald-200 flex items-start gap-2">
              <Mail className="w-4 h-4 shrink-0 mt-0.5" />
              {notice}
            </p>
          )}

          <button
            type="submit"
            disabled={busy}
            className="w-full h-11 rounded-full brand-gradient text-white text-sm font-bold brand-glow hover:brightness-110 transition disabled:opacity-60 inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            {busy && <Loader2 className="w-4 h-4 animate-spin" />}
            {mode === 'signin' ? 'Sign In' : 'Create Account'}
          </button>
        </form>

        <div className="mt-5 pt-4 border-t border-white/[0.08] flex items-center justify-between text-xs">
          <span className="text-slate-400">
            {mode === 'signin' ? 'New to AIKADA?' : 'Already have an account?'}
          </span>
          <button
            type="button"
            onClick={() => {
              setMode(mode === 'signin' ? 'signup' : 'signin');
              setError(null);
              setNotice(null);
            }}
            className="font-bold text-[#C4B5FD] hover:text-white cursor-pointer"
          >
            {mode === 'signin' ? 'Create Account' : 'Sign In'}
          </button>
        </div>

        <p className="mt-3 flex items-center justify-center gap-1.5 text-[11px] text-slate-500">
          <Shield className="w-3.5 h-3.5" aria-hidden="true" />
          You can also browse, search, and save locally as a guest.
        </p>
      </div>
    </dialog>
  );
}
