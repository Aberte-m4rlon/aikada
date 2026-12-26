import { useEffect, useRef, useState } from 'react';
import {
  Bell,
  Clock,
  Heart,
  History,
  LogIn,
  LogOut,
  RefreshCw,
  Search,
  ShieldCheck,
  User,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { formatRelativeDate } from '../lib/format';
import type { AppView, VideoItem } from '../types';
import { BrandLogo } from './BrandLogo';

interface TopHeaderProps {
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onSearchSubmit: (q: string) => void;
  onNavigate: (view: AppView) => void;
  onRefresh: () => void;
  isRefreshing: boolean;
  latestVideos: VideoItem[];
  onPlayVideo: (video: VideoItem) => void;
  notice?: string;
}

export function TopHeader({
  searchQuery,
  onSearchChange,
  onSearchSubmit,
  onNavigate,
  onRefresh,
  isRefreshing,
  latestVideos,
  onPlayVideo,
  notice,
}: TopHeaderProps) {
  const {
    user,
    profile,
    isAdmin,
    signOut,
    setAuthDialogOpen,
    recentSearches,
    removeRecentSearch,
  } = useApp();

  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [showRecent, setShowRecent] = useState(false);
  const [showNotif, setShowNotif] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);

  const searchRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);
  const userRef = useRef<HTMLDivElement>(null);
  const mobileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      const target = e.target as Node;
      if (searchRef.current && !searchRef.current.contains(target)) setShowRecent(false);
      if (notifRef.current && !notifRef.current.contains(target)) setShowNotif(false);
      if (userRef.current && !userRef.current.contains(target)) setShowUserMenu(false);
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  useEffect(() => {
    if (mobileSearchOpen) {
      mobileInputRef.current?.focus();
    }
  }, [mobileSearchOpen]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setShowRecent(false);
    setMobileSearchOpen(false);
    onSearchSubmit(searchQuery);
  };

  const initials = (profile?.display_name || user?.email || 'G')
    .slice(0, 1)
    .toUpperCase();

  return (
    <header className="sticky top-0 z-20 pt-safe bg-[#090B10]/85 backdrop-blur-xl border-b border-white/[0.06]">
      <div className="flex items-center justify-between gap-3 px-4 lg:px-7 h-16">
        {/* Mobile Logo */}
        <div className="flex lg:hidden items-center shrink-0">
          {!mobileSearchOpen && <BrandLogo compact onClick={() => onNavigate('home')} />}
        </div>

        {/* Desktop & expanded Mobile Search */}
        <div
          ref={searchRef}
          className={`relative flex-1 max-w-xl ${mobileSearchOpen ? 'block' : 'hidden lg:block'}`}
        >
          <form onSubmit={handleSubmit} role="search" className="relative flex items-center">
            <label htmlFor="aikada-search" className="visually-hidden">
              Search AI videos
            </label>
            <Search
              className="absolute left-3.5 w-4 h-4 text-slate-400 pointer-events-none"
              aria-hidden="true"
            />
            <input
              ref={mobileInputRef}
              id="aikada-search"
              type="search"
              value={searchQuery}
              onFocus={() => setShowRecent(true)}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search AI videos..."
              className="w-full h-10 pl-10 pr-16 rounded-full bg-[#171D28]/90 border border-white/[0.09] text-sm text-white placeholder:text-slate-400 focus:border-[#8B5CF6]/70 focus:bg-[#1A2130] transition"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                className="absolute right-10 p-1.5 text-slate-400 hover:text-white cursor-pointer"
                aria-label="Clear search"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
            <button
              type="submit"
              className="absolute right-1.5 px-2.5 h-7 rounded-full bg-white/[0.08] hover:bg-[#8B5CF6] text-xs font-semibold text-white transition cursor-pointer"
              aria-label="Submit search"
            >
              Go
            </button>
          </form>

          {showRecent && recentSearches.length > 0 && (
            <div className="absolute left-0 right-0 mt-2 rounded-2xl glass-panel shadow-2xl p-2 z-40">
              <p className="px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Recent searches
              </p>
              <ul className="space-y-0.5">
                {recentSearches.map((term) => (
                  <li key={term} className="flex items-center gap-2 rounded-xl hover:bg-white/[0.06] px-2">
                    <button
                      type="button"
                      onClick={() => {
                        onSearchChange(term);
                        onSearchSubmit(term);
                        setShowRecent(false);
                        setMobileSearchOpen(false);
                      }}
                      className="flex-1 flex items-center gap-2.5 py-2 text-left text-sm text-slate-200 cursor-pointer"
                    >
                      <Clock className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                      <span className="truncate">{term}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => removeRecentSearch(term)}
                      className="p-1.5 text-slate-500 hover:text-white cursor-pointer"
                      aria-label={`Remove ${term}`}
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        {/* Right Controls */}
        <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
          {/* Mobile Search Toggle */}
          <button
            type="button"
            onClick={() => setMobileSearchOpen((v) => !v)}
            className="lg:hidden inline-flex items-center justify-center w-10 h-10 rounded-full hover:bg-white/[0.08] text-slate-200 cursor-pointer"
            aria-label={mobileSearchOpen ? 'Close search' : 'Search AI videos'}
          >
            {mobileSearchOpen ? <X className="w-5 h-5" /> : <Search className="w-5 h-5" />}
          </button>

          {/* Refresh Discovery */}
          <button
            type="button"
            onClick={onRefresh}
            disabled={isRefreshing}
            className="hidden sm:inline-flex items-center justify-center w-10 h-10 rounded-full hover:bg-white/[0.08] text-slate-300 hover:text-white transition disabled:opacity-50 cursor-pointer"
            aria-label="Refresh video discoveries"
            title="Refresh discoveries"
          >
            <RefreshCw className={`w-[18px] h-[18px] ${isRefreshing ? 'animate-spin text-[#A78BFA]' : ''}`} />
          </button>

          {/* Notifications Popover */}
          <div ref={notifRef} className="relative">
            <button
              type="button"
              onClick={() => {
                setShowNotif((v) => !v);
                setShowUserMenu(false);
              }}
              aria-expanded={showNotif}
              aria-label="Discovery notifications"
              className="relative inline-flex items-center justify-center w-10 h-10 rounded-full hover:bg-white/[0.08] text-slate-200 transition cursor-pointer"
            >
              <Bell className="w-[19px] h-[19px]" />
              {(latestVideos.length > 0 || notice) && (
                <span className="absolute top-2.5 right-2.5 w-2 h-2 rounded-full bg-[#EC4899] ring-2 ring-[#090B10]" />
              )}
            </button>

            {showNotif && (
              <div className="absolute right-0 mt-2 w-80 max-w-[90vw] rounded-2xl glass-panel shadow-2xl p-3 z-40">
                <div className="flex items-center justify-between px-1 pb-2 border-b border-white/[0.08]">
                  <h2 className="font-display font-bold text-sm text-white">Latest Discoveries</h2>
                  <button
                    type="button"
                    onClick={() => {
                      onRefresh();
                      setShowNotif(false);
                    }}
                    className="text-xs font-semibold text-[#A78BFA] hover:text-white cursor-pointer"
                  >
                    Refresh
                  </button>
                </div>
                {notice && (
                  <p className="mt-2 rounded-xl bg-amber-500/15 border border-amber-400/25 px-3 py-2 text-xs text-amber-200">
                    {notice}
                  </p>
                )}
                {latestVideos.length === 0 ? (
                  <p className="py-6 text-center text-xs text-slate-400">
                    No new discoveries yet.
                  </p>
                ) : (
                  <ul className="mt-2 max-h-72 overflow-y-auto space-y-1.5 no-scrollbar">
                    {latestVideos.slice(0, 5).map((v) => (
                      <li key={v.id}>
                        <button
                          type="button"
                          onClick={() => {
                            onPlayVideo(v);
                            setShowNotif(false);
                          }}
                          className="w-full flex items-center gap-3 p-1.5 rounded-xl hover:bg-white/[0.07] text-left cursor-pointer"
                        >
                          <img
                            src={v.thumbnail}
                            alt=""
                            loading="lazy"
                            className="w-16 h-10 rounded-lg object-cover shrink-0 bg-[#171D28]"
                          />
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-semibold text-white line-clamp-1">{v.title}</p>
                            <p className="text-[11px] text-slate-400 truncate">
                              {v.channelTitle}
                              {v.publishedAt ? ` · ${formatRelativeDate(v.publishedAt)}` : ''}
                            </p>
                          </div>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>

          {/* Avatar / Account Dropdown */}
          <div ref={userRef} className="relative">
            <button
              type="button"
              onClick={() => {
                setShowUserMenu((v) => !v);
                setShowNotif(false);
              }}
              aria-expanded={showUserMenu}
              aria-label="Account menu"
              className="inline-flex items-center justify-center w-9 h-9 rounded-full brand-gradient text-white font-bold text-sm ring-2 ring-[#8B5CF6]/40 hover:ring-[#EC4899]/70 transition cursor-pointer overflow-hidden"
            >
              {profile?.avatar_url ? (
                <img src={profile.avatar_url} alt="" className="w-full h-full object-cover" />
              ) : (
                initials
              )}
            </button>

            {showUserMenu && (
              <div className="absolute right-0 mt-2 w-60 rounded-2xl glass-panel shadow-2xl p-2 z-40">
                <div className="px-3 py-2 border-b border-white/[0.08] mb-1">
                  <p className="text-sm font-bold text-white truncate">
                    {user ? profile?.display_name || user.email?.split('@')[0] : 'Guest Viewer'}
                  </p>
                  <p className="text-xs text-slate-400 truncate">
                    {user ? user.email : 'Sign in to sync across devices'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onNavigate('profile');
                    setShowUserMenu(false);
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm text-slate-200 hover:bg-white/[0.07] cursor-pointer"
                >
                  <User className="w-4 h-4 text-slate-400" /> Profile
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onNavigate('favorites');
                    setShowUserMenu(false);
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm text-slate-200 hover:bg-white/[0.07] cursor-pointer"
                >
                  <Heart className="w-4 h-4 text-slate-400" /> Favorites
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onNavigate('history');
                    setShowUserMenu(false);
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm text-slate-200 hover:bg-white/[0.07] cursor-pointer"
                >
                  <History className="w-4 h-4 text-slate-400" /> Watch History
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onNavigate('admin');
                    setShowUserMenu(false);
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm text-slate-200 hover:bg-white/[0.07] cursor-pointer"
                >
                  <ShieldCheck className="w-4 h-4 text-[#EC4899]" />
                  <span className="flex-1 text-left">Admin Settings</span>
                  {isAdmin && (
                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300">
                      ADMIN
                    </span>
                  )}
                </button>
                <div className="pt-1 mt-1 border-t border-white/[0.08]">
                  {user ? (
                    <button
                      type="button"
                      onClick={() => {
                        void signOut();
                        setShowUserMenu(false);
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm text-rose-300 hover:bg-rose-500/10 cursor-pointer"
                    >
                      <LogOut className="w-4 h-4" /> Sign Out
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setAuthDialogOpen(true);
                        setShowUserMenu(false);
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm font-semibold text-[#C4B5FD] hover:bg-[#8B5CF6]/15 cursor-pointer"
                    >
                      <LogIn className="w-4 h-4" /> Sign In / Sign Up
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
