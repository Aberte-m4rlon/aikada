import {
  Bookmark,
  CheckCircle2,
  Compass,
  Crown,
  Download,
  Heart,
  History,
  Home,
  PlaySquare,
  ShieldCheck,
  User,
} from 'lucide-react';
import type { AppView, ProviderStatusMap } from '../types';
import { BrandLogo } from './BrandLogo';

interface DesktopSidebarProps {
  activeView: AppView;
  onNavigate: (view: AppView) => void;
  favoritesCount: number;
  historyCount: number;
  isInstalled: boolean;
  onInstallClick: () => void;
  isAdmin: boolean;
  providerStatus?: ProviderStatusMap | null;
}

const PRIMARY_ITEMS: Array<{ id: AppView; label: string; icon: typeof Home }> = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'shorts', label: 'Shorts', icon: PlaySquare },
  { id: 'explore', label: 'Discover', icon: Compass },
  { id: 'library', label: 'Library', icon: Bookmark },
  { id: 'favorites', label: 'Favorites', icon: Heart },
  { id: 'history', label: 'History', icon: History },
  { id: 'profile', label: 'Profile', icon: User },
];

export function DesktopSidebar({
  activeView,
  onNavigate,
  favoritesCount,
  historyCount,
  isInstalled,
  onInstallClick,
  isAdmin,
  providerStatus,
}: DesktopSidebarProps) {
  return (
    <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 lg:fixed lg:inset-y-0 lg:left-0 z-30 border-r border-white/[0.06] bg-[#0B0C10]/95 backdrop-blur-xl">
      <div className="px-5 pt-6 pb-5">
        <BrandLogo showTagline onClick={() => onNavigate('home')} />
      </div>

      <nav aria-label="Primary" className="flex-1 px-3 py-1 space-y-1 overflow-y-auto no-scrollbar">
        {PRIMARY_ITEMS.map(({ id, label, icon: Icon }) => {
          const isActive =
            activeView === id || (id === 'home' && activeView === 'details');
          const badge =
            id === 'favorites' && favoritesCount > 0
              ? favoritesCount
              : id === 'history' && historyCount > 0
                ? historyCount
                : null;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onNavigate(id)}
              aria-current={isActive ? 'page' : undefined}
              className={`w-full flex items-center gap-3.5 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-all cursor-pointer ${
                isActive
                  ? 'bg-gradient-to-r from-[#E50914]/25 via-[#F43F5E]/14 to-transparent text-white border border-[#E50914]/45 shadow-[0_0_24px_rgba(229,9,20,0.18)]'
                  : 'text-zinc-400 hover:text-white hover:bg-white/[0.05] border border-transparent'
              }`}
            >
              <Icon
                className={`w-[18px] h-[18px] shrink-0 ${
                  isActive ? 'text-[#FB7185]' : 'text-zinc-400'
                }`}
                aria-hidden="true"
              />
              <span className="flex-1 text-left">{label}</span>
              {badge !== null && (
                <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-white/[0.08] text-zinc-300">
                  {badge > 99 ? '99+' : badge}
                </span>
              )}
            </button>
          );
        })}

        <div className="pt-3 mt-3 border-t border-white/[0.06]">
          <button
            type="button"
            onClick={() => onNavigate('admin')}
            aria-current={activeView === 'admin' ? 'page' : undefined}
            className={`w-full flex items-center gap-3.5 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-all cursor-pointer ${
              activeView === 'admin'
                ? 'bg-[#E50914]/20 text-white border border-[#E50914]/45'
                : 'text-zinc-400 hover:text-white hover:bg-white/[0.05] border border-transparent'
            }`}
          >
            <ShieldCheck
              className={`w-[18px] h-[18px] shrink-0 ${
                activeView === 'admin' || isAdmin ? 'text-[#F97316]' : 'text-zinc-400'
              }`}
              aria-hidden="true"
            />
            <span className="flex-1 text-left">Admin Dashboard</span>
            {isAdmin && (
              <span className="w-2 h-2 rounded-full bg-emerald-400" aria-label="Admin active" />
            )}
          </button>
        </div>

        <div className="pt-4 px-3">
          <p className="text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-2">
            Providers
          </p>
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { key: 'youtube', label: 'YouTube' },
                { key: 'pexels', label: 'Pexels' },
                { key: 'pixabay', label: 'Pixabay' },
              ] as const
            ).map(({ key, label }) => {
              const active = providerStatus?.[key]?.configured;
              return (
                <span
                  key={key}
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                    active
                      ? 'bg-emerald-500/12 border-emerald-400/25 text-emerald-300'
                      : 'bg-white/[0.03] border-white/[0.08] text-zinc-500'
                  }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${active ? 'bg-emerald-400' : 'bg-zinc-600'}`}
                  />
                  {label}
                </span>
              );
            })}
          </div>
        </div>
      </nav>

      <div className="p-4">
        <div className="relative overflow-hidden rounded-2xl p-4 bg-gradient-to-br from-[#1B1316] via-[#13141B] to-[#231410] border border-[#E50914]/30 shadow-xl">
          <div
            aria-hidden="true"
            className="absolute -top-8 -right-8 w-24 h-24 rounded-full bg-[#E50914]/20 blur-2xl"
          />
          <div className="relative text-center">
            <div className="mx-auto mb-2 w-9 h-9 rounded-xl bg-amber-400/15 border border-amber-300/25 flex items-center justify-center">
              <Crown className="w-4 h-4 text-amber-300" aria-hidden="true" />
            </div>
            <h2 className="font-display font-bold text-sm text-white leading-tight">
              AIKADA Mobile App
            </h2>
            <p className="mt-1 text-[11px] text-zinc-400 leading-relaxed">
              {isInstalled
                ? 'Installed in standalone mode.'
                : 'Install for full-screen vertical dramas.'}
            </p>
            {isInstalled ? (
              <div className="mt-3 inline-flex items-center justify-center gap-1.5 w-full py-2 px-3 rounded-xl bg-emerald-500/15 border border-emerald-400/30 text-emerald-300 text-xs font-bold">
                <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                Installed
              </div>
            ) : (
              <button
                type="button"
                onClick={onInstallClick}
                className="mt-3 inline-flex items-center justify-center gap-2 w-full py-2 px-3 rounded-xl brand-gradient text-white text-xs font-bold shadow-lg hover:brightness-110 active:scale-[0.98] transition cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                Install App
              </button>
            )}
          </div>
        </div>
      </div>
    </aside>
  );
}
