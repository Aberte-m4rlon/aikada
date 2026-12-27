import { useEffect, useRef, useState } from 'react';
import {
  Bell,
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
import type { AppView } from '../types';
import { BrandLogo } from './BrandLogo';

interface TopHeaderProps {
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onSearchSubmit: (q: string) => void;
  onNavigate: (view: AppView) => void;
  onRefresh: () => void;
  isRefreshing: boolean;
  notice?: string;
}

export function TopHeader({
  searchQuery,
  onSearchChange,
  onSearchSubmit,
  onNavigate,
  onRefresh,
  isRefreshing,
  notice,
}: TopHeaderProps) {
  const {
    user,
    profile,
    isAdmin,
    unreadCount,
    signOut,
    setAuthDialogOpen,
    recentSearches,
    removeRecentSearch,
  } = useApp();

  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [showRecent, setShowRecent] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);

  const searchRef = useRef<HTMLDivElement>(null);
  const userRef = useRef<HTMLDivElement>(null);
  const mobileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      const target = e.target as Node;
      if (searchRef.current && !searchRef.current.contains(target)) setShowRecent(false);
      if (userRef.current && !userRef.current.contains(target)) setShowUserMenu(false);
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  useEffect(() => {
    if (mobileSearchOpen) mobileInputRef.current?.focus();
  }, [mobileSearchOpen]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setShowRecent(false);
    setMobileSearchOpen(false);
    onSearchSubmit(searchQuery);
  };

  const initials = (profile?.display_name || user?.email || 'G').slice(0, 1).toUpperCase();

  return (
    <header className="sticky top-0 z-20 pt-safe bg-[#0B0B0E]/92 backdrop-blur-xl border-b border-white/[0.07]">
      <div className="flex items-center justify-between gap-3 px-4 lg:px-7 h-16">
        {/* Mobile Brand Logo */}
        <div className="flex lg:hidden items-center shrink-0">
          {!mobileSearchOpen && <BrandLogo compact onClick={() => onNavigate('home')} />}
        </div>

        {/* Desktop & Expanded Mobile Search */}
        <div
          ref={searchRef}
          className={`relative flex-1 max-w-xl ${mobileSearchOpen ? 'block' : 'hidden lg:block'}`}
        >
          <form onSubmit={handleSubmit} role="search" className="relative flex items-center">
            <label htmlFor="aikada-header-search" className="visually-hidden">
              Search AI dramas
            </label>
            <Search
              className="absolute left-3.5 w-4 h-4 text-zinc-400 pointer-events-none"
              aria-hidden="true"
            />
            <input
              ref={mobileInputRef}
              id="aikada-header-search"
              type="search"
              value={searchQuery}
              onFocus={() => setShowRecent(true)}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search AI dramas..."
              className="w-full h-10 pl-10 pr-16 rounded-full bg-[#141419] border border-white/10 text-sm text-white placeholder:text-zinc-500 focus:border-[#FE2C55] transition"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                aria-label="Clear search"
                className="absolute right-10 p-1 text-zinc-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
            <button
              type="submit"
              aria-label="Submit search"
              className="absolute right-1.5 w-7 h-7 rounded-full brand-gradient text-white flex items-center justify-center cursor-pointer"
            >
              <Search className="w-3.5 h-3.5" />
            </button>
          </form>

          {showRecent && recentSearches.length > 0 && (
            <div className="absolute left-0 right-0 top-12 z-30 rounded-2xl bg-[#141419] border border-white/10 p-2 shadow-2xl">
              <p className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-zinc-500 flex items-center gap-1.5">
                <History className="w-3 h-3" /> Recent
              </p>
              {recentSearches.map((term) => (
                <div
                  key={term}
                  className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl hover:bg-white/[0.06]"
                >
                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => {
                      onSearchChange(term);
                      onSearchSubmit(term);
                      setShowRecent(false);
                      setMobileSearchOpen(false);
                    }}
                    className="flex-1 text-left text-xs text-zinc-200 truncate cursor-pointer"
                  >
                    {term}
                  </button>
                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => removeRecentSearch(term)}
                    aria-label={`Remove ${term}`}
                    className="p-1 text-zinc-500 hover:text-white cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Right Actions */}
        <div className="flex items-center gap-2 shrink-0">
          {mobileSearchOpen ? (
            <button
              type="button"
              onClick={() => setMobileSearchOpen(false)}
              className="lg:hidden px-3 py-1.5 rounded-full bg-white/10 text-xs font-semibold text-white cursor-pointer"
            >
              Cancel
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setMobileSearchOpen(true)}
              aria-label="Open search"
              className="lg:hidden w-9 h-9 rounded-full bg-[#1D1D24] border border-white/10 text-zinc-200 flex items-center justify-center cursor-pointer"
            >
              <Search className="w-4 h-4" />
            </button>
          )}

          <button
            type="button"
            onClick={onRefresh}
            disabled={isRefreshing}
            aria-label="Refresh feed"
            className="hidden sm:flex w-9 h-9 rounded-full bg-[#1D1D24] hover:bg-[#262630] border border-white/10 text-zinc-200 items-center justify-center disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin' : ''}`} />
          </button>

          {/* Inbox Bell Button */}
          <button
            type="button"
            onClick={() => onNavigate('inbox')}
            aria-label="Open Inbox notifications"
            className="relative w-9 h-9 rounded-full bg-[#1D1D24] hover:bg-[#262630] border border-white/10 text-zinc-200 flex items-center justify-center cursor-pointer"
          >
            <Bell className="w-4 h-4" />
            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-[#FE2C55] text-[9px] font-extrabold text-white flex items-center justify-center tabular-nums">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </button>

          {/* Account / Sign In */}
          <div ref={userRef} className="relative">
            {user ? (
              <button
                type="button"
                onClick={() => setShowUserMenu((v) => !v)}
                aria-expanded={showUserMenu}
                aria-label="Account menu"
                className="w-9 h-9 rounded-full bg-gradient-to-br from-[#FE2C55] to-[#FF6B5B] text-white text-xs font-extrabold flex items-center justify-center cursor-pointer"
              >
                {initials}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setAuthDialogOpen(true, 'signin')}
                className="inline-flex items-center gap-1.5 px-3.5 h-9 rounded-full brand-gradient text-xs font-extrabold text-white cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Sign In</span>
              </button>
            )}

            {showUserMenu && user && (
              <div className="absolute right-0 top-11 z-40 w-52 rounded-2xl bg-[#141419] border border-white/10 p-1.5 shadow-2xl space-y-0.5">
                <p className="px-3 py-2 text-xs font-bold text-white truncate border-b border-white/[0.06]">
                  {profile?.display_name || user.email}
                  {isAdmin && (
                    <span className="ml-1.5 text-[10px] text-emerald-300 font-bold">Admin</span>
                  )}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setShowUserMenu(false);
                    onNavigate('profile');
                  }}
                  className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-zinc-200 hover:bg-white/[0.07] cursor-pointer"
                >
                  <User className="w-4 h-4" /> Profile
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowUserMenu(false);
                    onNavigate('admin');
                  }}
                  className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-zinc-200 hover:bg-white/[0.07] cursor-pointer"
                >
                  <ShieldCheck className="w-4 h-4 text-[#FE2C55]" /> Admin Dashboard
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowUserMenu(false);
                    void signOut();
                  }}
                  className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-[#FF8DA1] hover:bg-[#FE2C55]/15 cursor-pointer"
                >
                  <LogOut className="w-4 h-4" /> Sign Out
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {notice && (
        <div className="px-4 lg:px-7 py-2 bg-[#FE2C55]/12 border-t border-[#FE2C55]/25 text-[11px] text-[#FF99AC]">
          {notice}
        </div>
      )}
    </header>
  );
}
