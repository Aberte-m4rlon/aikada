import { useId, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Mail,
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
  const [username, setUsername] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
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
      setError('Enter a valid email address.');
      return;
    }

    if (mode === 'forgot') {
      setBusy(true);
      const res = await resetPassword(email.trim());
      setBusy(false);
      if (res.error) setError(res.error);
      else setInfo('Password reset link sent. Please check your inbox.');
      return;
    }

    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    if (mode === 'signup') {
      if (!displayName.trim()) {
        setError('Please enter your display name.');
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
        const res = await signUp(
          email.trim(),
          password,
          displayName.trim(),
          username.trim()
        );
        if (res.error) setError(res.error);
        else if (res.needsConfirmation) {
          setInfo('Account created! Check your email inbox to confirm your account before signing in.');
        } else {
          onSuccess?.();
        }
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="text-center space-y-2">
        <div className="flex justify-center">
          <BrandLogo />
        </div>
        <h1 className="font-display font-extrabold text-xl sm:text-2xl text-white">
          {mode === 'signin'
            ? 'Welcome back'
            : mode === 'signup'
              ? 'Create your AIKADA account'
              : 'Reset your password'}
        </h1>
        <p className="text-xs sm:text-sm text-zinc-400">
          {mode === 'signin'
            ? 'Sign in to sync saved dramas, watch history, likes & follows.'
            : mode === 'signup'
              ? 'Build your personal AI short-drama watchlist across devices.'
              : 'Enter your account email and we will send a recovery link.'}
        </p>
      </div>

      {/* Mode Switch Tabs */}
      {mode !== 'forgot' && (
        <div
          role="tablist"
          aria-label="Authentication mode"
          className="grid grid-cols-2 p-1 rounded-full bg-[#0B0B0E] border border-white/[0.08]"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'signin'}
            onClick={() => switchMode('signin')}
            className={`py-2 rounded-full text-xs font-bold transition cursor-pointer ${
              mode === 'signin' ? 'brand-gradient text-white' : 'text-zinc-400 hover:text-white'
            }`}
          >
            Log In
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'signup'}
            onClick={() => switchMode('signup')}
            className={`py-2 rounded-full text-xs font-bold transition cursor-pointer ${
              mode === 'signup' ? 'brand-gradient text-white' : 'text-zinc-400 hover:text-white'
            }`}
          >
            Sign Up
          </button>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl bg-[#FE2C55]/15 border border-[#FE2C55]/45 p-3 text-xs text-[#FF99AC]"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#FE2C55]" />
          <span>{error}</span>
        </div>
      )}

      {info && (
        <div
          role="status"
          className="flex items-start gap-2 rounded-xl bg-emerald-500/15 border border-emerald-400/35 p-3 text-xs text-emerald-200"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-400" />
          <span>{info}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-3.5" noValidate>
        {mode === 'signup' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="field-group">
              <label htmlFor={`${baseId}-name`} className="block text-xs font-semibold text-zinc-300 mb-1">
                Display Name
              </label>
              <input
                id={`${baseId}-name`}
                type="text"
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="e.g. Carlo Santos"
                autoComplete="name"
                className="w-full h-11 px-3.5 rounded-xl bg-[#1D1D24] border border-white/10 text-sm text-white placeholder:text-zinc-500"
              />
              <span className="form-error-msg">Display name is required.</span>
            </div>

            <div className="field-group">
              <label htmlFor={`${baseId}-handle`} className="block text-xs font-semibold text-zinc-300 mb-1">
                Username (optional)
              </label>
              <input
                id={`${baseId}-handle`}
                type="text"
                pattern="[a-zA-Z0-9._-]{2,32}"
                value={username}
                onChange={(e) => setUsername(e.target.value.replace(/^@/, ''))}
                placeholder="e.g. carlo_ai"
                autoComplete="username"
                className="w-full h-11 px-3.5 rounded-xl bg-[#1D1D24] border border-white/10 text-sm text-white placeholder:text-zinc-500"
              />
              <span className="form-error-msg">Use 2–32 letters, numbers, ., _, or -.</span>
            </div>
          </div>
        )}

        <div className="field-group">
          <label htmlFor={`${baseId}-email`} className="block text-xs font-semibold text-zinc-300 mb-1">
            Email Address
          </label>
          <input
            id={`${baseId}-email`}
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            autoComplete="email"
            className="w-full h-11 px-3.5 rounded-xl bg-[#1D1D24] border border-white/10 text-sm text-white placeholder:text-zinc-500"
          />
          <span className="form-error-msg">Enter a valid email address.</span>
        </div>

        {mode !== 'forgot' && (
          <div className="field-group">
            <div className="flex items-center justify-between gap-2 mb-1">
              <label htmlFor={`${baseId}-password`} className="text-xs font-semibold text-zinc-300">
                Password
              </label>
              {mode === 'signin' && (
                <button
                  type="button"
                  onClick={() => switchMode('forgot')}
                  className="text-[11px] font-semibold text-[#FF6B85] hover:underline cursor-pointer"
                >
                  Forgot password?
                </button>
              )}
            </div>
            {/* Hint placed above input per Modern Web Guidance */}
            {mode === 'signup' && (
              <p id={`${baseId}-pw-hint`} className="text-[11px] text-zinc-400 mb-1.5">
                Use at least 6 characters for your password.
              </p>
            )}
            <div className="relative">
              <input
                id={`${baseId}-password`}
                type={showPass ? 'text' : 'password'}
                required
                minLength={6}
                aria-describedby={mode === 'signup' ? `${baseId}-pw-hint` : undefined}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                className="w-full h-11 pl-3.5 pr-11 rounded-xl bg-[#1D1D24] border border-white/10 text-sm text-white placeholder:text-zinc-500"
              />
              <button
                type="button"
                onClick={() => setShowPass((v) => !v)}
                aria-label={showPass ? 'Hide password' : 'Show password'}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 text-zinc-400 hover:text-white cursor-pointer"
              >
                {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            <span className="form-error-msg">Password must be at least 6 characters.</span>
          </div>
        )}

        {mode === 'signup' && (
          <div className="field-group">
            <label htmlFor={`${baseId}-confirm`} className="block text-xs font-semibold text-zinc-300 mb-1">
              Confirm Password
            </label>
            <div className="relative">
              <input
                id={`${baseId}-confirm`}
                type={showConfirm ? 'text' : 'password'}
                required
                minLength={6}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter password"
                autoComplete="new-password"
                className="w-full h-11 pl-3.5 pr-11 rounded-xl bg-[#1D1D24] border border-white/10 text-sm text-white placeholder:text-zinc-500"
              />
              <button
                type="button"
                onClick={() => setShowConfirm((v) => !v)}
                aria-label={showConfirm ? 'Hide confirm password' : 'Show confirm password'}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 text-zinc-400 hover:text-white cursor-pointer"
              >
                {showConfirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            <span className="form-error-msg">Please confirm your password.</span>
          </div>
        )}

        <button
          type="submit"
          disabled={busy}
          className="w-full h-11 rounded-full brand-gradient text-white text-sm font-extrabold brand-glow hover:brightness-110 transition disabled:opacity-55 flex items-center justify-center gap-2 cursor-pointer"
        >
          {busy && <Loader2 className="w-4 h-4 animate-spin" />}
          {mode === 'signin' ? (
            'Log In'
          ) : mode === 'signup' ? (
            'Create Account'
          ) : (
            <>
              <Mail className="w-4 h-4" /> Send Reset Link
            </>
          )}
        </button>
      </form>

      {mode === 'forgot' && (
        <button
          type="button"
          onClick={() => switchMode('signin')}
          className="w-full py-2 text-xs font-bold text-zinc-300 hover:text-white inline-flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Back to Log In
        </button>
      )}

      {onGuestContinue && !embedded && (
        <div className="pt-2 border-t border-white/[0.08] text-center">
          <button
            type="button"
            onClick={onGuestContinue}
            className="text-xs font-semibold text-zinc-400 hover:text-white cursor-pointer"
          >
            Continue browsing as Guest →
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
    <div className="min-h-dvh w-full bg-[#0B0B0E] pine-ambient flex items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-md rounded-3xl bg-[#141419] border border-white/[0.09] p-6 sm:p-8 shadow-2xl">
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
