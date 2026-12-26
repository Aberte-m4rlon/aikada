import {
  Bookmark,
  CheckCircle2,
  Compass,
  Crown,
  Download,
  Heart,
  History,
  Home,
  ShieldCheck,
  User,
  Zap,
} from 'lucide-react';
import type { AppView } from '../types';
import { BrandLogo } from './BrandLogo';

interface DesktopSidebarProps {
  activeView: AppView;
  onNavigate: (view: AppView) => void;
  favoritesCount: number;
  historyCount: number;
  isInstalled: boolean;
  onInstallClick: () => void;
  isAdmin: boolean;
}

const PRIMARY_ITEMS: Array<{ id: AppView; label: string; icon: typeof Home }> = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'explore', label: 'Explore', icon: Compass },
  { id: 'shorts', label: 'Shorts', icon: Zap },
  { id: 'library', label: 'Library', icon: Bookmark },
  { id: 'history', label: 'History', icon: History },
  { id: 'favorites', label: 'Favorites', icon: Heart },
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
}: DesktopSidebarProps) {
  return (
    <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 lg:fixed lg:inset-y-0 lg:left-0 z-30 border-r border-white/[0.06] bg-[#0B0E16]/95 backdrop-blur-xl">
      <div className="px-5 pt-6 pb-5">
        <BrandLogo showTagline onClick={() => onNavigate('home')} />
      </div>

      <nav aria-label="Primary" className="flex-1 px-3 py-2 space-y-1 overflow-y-auto no-scrollbar">
        {PRIMARY_ITEMS.map(({ id, label, icon: Icon }) => {
          const isActive = activeView === id;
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
                  ? 'bg-gradient-to-r from-[#8B5CF6]/25 via-[#8B5CF6]/15 to-[#EC4899]/10 text-white border border-[#8B5CF6]/40 shadow-[0_0_24px_rgba(139,92,246,0.18)]'
                  : 'text-slate-400 hover:text-white hover:bg-white/[0.05] border border-transparent'
              }`}
            >
              <Icon
                className={`w-[18px] h-[18px] shrink-0 ${
                  isActive ? 'text-[#C4B5FD]' : 'text-slate-400'
                }`}
                aria-hidden="true"
              />
              <span className="flex-1 text-left">{label}</span>
              {badge !== null && (
                <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-white/[0.08] text-slate-300">
                  {badge > 99 ? '99+' : badge}
                </span>
              )}
            </button>
          );
        })}

        <div className="pt-4 mt-4 border-t border-white/[0.06]">
          <button
            type="button"
            onClick={() => onNavigate('admin')}
            aria-current={activeView === 'admin' ? 'page' : undefined}
            className={`w-full flex items-center gap-3.5 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-all cursor-pointer ${
              activeView === 'admin'
                ? 'bg-[#8B5CF6]/20 text-white border border-[#8B5CF6]/40'
                : 'text-slate-400 hover:text-white hover:bg-white/[0.05] border border-transparent'
            }`}
          >
            <ShieldCheck
              className={`w-[18px] h-[18px] shrink-0 ${
                activeView === 'admin' || isAdmin ? 'text-[#EC4899]' : 'text-slate-400'
              }`}
              aria-hidden="true"
            />
            <span className="flex-1 text-left">Admin Settings</span>
            {isAdmin && (
              <span className="w-2 h-2 rounded-full bg-emerald-400" aria-label="Admin active" />
            )}
          </button>
        </div>
      </nav>

      {/* Bottom PWA Install Promo Card matching mockup */}
      <div className="p-4">
        <div className="relative overflow-hidden rounded-2xl p-4 bg-gradient-to-br from-[#1B1F30] via-[#171D28] to-[#231730] border border-[#8B5CF6]/25 shadow-xl">
          <div
            aria-hidden="true"
            className="absolute -top-8 -right-8 w-24 h-24 rounded-full bg-[#8B5CF6]/25 blur-2xl"
          />
          <div className="relative text-center">
            <div className="mx-auto mb-2.5 w-10 h-10 rounded-xl bg-amber-400/15 border border-amber-300/25 flex items-center justify-center">
              <Crown className="w-5 h-5 text-amber-300" aria-hidden="true" />
            </div>
            <h2 className="font-display font-bold text-sm text-white leading-tight">
              Enjoy AIKADA Anywhere!
            </h2>
            <p className="mt-1 text-xs text-slate-400 leading-relaxed">
              {isInstalled
                ? 'Running in standalone app mode.'
                : 'Install our app for the best experience.'}
            </p>
            {isInstalled ? (
              <div className="mt-3 inline-flex items-center justify-center gap-1.5 w-full py-2 px-3 rounded-xl bg-emerald-500/15 border border-emerald-400/30 text-emerald-300 text-xs font-bold">
                <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                App Installed
              </div>
            ) : (
              <button
                type="button"
                onClick={onInstallClick}
                className="mt-3 inline-flex items-center justify-center gap-2 w-full py-2.5 px-3 rounded-xl brand-gradient text-white text-xs font-bold shadow-lg hover:brightness-110 active:scale-[0.98] transition cursor-pointer"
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
