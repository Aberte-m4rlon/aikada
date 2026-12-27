import { useEffect, useState } from 'react';
import {
  Bookmark,
  CheckCircle2,
  Download,
  Heart,
  History,
  KeyRound,
  LogIn,
  LogOut,
  Settings,
  ShieldCheck,
  User,
  Users,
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
  const [avatarDraft, setAvatarDraft] = useState(profile?.avatar_url || '');
  const [savingProfile, setSavingProfile] = useState(false);
  const [sendingReset, setSendingReset] = useState(false);

  useEffect(() => {
    setNameDraft(profile?.display_name || '');
    setUsernameDraft(profile?.username || '');
    setAvatarDraft(profile?.avatar_url || '');
  }, [profile?.display_name, profile?.username, profile?.avatar_url]);

  const togglePreferredCategory = (slug: string) => {
    const exists = preferences.preferred_categories.includes(slug);
    const next = exists
      ? preferences.preferred_categories.filter((s) => s !== slug)
      : [...preferences.preferred_categories, slug];
    void updatePreferences({ preferred_categories: next });
    pushToast('Preferences saved', 'success');
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    const res = await updateProfileDetails({
      display_name: nameDraft,
      username: usernameDraft,
      avatar_url: avatarDraft,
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
    else pushToast(`Password reset email sent to ${user.email}`, 'success');
  };

  const displayName = user
    ? profile?.display_name || user.email?.split('@')[0] || 'Viewer'
    : 'Guest Viewer';
  const handle = user
    ? `@${profile?.username || user.email?.split('@')[0] || 'viewer'}`
    : '@guest';
  const initials = displayName.slice(0, 1).toUpperCase();

  return (
    <div className="max-w-4xl space-y-6">
      {/* PineDrama Top Bar */}
      <div className="flex items-center justify-between gap-3">
        <span className="font-display font-bold text-sm text-zinc-300 truncate">{handle}</span>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('admin')}
            aria-label="Admin Dashboard"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-full bg-[#1D1D24] hover:bg-[#262630] border border-white/10 text-xs font-bold text-zinc-200 cursor-pointer"
          >
            <ShieldCheck className="w-4 h-4 text-[#FE2C55]" />
            <span className="hidden sm:inline">Admin</span>
          </button>
          <button
            type="button"
            onClick={() => setSettingsOpen((v) => !v)}
            aria-pressed={settingsOpen}
            aria-label="Account and app settings"
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-full border text-xs font-bold cursor-pointer ${
              settingsOpen
                ? 'bg-[#FE2C55] border-[#FE2C55] text-white'
                : 'bg-[#1D1D24] border-white/10 text-zinc-200 hover:bg-[#262630]'
            }`}
          >
            {settingsOpen ? <X className="w-4 h-4" /> : <Settings className="w-4 h-4" />}
            <span className="hidden sm:inline">Settings</span>
          </button>
        </div>
      </div>

      {/* Centered PineDrama / TikTok Avatar Header */}
      <section className="rounded-3xl bg-[#141419] border border-white/[0.08] px-6 py-8 flex flex-col items-center text-center shadow-xl">
        <div className="w-24 h-24 rounded-full bg-gradient-to-br from-[#FE2C55] to-[#FF6B5B] p-[3px] shadow-xl brand-glow">
          {profile?.avatar_url ? (
            <img
              src={profile.avatar_url}
              alt={displayName}
              className="w-full h-full rounded-full object-cover bg-[#0B0B0E]"
            />
          ) : (
            <div className="w-full h-full rounded-full bg-[#0B0B0E] flex items-center justify-center text-3xl font-display font-extrabold text-white">
              {initials}
            </div>
          )}
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
          <h1 className="font-display font-extrabold text-2xl text-white">{displayName}</h1>
          {isAdmin && (
            <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/35 text-[11px] font-bold text-emerald-300">
              Admin
            </span>
          )}
        </div>
        <p className="mt-0.5 text-xs text-zinc-400">
          {user ? `${handle} · ${user.email}` : 'Sign in to sync your saved dramas, likes, follows, and history.'}
        </p>

        {/* Stats Row */}
        <div className="mt-6 grid grid-cols-4 gap-4 sm:gap-8 w-full max-w-md">
          <div>
            <p className="font-display font-extrabold text-xl text-white tabular-nums">{follows.length}</p>
            <p className="text-[11px] text-zinc-400">Following</p>
          </div>
          <div>
            <p className="font-display font-extrabold text-xl text-white tabular-nums">{favorites.length}</p>
            <p className="text-[11px] text-zinc-400">Saved</p>
          </div>
          <div>
            <p className="font-display font-extrabold text-xl text-white tabular-nums">{history.length}</p>
            <p className="text-[11px] text-zinc-400">Watched</p>
          </div>
          <div>
            <p className="font-display font-extrabold text-xl text-white tabular-nums">{likes.length}</p>
            <p className="text-[11px] text-zinc-400">Likes</p>
          </div>
        </div>

        {/* Quick Actions */}
        <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
          {user ? (
            <>
              <button
                type="button"
                onClick={() => setSettingsOpen(true)}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-[#1D1D24] hover:bg-[#262630] border border-white/12 text-xs font-bold text-white cursor-pointer"
              >
                <User className="w-3.5 h-3.5" /> Edit Profile
              </button>
              <button
                type="button"
                onClick={() => onNavigate('library')}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-[#1D1D24] hover:bg-[#262630] border border-white/12 text-xs font-bold text-white cursor-pointer"
              >
                <Bookmark className="w-3.5 h-3.5 text-[#FFB800]" /> Library
              </button>
              <button
                type="button"
                onClick={() => void signOut()}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-[#FE2C55]/12 hover:bg-[#FE2C55]/25 border border-[#FE2C55]/30 text-xs font-bold text-[#FF8DA1] cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" /> Sign Out
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => setAuthDialogOpen(true, 'signin')}
              className="inline-flex items-center gap-2 px-7 py-2.5 rounded-full brand-gradient text-xs sm:text-sm font-extrabold text-white brand-glow cursor-pointer"
            >
              <LogIn className="w-4 h-4" /> Sign In / Sign Up
            </button>
          )}
        </div>
      </section>

      {/* Integrated Settings & Account Management Panel */}
      {settingsOpen && (
        <section className="rounded-3xl bg-[#141419] border border-[#FE2C55]/30 p-5 sm:p-6 space-y-6">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display font-bold text-lg text-white flex items-center gap-2">
              <Settings className="w-5 h-5 text-[#FE2C55]" />
              Account & Playback Settings
            </h2>
            <button
              type="button"
              onClick={() => setSettingsOpen(false)}
              className="text-xs font-semibold text-zinc-400 hover:text-white cursor-pointer"
            >
              Close
            </button>
          </div>

          {user && (
            <form onSubmit={handleSaveProfile} className="space-y-4 pb-5 border-b border-white/[0.08]">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label htmlFor="prof-name" className="block text-xs font-semibold text-zinc-300 mb-1">
                    Display Name
                  </label>
                  <input
                    id="prof-name"
                    type="text"
                    value={nameDraft}
                    onChange={(e) => setNameDraft(e.target.value)}
                    placeholder="Your display name"
                    className="w-full h-10 px-3.5 rounded-xl bg-[#1D1D24] border border-white/10 text-sm text-white"
                  />
                </div>
                <div>
                  <label htmlFor="prof-handle" className="block text-xs font-semibold text-zinc-300 mb-1">
                    Username
                  </label>
                  <input
                    id="prof-handle"
                    type="text"
                    value={usernameDraft}
                    onChange={(e) => setUsernameDraft(e.target.value)}
                    placeholder="yourhandle"
                    className="w-full h-10 px-3.5 rounded-xl bg-[#1D1D24] border border-white/10 text-sm text-white"
                  />
                </div>
              </div>
              <div>
                <label htmlFor="prof-avatar" className="block text-xs font-semibold text-zinc-300 mb-1">
                  Avatar URL (optional)
                </label>
                <input
                  id="prof-avatar"
                  type="url"
                  value={avatarDraft}
                  onChange={(e) => setAvatarDraft(e.target.value)}
                  placeholder="https://..."
                  className="w-full h-10 px-3.5 rounded-xl bg-[#1D1D24] border border-white/10 text-sm text-white"
                />
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="submit"
                  disabled={savingProfile}
                  className="px-5 py-2 rounded-full brand-gradient text-xs font-bold text-white disabled:opacity-50 cursor-pointer"
                >
                  {savingProfile ? 'Saving...' : 'Save Profile'}
                </button>
                <button
                  type="button"
                  disabled={sendingReset}
                  onClick={() => void handleResetPassword()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#1D1D24] border border-white/10 text-xs font-semibold text-zinc-200 hover:bg-[#262630] cursor-pointer"
                >
                  <KeyRound className="w-3.5 h-3.5 text-[#FE2C55]" />
                  {sendingReset ? 'Sending...' : 'Reset Password'}
                </button>
              </div>
            </form>
          )}

          {/* Preferred Genres */}
          <div className="space-y-2.5">
            <p className="text-xs font-semibold text-zinc-300">
              Preferred AI Genres (personalizes your Recommended feed)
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
                          : 'bg-[#1D1D24] border-white/10 text-zinc-300 hover:text-white'
                      }`}
                    >
                      {cat.name}
                    </button>
                  );
                })}
            </div>
          </div>

          {/* Playback Toggles */}
          <div className="space-y-3 pt-3 border-t border-white/[0.08]">
            <label className="flex items-center justify-between gap-4 cursor-pointer">
              <div>
                <p className="text-sm font-semibold text-white">Autoplay next episode</p>
                <p className="text-xs text-zinc-400">Automatically continue to the next drama episode.</p>
              </div>
              <input
                type="checkbox"
                checked={preferences.autoplay_next}
                onChange={(e) => void updatePreferences({ autoplay_next: e.target.checked })}
                className="w-5 h-5 accent-[#FE2C55] rounded cursor-pointer"
              />
            </label>
            <label className="flex items-center justify-between gap-4 cursor-pointer">
              <div>
                <p className="text-sm font-semibold text-white">Start Home feed muted</p>
                <p className="text-xs text-zinc-400">Great when opening AIKADA in public.</p>
              </div>
              <input
                type="checkbox"
                checked={preferences.prefer_shorts_muted}
                onChange={(e) => void updatePreferences({ prefer_shorts_muted: e.target.checked })}
                className="w-5 h-5 accent-[#FE2C55] rounded cursor-pointer"
              />
            </label>
          </div>

          {/* PWA Install Card */}
          <div className="rounded-2xl bg-[#0B0B0E] border border-[#FE2C55]/25 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="font-display font-bold text-sm text-white">Install AIKADA App</p>
              <p className="text-xs text-zinc-400">
                {isInstalled
                  ? 'Running as an installed standalone PWA.'
                  : 'Add AIKADA to your Android or Desktop home screen.'}
              </p>
            </div>
            {isInstalled ? (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-500/15 text-emerald-300 text-xs font-bold">
                <CheckCircle2 className="w-4 h-4" /> Installed
              </span>
            ) : (
              <button
                type="button"
                onClick={onInstallClick}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full brand-gradient text-xs font-bold text-white cursor-pointer shrink-0"
              >
                <Download className="w-4 h-4" /> Install
              </button>
            )}
          </div>
        </section>
      )}

      {/* Segmented Tabs: Saved | History | Liked | Following */}
      <div
        role="tablist"
        aria-label="Profile collections"
        className="flex items-center border-b border-white/[0.08]"
      >
        {(
          [
            { id: 'saved', label: 'Saved', icon: Bookmark, count: favorites.length },
            { id: 'history', label: 'History', icon: History, count: history.length },
            { id: 'liked', label: 'Liked', icon: Heart, count: likes.length },
            { id: 'following', label: 'Following', icon: Users, count: follows.length },
          ] as const
        ).map(({ id, label, icon: Icon, count }) => {
          const active = tab === id;
          return (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTab(id)}
              className={`flex-1 flex items-center justify-center gap-1.5 py-3 text-xs sm:text-sm font-bold transition cursor-pointer ${
                active ? 'pine-tab-active text-white' : 'text-zinc-400 hover:text-white'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span className="hidden sm:inline">{label}</span>
              <span className="text-[11px] opacity-75 tabular-nums">{count}</span>
            </button>
          );
        })}
      </div>

      {/* Tab Content */}
      {tab === 'saved' &&
        (favorites.length === 0 ? (
          <EmptyCollection
            title="No saved dramas yet"
            body="Tap Save on any AI drama poster to keep it in your watchlist."
            onAction={() => onNavigate('discover')}
          />
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3.5">
            {favorites.map((entry) => (
              <VideoCard
                key={entry.videoId}
                video={entry.video}
                variant="poster"
                onPlay={(v) => onPlay(v, favorites.map((f) => f.video))}
                onOpenDetails={onOpenDetails}
              />
            ))}
          </div>
        ))}

      {tab === 'history' &&
        (history.length === 0 ? (
          <EmptyCollection
            title="No watch history yet"
            body="Dramas you watch automatically appear here with resume progress."
            onAction={() => onNavigate('home')}
            cta="Start Watching"
          />
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3.5">
            {history.map((entry) => (
              <VideoCard
                key={entry.videoId}
                video={entry.video}
                variant="poster"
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

      {tab === 'liked' &&
        (likes.length === 0 ? (
          <EmptyCollection
            title="No liked dramas yet"
            body="Double-tap a drama or tap the heart icon while watching."
            onAction={() => onNavigate('home')}
            cta="Watch For You"
          />
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3.5">
            {likes.map((entry) => (
              <VideoCard
                key={entry.videoId}
                video={entry.video}
                variant="poster"
                onPlay={(v) => onPlay(v, likes.map((l) => l.video))}
                onOpenDetails={onOpenDetails}
              />
            ))}
          </div>
        ))}

      {tab === 'following' &&
        (follows.length === 0 ? (
          <EmptyCollection
            title="Not following any creators yet"
            body="Follow AI drama creators on the Home feed to see all their episodes."
            onAction={() => onNavigate('home')}
            cta="Discover Creators"
          />
        ) : (
          <ul className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {follows.map((f) => (
              <li
                key={f.creatorKey}
                className="flex items-center gap-3 p-3.5 rounded-2xl bg-[#141419] border border-white/[0.07]"
              >
                <div className="w-12 h-12 rounded-full bg-gradient-to-br from-[#FE2C55] to-[#FF6B5B] text-white font-display font-extrabold text-lg flex items-center justify-center shrink-0">
                  {f.creatorName.charAt(0).toUpperCase()}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="font-display font-bold text-sm text-white truncate">
                    {f.creatorName}
                  </p>
                  {f.sampleVideo && (
                    <button
                      type="button"
                      onClick={() => onOpenDetails(f.sampleVideo!)}
                      className="text-[11px] text-[#FF8DA1] hover:underline truncate block max-w-full cursor-pointer"
                    >
                      {f.sampleVideo.title}
                    </button>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => void toggleFollowCreator(f.creatorName, f.sampleVideo)}
                  className="px-3.5 py-1.5 rounded-full bg-[#1D1D24] hover:bg-[#FE2C55]/20 border border-white/10 text-xs font-bold text-zinc-200 cursor-pointer shrink-0"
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

function EmptyCollection({
  title,
  body,
  onAction,
  cta = 'Explore Dramas',
}: {
  title: string;
  body: string;
  onAction: () => void;
  cta?: string;
}) {
  return (
    <div className="rounded-3xl bg-[#141419] border border-white/[0.06] py-14 px-6 text-center">
      <p className="font-display font-bold text-base text-white">{title}</p>
      <p className="mt-1.5 text-xs text-zinc-400 max-w-xs mx-auto">{body}</p>
      <button
        type="button"
        onClick={onAction}
        className="mt-4 px-5 py-2 rounded-full brand-gradient text-xs font-bold text-white cursor-pointer"
      >
        {cta}
      </button>
    </div>
  );
}
