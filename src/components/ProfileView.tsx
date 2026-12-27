import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Download,
  KeyRound,
  LogOut,
  Settings,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { AppView, CategoryConfig, VideoItem } from '../types';
import { VideoCard } from './VideoCard';

interface ProfileViewProps {
  categories: CategoryConfig[];
  isInstalled: boolean;
  onInstallClick: () => void;
  onNavigate: (view: AppView) => void;
  onPlay: (video: VideoItem, queue?: VideoItem[]) => void;
  onOpenDetails: (video: VideoItem) => void;
}

type ProfileTab = 'saved' | 'history' | 'liked' | 'following';

export function ProfileView({
  categories,
  isInstalled,
  onInstallClick,
  onNavigate,
  onPlay,
  onOpenDetails,
}: ProfileViewProps) {
  const {
    user,
    profile,
    isAdmin,
    favorites,
    history,
    likes,
    follows,
    toggleFollowCreator,
    preferences,
    updatePreferences,
    updateProfileDetails,
    resetPassword,
    signOut,
    setAuthDialogOpen,
    pushToast,
  } = useApp();

  const [tab, setTab] = useState<ProfileTab>('saved');
  const [settingsOpen, setSettingsOpen] = useState(false);

  const [nameDraft, setNameDraft] = useState(profile?.display_name || '');
  const [usernameDraft, setUsernameDraft] = useState(profile?.username || '');
  const [savingProfile, setSavingProfile] = useState(false);
  const [sendingReset, setSendingReset] = useState(false);

  useEffect(() => {
    setNameDraft(profile?.display_name || '');
    setUsernameDraft(profile?.username || '');
  }, [profile?.display_name, profile?.username]);

  const togglePreferredCategory = (slug: string) => {
    const exists = preferences.preferred_categories.includes(slug);
    const next = exists
      ? preferences.preferred_categories.filter((s) => s !== slug)
      : [...preferences.preferred_categories, slug];
    void updatePreferences({ preferred_categories: next });
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    const res = await updateProfileDetails({
      display_name: nameDraft,
      username: usernameDraft,
    });
    setSavingProfile(false);
    if (res.error) pushToast(res.error, 'error');
  };

  const handleResetPassword = async () => {
    if (!user?.email) return;
    setSendingReset(true);
    const res = await resetPassword(user.email);
    setSendingReset(false);
    if (res.error) pushToast(res.error, 'error');
    else pushToast(`Reset email sent`, 'success');
  };

  const displayName = user
    ? profile?.display_name || user.email?.split('@')[0] || 'Viewer'
    : 'Guest';
  const handle = user
    ? `@${profile?.username || user.email?.split('@')[0] || 'viewer'}`
    : '@guest';
  const initials = displayName.slice(0, 1).toUpperCase();

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Minimal Top Bar: Handle + Settings Gear */}
      <div className="flex items-center justify-between">
        <span className="font-display font-bold text-sm text-zinc-400">{handle}</span>
        <button
          type="button"
          onClick={() => setSettingsOpen((v) => !v)}
          aria-pressed={settingsOpen}
          aria-label="Settings"
          className="w-10 h-10 rounded-full bg-white/[0.06] hover:bg-white/[0.12] text-zinc-200 flex items-center justify-center cursor-pointer"
        >
          {settingsOpen ? <X className="w-4 h-4" /> : <Settings className="w-4 h-4" />}
        </button>
      </div>

      {/* Centered Avatar Header */}
      <section className="flex flex-col items-center text-center py-2">
        <div className="w-20 h-20 rounded-full bg-gradient-to-br from-[#FE2C55] to-[#FF6B5B] p-[2.5px]">
          {profile?.avatar_url ? (
            <img
              src={profile.avatar_url}
              alt={displayName}
              className="w-full h-full rounded-full object-cover bg-[#0B0B0E]"
            />
          ) : (
            <div className="w-full h-full rounded-full bg-[#0B0B0E] flex items-center justify-center text-2xl font-display font-extrabold text-white">
              {initials}
            </div>
          )}
        </div>

        <h1 className="mt-3 font-display font-extrabold text-xl text-white flex items-center gap-2">
          {displayName}
          {isAdmin && (
            <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-[10px] font-bold text-emerald-300">
              Admin
            </span>
          )}
        </h1>

        <div className="mt-4 flex items-center gap-6 sm:gap-8">
          <div>
            <p className="font-display font-extrabold text-lg text-white tabular-nums">{follows.length}</p>
            <p className="text-[11px] text-zinc-400">Following</p>
          </div>
          <div>
            <p className="font-display font-extrabold text-lg text-white tabular-nums">{favorites.length}</p>
            <p className="text-[11px] text-zinc-400">Saved</p>
          </div>
          <div>
            <p className="font-display font-extrabold text-lg text-white tabular-nums">{likes.length}</p>
            <p className="text-[11px] text-zinc-400">Liked</p>
          </div>
          <div>
            <p className="font-display font-extrabold text-lg text-white tabular-nums">{history.length}</p>
            <p className="text-[11px] text-zinc-400">Watched</p>
          </div>
        </div>

        {!user && (
          <button
            type="button"
            onClick={() => setAuthDialogOpen(true, 'signin')}
            className="mt-5 min-h-[42px] px-7 py-2.5 rounded-full bg-[#FE2C55] hover:bg-[#FF3F66] text-xs font-extrabold text-white cursor-pointer"
          >
            Sign In
          </button>
        )}
      </section>

      {/* Settings Drawer Panel (opened by gear icon) */}
      {settingsOpen && (
        <section className="rounded-2xl bg-[#141419] border border-white/[0.08] p-5 space-y-5">
          {user && (
            <form onSubmit={handleSaveProfile} className="space-y-3 pb-4 border-b border-white/[0.06]">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  aria-label="Display name"
                  value={nameDraft}
                  onChange={(e) => setNameDraft(e.target.value)}
                  placeholder="Display name"
                  className="h-10 px-3.5 rounded-xl bg-[#1D1D24] border border-white/10 text-sm text-white"
                />
                <input
                  type="text"
                  aria-label="Username"
                  value={usernameDraft}
                  onChange={(e) => setUsernameDraft(e.target.value)}
                  placeholder="Username"
                  className="h-10 px-3.5 rounded-xl bg-[#1D1D24] border border-white/10 text-sm text-white"
                />
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="submit"
                  disabled={savingProfile}
                  className="px-4 py-2 rounded-full bg-[#FE2C55] text-xs font-bold text-white cursor-pointer"
                >
                  Save
                </button>
                <button
                  type="button"
                  disabled={sendingReset}
                  onClick={() => void handleResetPassword()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#1D1D24] text-xs font-semibold text-zinc-200 cursor-pointer"
                >
                  <KeyRound className="w-3.5 h-3.5" /> Reset Password
                </button>
              </div>
            </form>
          )}

          <div className="space-y-2">
            <p className="text-xs font-semibold text-zinc-400">Genres</p>
            <div className="flex flex-wrap gap-1.5">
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
                      className={`px-3 py-1 rounded-full text-xs font-semibold cursor-pointer ${
                        active ? 'bg-[#FE2C55] text-white' : 'bg-[#1D1D24] text-zinc-300'
                      }`}
                    >
                      {cat.name}
                    </button>
                  );
                })}
            </div>
          </div>

          <div className="space-y-2.5 pt-2 border-t border-white/[0.06] text-sm">
            <label className="flex items-center justify-between cursor-pointer">
              <span className="text-zinc-200">Autoplay next</span>
              <input
                type="checkbox"
                checked={preferences.autoplay_next}
                onChange={(e) => void updatePreferences({ autoplay_next: e.target.checked })}
                className="w-4 h-4 accent-[#FE2C55]"
              />
            </label>
            <label className="flex items-center justify-between cursor-pointer">
              <span className="text-zinc-200">Start muted</span>
              <input
                type="checkbox"
                checked={preferences.prefer_shorts_muted}
                onChange={(e) => void updatePreferences({ prefer_shorts_muted: e.target.checked })}
                className="w-4 h-4 accent-[#FE2C55]"
              />
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-white/[0.06]">
            {isInstalled ? (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-500/15 text-emerald-300 text-xs font-bold">
                <CheckCircle2 className="w-3.5 h-3.5" /> App Installed
              </span>
            ) : (
              <button
                type="button"
                onClick={onInstallClick}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#1D1D24] text-xs font-bold text-white cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" /> Install App
              </button>
            )}
            <button
              type="button"
              onClick={() => onNavigate('admin')}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#1D1D24] text-xs font-bold text-zinc-200 cursor-pointer"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-[#FE2C55]" /> Admin
            </button>
            {user && (
              <button
                type="button"
                onClick={() => void signOut()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#FE2C55]/15 text-xs font-bold text-[#FF8DA1] cursor-pointer ml-auto"
              >
                <LogOut className="w-3.5 h-3.5" /> Sign Out
              </button>
            )}
          </div>
        </section>
      )}

      {/* Clean 4 Tabs */}
      <div role="tablist" aria-label="Collections" className="flex border-b border-white/[0.07]">
        {(
          [
            { id: 'saved', label: 'My List' },
            { id: 'history', label: 'History' },
            { id: 'liked', label: 'Liked' },
            { id: 'following', label: 'Following' },
          ] as const
        ).map(({ id, label }) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            onClick={() => setTab(id)}
            className={`flex-1 py-2.5 text-xs sm:text-sm font-bold transition cursor-pointer ${
              tab === id ? 'pine-tab-active text-white' : 'text-zinc-500 hover:text-white'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'saved' &&
        (favorites.length === 0 ? (
          <EmptyState text="No saved dramas yet" onAction={() => onNavigate('discover')} />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
            {favorites.map((e) => (
              <VideoCard
                key={e.videoId}
                video={e.video}
                variant={e.video.orientation === 'vertical' ? 'poster' : 'landscape'}
                onPlay={(v) => onPlay(v, favorites.map((f) => f.video))}
                onOpenDetails={onOpenDetails}
              />
            ))}
          </div>
        ))}

      {tab === 'history' &&
        (history.length === 0 ? (
          <EmptyState text="No watch history yet" onAction={() => onNavigate('home')} />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
            {history.map((e) => (
              <VideoCard
                key={e.videoId}
                video={e.video}
                variant={e.video.orientation === 'vertical' ? 'poster' : 'landscape'}
                onPlay={(v) => onPlay(v, history.map((h) => h.video))}
                onOpenDetails={onOpenDetails}
                progressPercent={
                  e.durationSeconds > 0 ? Math.round((e.progressSeconds / e.durationSeconds) * 100) : 0
                }
              />
            ))}
          </div>
        ))}

      {tab === 'liked' &&
        (likes.length === 0 ? (
          <EmptyState text="No liked dramas yet" onAction={() => onNavigate('home')} />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
            {likes.map((e) => (
              <VideoCard
                key={e.videoId}
                video={e.video}
                variant={e.video.orientation === 'vertical' ? 'poster' : 'landscape'}
                onPlay={(v) => onPlay(v, likes.map((l) => l.video))}
                onOpenDetails={onOpenDetails}
              />
            ))}
          </div>
        ))}

      {tab === 'following' &&
        (follows.length === 0 ? (
          <EmptyState text="Not following any creators yet" onAction={() => onNavigate('home')} />
        ) : (
          <ul className="space-y-2">
            {follows.map((f) => (
              <li
                key={f.creatorKey}
                className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-[#141419] border border-white/[0.06]"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    aria-hidden="true"
                    className="w-10 h-10 rounded-full brand-gradient text-white text-sm font-display font-extrabold flex items-center justify-center shrink-0"
                  >
                    {(f.creatorName || 'C').charAt(0).toUpperCase()}
                  </span>
                  <span className="text-sm font-bold text-white truncate">{f.creatorName}</span>
                </div>
                <button
                  type="button"
                  onClick={() => void toggleFollowCreator(f.creatorName, f.sampleVideo)}
                  className="min-h-[36px] px-4 py-1.5 rounded-full bg-[#1D1D24] hover:bg-[#262630] text-xs font-semibold text-zinc-200 cursor-pointer shrink-0"
                >
                  Following
                </button>
              </li>
            ))}
          </ul>
        ))}
    </div>
  );
}

function EmptyState({ text, onAction }: { text: string; onAction: () => void }) {
  return (
    <div className="py-14 text-center space-y-3">
      <p className="text-sm text-zinc-400">{text}</p>
      <button
        type="button"
        onClick={onAction}
        className="px-5 py-2 rounded-full bg-[#FE2C55] text-white text-xs font-bold cursor-pointer"
      >
        Explore
      </button>
    </div>
  );
}
