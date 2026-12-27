import {
  Bell,
  Bookmark,
  Compass,
  Download,
  Home,
  ShieldCheck,
  User,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { AppView, ProviderStatusMap } from '../types';
import { BrandLogo } from './BrandLogo';

interface DesktopSidebarProps {
  activeView: AppView;
  providerStatus?: ProviderStatusMap | null;
  canInstall: boolean;
  isInstalled: boolean;
  onNavigate: (view: AppView) => void;
  onInstallClick: () => void;
}

const NAV_ITEMS: Array<{ view: AppView; label: string; icon: typeof Home }> = [
  { view: 'home', label: 'Home', icon: Home },
  { view: 'discover', label: 'Discover', icon: Compass },
  { view: 'inbox', label: 'Inbox', icon: Bell },
  { view: 'library', label: 'Library', icon: Bookmark },
  { view: 'profile', label: 'Profile', icon: User },
];

export function DesktopSidebar({
  activeView,
  providerStatus,
  canInstall,
  isInstalled,
  onNavigate,
  onInstallClick,
}: DesktopSidebarProps) {
  const { unreadCount } = useApp();

  if (activeView === 'player' || activeView === 'auth') return null;

  return (
    <aside
      aria-label="Primary sidebar navigation"
      className="hidden lg:flex flex-col fixed inset-y-0 left-0 z-30 w-[240px] bg-[#0B0B0E] border-r border-white/[0.08] px-3.5 py-5"
    >
      <button
        type="button"
        onClick={() => onNavigate('home')}
        className="px-2 mb-6 text-left cursor-pointer focus-visible:outline-[#FE2C55]"
        aria-label="Go to AIKADA Home"
      >
        <BrandLogo />
      </button>

      <nav className="flex-1 space-y-1 overflow-y-auto no-scrollbar">
        {NAV_ITEMS.map(({ view, label, icon: Icon }) => {
          const active =
            activeView === view || (view === 'discover' && activeView === 'details');
          return (
            <button
              key={view}
              type="button"
              onClick={() => onNavigate(view)}
              aria-current={active ? 'page' : undefined}
              className={`w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-2xl text-sm font-bold transition cursor-pointer ${
                active
                  ? 'bg-[#FE2C55]/15 text-white border border-[#FE2C55]/35'
                  : 'text-zinc-400 hover:text-white hover:bg-white/[0.05] border border-transparent'
              }`}
            >
              <span className="flex items-center gap-3">
                <Icon
                  className={`w-5 h-5 ${active ? 'text-[#FE2C55]' : 'text-zinc-400'}`}
                  aria-hidden="true"
                />
                {label}
              </span>
              {view === 'inbox' && unreadCount > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-[#FE2C55] text-[10px] font-extrabold text-white tabular-nums">
                  {unreadCount > 99 ? '99+' : unreadCount}
                </span>
              )}
            </button>
          );
        })}

        <div className="my-4 border-t border-white/[0.07]" />

        <button
          type="button"
          onClick={() => onNavigate('admin')}
          aria-current={activeView === 'admin' ? 'page' : undefined}
          className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-2xl text-sm font-bold transition cursor-pointer ${
            activeView === 'admin'
              ? 'bg-[#FE2C55]/15 text-white border border-[#FE2C55]/35'
              : 'text-zinc-400 hover:text-white hover:bg-white/[0.05] border border-transparent'
          }`}
        >
          <ShieldCheck
            className={`w-5 h-5 ${activeView === 'admin' ? 'text-[#FE2C55]' : 'text-zinc-400'}`}
            aria-hidden="true"
          />
          Admin Dashboard
        </button>

        {/* Provider Status Dots */}
        <div className="mt-5 px-3.5 py-3 rounded-2xl bg-[#141419] border border-white/[0.06] space-y-2">
          <p className="text-[10px] font-bold uppercase tracking-wider text-zinc-500">
            Discovery Providers
          </p>
          <div className="space-y-1.5 text-[11px]">
            <ProviderDot name="YouTube" ok={providerStatus?.youtube?.configured ?? true} />
            <ProviderDot name="Pexels" ok={Boolean(providerStatus?.pexels?.configured)} />
            <ProviderDot name="Pixabay" ok={Boolean(providerStatus?.pixabay?.configured)} />
          </div>
        </div>
      </nav>

      {/* PWA Install Card */}
      {!isInstalled && (
        <div className="mt-4 p-3.5 rounded-2xl bg-gradient-to-br from-[#FE2C55]/18 to-[#141419] border border-[#FE2C55]/30 space-y-2">
          <p className="font-display font-bold text-xs text-white">Get the AIKADA App</p>
          <p className="text-[11px] text-zinc-400 leading-snug">
            {canInstall
              ? 'Install for instant fullscreen dramas.'
              : 'Add to Home Screen for app-like streaming.'}
          </p>
          <button
            type="button"
            onClick={onInstallClick}
            className="w-full py-2 rounded-full brand-gradient text-xs font-bold text-white flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> Install App
          </button>
        </div>
      )}
    </aside>
  );
}

function ProviderDot({ name, ok }: { name: string; ok: boolean }) {
  return (
    <p className="flex items-center justify-between gap-2 text-zinc-300">
      <span>{name}</span>
      <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold">
        <span
          className={`w-1.5 h-1.5 rounded-full ${ok ? 'bg-emerald-400' : 'bg-zinc-600'}`}
          aria-hidden="true"
        />
        <span className={ok ? 'text-emerald-300' : 'text-zinc-500'}>
          {ok ? 'Active' : 'Unset'}
        </span>
      </span>
    </p>
  );
}
