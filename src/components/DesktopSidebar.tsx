import { Bell, Compass, Home, ShieldCheck, User } from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { AppView } from '../types';
import { BrandLogo } from './BrandLogo';

interface DesktopSidebarProps {
  activeView: AppView;
  onNavigate: (view: AppView) => void;
}

const NAV_ITEMS: Array<{ view: AppView; label: string; icon: typeof Home }> = [
  { view: 'home', label: 'Home', icon: Home },
  { view: 'discover', label: 'Discover', icon: Compass },
  { view: 'inbox', label: 'Inbox', icon: Bell },
  { view: 'profile', label: 'Profile', icon: User },
];

export function DesktopSidebar({ activeView, onNavigate }: DesktopSidebarProps) {
  const { unreadCount } = useApp();

  if (activeView === 'player' || activeView === 'auth') return null;

  return (
    <aside
      aria-label="Sidebar navigation"
      className="hidden lg:flex flex-col fixed inset-y-0 left-0 z-30 w-[212px] bg-[#0B0B0E] border-r border-white/[0.06] px-3 py-5"
    >
      <div className="px-2.5 mb-7">
        <BrandLogo onClick={() => onNavigate('home')} />
      </div>

      <nav className="flex-1 space-y-1">
        {NAV_ITEMS.map(({ view, label, icon: Icon }) => {
          const active =
            activeView === view ||
            (view === 'discover' && activeView === 'details') ||
            (view === 'profile' && activeView === 'library');
          return (
            <button
              key={view}
              type="button"
              onClick={() => onNavigate(view)}
              aria-current={active ? 'page' : undefined}
              className={`w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl text-sm font-bold transition cursor-pointer ${
                active
                  ? 'bg-white/[0.09] text-white'
                  : 'text-zinc-400 hover:text-white hover:bg-white/[0.04]'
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
                <span className="min-w-[18px] h-[18px] px-1.5 rounded-full bg-[#FE2C55] text-[10px] font-extrabold text-white flex items-center justify-center tabular-nums">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <button
        type="button"
        onClick={() => onNavigate('admin')}
        aria-current={activeView === 'admin' ? 'page' : undefined}
        className={`mt-auto w-full flex items-center gap-2.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
          activeView === 'admin'
            ? 'text-white bg-white/[0.08]'
            : 'text-zinc-500 hover:text-zinc-200'
        }`}
      >
        <ShieldCheck className={`w-4 h-4 ${activeView === 'admin' ? 'text-[#FE2C55]' : ''}`} />
        Admin
      </button>
    </aside>
  );
}
