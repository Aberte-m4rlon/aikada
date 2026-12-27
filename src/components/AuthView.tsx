import { useId, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { AuthMode } from '../types';
import { BrandLogo } from './BrandLogo';

interface AuthFormProps {
  mode: AuthMode;
  onModeChange: (mode: AuthMode) => void;
  onSuccess?: () => void;
  onGuestContinue?: () => void;
  embedded?: boolean;
}

export function AuthForm({
  mode,
  onModeChange,
  onSuccess,
  onGuestContinue,
  embedded = false,
}: AuthFormProps) {
  const { signIn, signUp, resetPassword } = useApp();
  const baseId = useId();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const switchMode = (next: AuthMode) => {
    setError(null);
    setInfo(null);
    onModeChange(next);
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    setInfo(null);

    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Enter a valid email.');
      return;
    }

    if (mode === 'forgot') {
      setBusy(true);
      const res = await resetPassword(email.trim());
      setBusy(false);
      if (res.error) setError(res.error);
      else setInfo('Reset link sent to your email.');
      return;
    }

    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    if (mode === 'signup') {
      if (!displayName.trim()) {
        setError('Enter your name.');
        return;
      }
      if (password !== confirmPassword) {
        setError('Passwords do not match.');
        return;
      }
    }

    setBusy(true);
    try {
      if (mode === 'signin') {
        const res = await signIn(email.trim(), password);
        if (res.error) setError(res.error);
        else onSuccess?.();
      } else {
        const res = await signUp(email.trim(), password, displayName.trim());
        if (res.error) setError(res.error);
        else if (res.needsConfirmation) setInfo('Check your email to confirm your account.');
        else onSuccess?.();
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col items-center gap-3 text-center">
        <BrandLogo />
        <h1 className="font-display font-extrabold text-xl text-white">
          {mode === 'signin' ? 'Log in' : mode === 'signup' ? 'Sign up' : 'Reset password'}
        </h1>
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-xl bg-[#FE2C55]/15 border border-[#FE2C55]/40 p-3 text-xs text-[#FF99AC]"
        >
          <AlertCircle className="w-4 h-4 shrink-0 text-[#FE2C55]" />
          <span>{error}</span>
        </div>
      )}

      {info && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-xl bg-emerald-500/15 border border-emerald-400/35 p-3 text-xs text-emerald-200"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
          <span>{info}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-3.5" noValidate>
        {mode === 'signup' && (
          <div className="field-group">
            <label htmlFor={`${baseId}-name`} className="block text-xs font-semibold text-zinc-300 mb-1.5">
              Name
            </label>
            <input
              id={`${baseId}-name`}
              type="text"
              required
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="Your name"
              autoComplete="name"
              className="w-full h-11 px-4 rounded-xl bg-[#1D1D24] border border-white/10 text-sm text-white placeholder:text-zinc-500"
            />
            <span className="form-error-msg">Name is required.</span>
          </div>
        )}

        <div className="field-group">
          <label htmlFor={`${baseId}-email`} className="block text-xs font-semibold text-zinc-300 mb-1.5">
            Email
          </label>
          <input
            id={`${baseId}-email`}
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            autoComplete="email"
            className="w-full h-11 px-4 rounded-xl bg-[#1D1D24] border border-white/10 text-sm text-white placeholder:text-zinc-500"
          />
          <span className="form-error-msg">Enter a valid email.</span>
        </div>

        {mode !== 'forgot' && (
          <div className="field-group">
            <label htmlFor={`${baseId}-password`} className="block text-xs font-semibold text-zinc-300 mb-1.5">
              Password
            </label>
            <div className="relative">
              <input
                id={`${baseId}-password`}
                type={showPass ? 'text' : 'password'}
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 6 characters"
                autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                className="w-full h-11 pl-4 pr-11 rounded-xl bg-[#1D1D24] border border-white/10 text-sm text-white placeholder:text-zinc-500"
              />
              <button
                type="button"
                onClick={() => setShowPass((v) => !v)}
                aria-label={showPass ? 'Hide password' : 'Show password'}
                className="absolute right-1.5 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full flex items-center justify-center text-zinc-300 hover:text-white cursor-pointer"
              >
                {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            <span className="form-error-msg">Minimum 6 characters.</span>
          </div>
        )}

        {mode === 'signup' && (
          <div className="field-group">
            <label htmlFor={`${baseId}-confirm`} className="block text-xs font-semibold text-zinc-300 mb-1.5">
              Confirm password
            </label>
            <div className="relative">
              <input
                id={`${baseId}-confirm`}
                type={showPass ? 'text' : 'password'}
                required
                minLength={6}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter password"
                autoComplete="new-password"
                className="w-full h-11 pl-4 pr-11 rounded-xl bg-[#1D1D24] border border-white/10 text-sm text-white placeholder:text-zinc-500"
              />
              <button
                type="button"
                onClick={() => setShowPass((v) => !v)}
                aria-label={showPass ? 'Hide confirm password' : 'Show confirm password'}
                className="absolute right-1.5 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full flex items-center justify-center text-zinc-300 hover:text-white cursor-pointer"
              >
                {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            <span className="form-error-msg">Confirm your password.</span>
          </div>
        )}

        <button
          type="submit"
          disabled={busy}
          className="w-full h-11 rounded-full bg-[#FE2C55] hover:bg-[#FF3F66] text-white text-sm font-bold disabled:opacity-55 flex items-center justify-center gap-2 cursor-pointer"
        >
          {busy && <Loader2 className="w-4 h-4 animate-spin" />}
          {mode === 'signin' ? 'Log in' : mode === 'signup' ? 'Sign up' : 'Send link'}
        </button>
      </form>

      <div className="flex flex-wrap items-center justify-center gap-4 text-xs text-zinc-300">
        {mode === 'signin' ? (
          <>
            <button
              type="button"
              onClick={() => switchMode('forgot')}
              className="text-zinc-300 hover:text-white cursor-pointer"
            >
              Forgot password?
            </button>
            <button
              type="button"
              onClick={() => switchMode('signup')}
              className="font-bold text-[#FE2C55] hover:underline cursor-pointer"
            >
              Sign up
            </button>
          </>
        ) : (
          <button
            type="button"
            onClick={() => switchMode('signin')}
            className="font-bold text-[#FE2C55] hover:underline cursor-pointer"
          >
            Back to Log in
          </button>
        )}
      </div>

      {onGuestContinue && !embedded && (
        <div className="pt-2 text-center">
          <button
            type="button"
            onClick={onGuestContinue}
            className="text-xs font-medium text-zinc-300 hover:text-white cursor-pointer"
          >
            Continue as guest
          </button>
        </div>
      )}
    </div>
  );
}

interface AuthViewProps {
  onSuccess: () => void;
  onGuestContinue: () => void;
}

export function AuthView({ onSuccess, onGuestContinue }: AuthViewProps) {
  const { authMode, setAuthMode } = useApp();
  return (
    <div className="min-h-dvh w-full bg-[#0B0B0E] flex items-center justify-center p-4">
      <div className="w-full max-w-sm rounded-3xl bg-[#141419] border border-white/[0.08] p-6 sm:p-7 shadow-2xl">
        <AuthForm
          mode={authMode}
          onModeChange={setAuthMode}
          onSuccess={onSuccess}
          onGuestContinue={onGuestContinue}
        />
      </div>
    </div>
  );
}
