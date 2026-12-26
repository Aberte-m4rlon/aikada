import { useState } from 'react';
import {
  CheckCircle2,
  Download,
  Heart,
  History,
  LogIn,
  LogOut,
  ShieldCheck,
  Sparkles,
  User,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { AppView, CategoryConfig } from '../types';

interface ProfileViewProps {
  categories: CategoryConfig[];
  isInstalled: boolean;
  onInstallClick: () => void;
  onNavigate: (view: AppView) => void;
}

export function ProfileView({
  categories,
  isInstalled,
  onInstallClick,
  onNavigate,
}: ProfileViewProps) {
  const {
    user,
    profile,
    isAdmin,
    favorites,
    history,
    preferences,
    updatePreferences,
    updateDisplayName,
    signOut,
    setAuthDialogOpen,
    pushToast,
  } = useApp();

  const [nameDraft, setNameDraft] = useState(profile?.display_name || '');
  const [savingName, setSavingName] = useState(false);

  const togglePreferredCategory = (slug: string) => {
    const exists = preferences.preferred_categories.includes(slug);
    const next = exists
      ? preferences.preferred_categories.filter((s) => s !== slug)
      : [...preferences.preferred_categories, slug];
    void updatePreferences({ preferred_categories: next });
    pushToast('Preferences saved', 'success');
  };

  const handleSaveName = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingName(true);
    await updateDisplayName(nameDraft);
    setSavingName(false);
  };

  const genreCounts = new Map<string, number>();
  for (const h of history) {
    const g = h.video.categoryName;
    if (g) genreCounts.set(g, (genreCounts.get(g) || 0) + 1);
  }
  const topGenre =
    Array.from(genreCounts.entries()).sort((a, b) => b[1] - a[1])[0]?.[0] || 'Pinoy AI Drama';

  const initials = (profile?.display_name || user?.email || 'G').slice(0, 1).toUpperCase();

  return (
    <div className="max-w-3xl space-y-6">
      {/* Header Profile Card */}
      <section className="rounded-3xl bg-gradient-to-br from-[#171D28] via-[#131826] to-[#231630] border border-white/[0.08] p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center gap-5 shadow-xl">
        <div className="w-20 h-20 rounded-3xl brand-gradient flex items-center justify-center text-3xl font-display font-extrabold text-white brand-glow shrink-0">
          {initials}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-display font-extrabold text-2xl text-white truncate">
              {user ? profile?.display_name || user.email?.split('@')[0] : 'Guest Viewer'}
            </h1>
            {isAdmin && (
              <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/35 text-[11px] font-bold text-emerald-300">
                Admin
              </span>
            )}
          </div>
          <p className="mt-1 text-sm text-slate-400 truncate">
            {user ? user.email : 'Sign in to back up Favorites, History & Preferences to Supabase.'}
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            {user ? (
              <button
                type="button"
                onClick={() => void signOut()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white/10 hover:bg-white/15 text-xs font-bold text-white cursor-pointer"
              >
                <LogOut className="w-4 h-4" /> Sign Out
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setAuthDialogOpen(true)}
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full brand-gradient text-xs font-bold text-white brand-glow cursor-pointer"
              >
                <LogIn className="w-4 h-4" /> Sign In / Sign Up
              </button>
            )}
            <button
              type="button"
              onClick={() => onNavigate('admin')}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#171D28] border border-white/10 hover:border-[#EC4899]/50 text-xs font-bold text-slate-200 cursor-pointer"
            >
              <ShieldCheck className="w-4 h-4 text-[#EC4899]" /> Admin Settings
            </button>
          </div>
        </div>
      </section>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-3">
        <div className="rounded-2xl bg-[#171D28] border border-white/[0.06] p-4 text-center">
          <Heart className="mx-auto w-5 h-5 text-[#EC4899] mb-1.5" aria-hidden="true" />
          <p className="font-display font-extrabold text-xl text-white">{favorites.length}</p>
          <p className="text-[11px] text-slate-400">Favorites</p>
        </div>
        <div className="rounded-2xl bg-[#171D28] border border-white/[0.06] p-4 text-center">
          <History className="mx-auto w-5 h-5 text-[#A78BFA] mb-1.5" aria-hidden="true" />
          <p className="font-display font-extrabold text-xl text-white">{history.length}</p>
          <p className="text-[11px] text-slate-400">Watched</p>
        </div>
        <div className="rounded-2xl bg-[#171D28] border border-white/[0.06] p-4 text-center">
          <Sparkles className="mx-auto w-5 h-5 text-amber-300 mb-1.5" aria-hidden="true" />
          <p className="font-display font-bold text-sm text-white truncate px-1">{topGenre}</p>
          <p className="text-[11px] text-slate-400">Top Genre</p>
        </div>
      </div>

      {/* Edit Display Name */}
      {user && (
        <form
          onSubmit={handleSaveName}
          className="rounded-3xl bg-[#111622] border border-white/[0.07] p-5 space-y-3"
        >
          <h2 className="flex items-center gap-2 font-display font-bold text-base text-white">
            <User className="w-4 h-4 text-[#A78BFA]" /> Display Name
          </h2>
          <div className="flex flex-col sm:flex-row gap-2.5">
            <label htmlFor="profile-display-name" className="visually-hidden">
              Display name
            </label>
            <input
              id="profile-display-name"
              type="text"
              value={nameDraft}
              onChange={(e) => setNameDraft(e.target.value)}
              placeholder={profile?.display_name || 'Your display name'}
              className="flex-1 h-10 px-3.5 rounded-xl bg-[#171D28] border border-white/10 text-sm text-white"
            />
            <button
              type="submit"
              disabled={savingName || !nameDraft.trim()}
              className="px-5 h-10 rounded-full brand-gradient text-xs font-bold text-white disabled:opacity-50 cursor-pointer"
            >
              {savingName ? 'Saving...' : 'Save Name'}
            </button>
          </div>
        </form>
      )}

      {/* Content & Playback Preferences */}
      <section className="rounded-3xl bg-[#111622] border border-white/[0.07] p-5 sm:p-6 space-y-5">
        <h2 className="font-display font-bold text-lg text-white">Saved Preferences</h2>

        <div className="space-y-2.5">
          <p className="text-xs font-semibold text-slate-300">
            Preferred AI Genres (shapes your Recommended row)
          </p>
          <div className="flex flex-wrap gap-2">
            {categories
              .filter((c) => !c.is_shorts && c.slug !== 'trending-dramas')
              .map((cat) => {
                const active = preferences.preferred_categories.includes(cat.slug);
                return (
                  <button
                    key={cat.slug}
                    type="button"
                    aria-pressed={active}
                    onClick={() => togglePreferredCategory(cat.slug)}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border transition cursor-pointer ${
                      active
                        ? 'brand-gradient border-transparent text-white'
                        : 'bg-[#171D28] border-white/10 text-slate-300 hover:text-white'
                    }`}
                  >
                    {cat.name}
                  </button>
                );
              })}
          </div>
        </div>

        <div className="space-y-3 pt-2 border-t border-white/[0.06]">
          <label className="flex items-center justify-between gap-4 cursor-pointer">
            <div>
              <p className="text-sm font-semibold text-white">Autoplay next related video</p>
              <p className="text-xs text-slate-400">Automatically queue the next story when playback ends.</p>
            </div>
            <input
              type="checkbox"
              checked={preferences.autoplay_next}
              onChange={(e) => void updatePreferences({ autoplay_next: e.target.checked })}
              className="w-5 h-5 accent-[#8B5CF6] rounded cursor-pointer"
            />
          </label>

          <label className="flex items-center justify-between gap-4 cursor-pointer">
            <div>
              <p className="text-sm font-semibold text-white">Start Shorts muted</p>
              <p className="text-xs text-slate-400">Helpful when browsing vertical videos in public.</p>
            </div>
            <input
              type="checkbox"
              checked={preferences.prefer_shorts_muted}
              onChange={(e) => void updatePreferences({ prefer_shorts_muted: e.target.checked })}
              className="w-5 h-5 accent-[#8B5CF6] rounded cursor-pointer"
            />
          </label>
        </div>
      </section>

      {/* PWA Install Card */}
      <section className="rounded-3xl bg-[#171D28] border border-[#8B5CF6]/25 p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display font-bold text-base text-white">AIKADA Android & Desktop App</h2>
          <p className="mt-1 text-xs sm:text-sm text-slate-400">
            {isInstalled
              ? 'Installed in standalone mode with offline app shell caching.'
              : 'Install AIKADA for fullscreen playback, quick shortcuts, and home screen access.'}
          </p>
        </div>
        {isInstalled ? (
          <span className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-emerald-500/15 border border-emerald-400/30 text-emerald-300 text-xs font-bold shrink-0">
            <CheckCircle2 className="w-4 h-4" /> Installed
          </span>
        ) : (
          <button
            type="button"
            onClick={onInstallClick}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full brand-gradient text-white text-xs sm:text-sm font-bold shrink-0 cursor-pointer"
          >
            <Download className="w-4 h-4" /> Install App
          </button>
        )}
      </section>
    </div>
  );
}
