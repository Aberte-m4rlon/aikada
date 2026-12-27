import { Bell, Compass, Home, User } from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { AppView } from '../types';

interface MobileBottomNavProps {
  activeView: AppView;
  onNavigate: (view: AppView) => void;
}

const ITEMS: Array<{ view: AppView; label: string; icon: typeof Home }> = [
  { view: 'home', label: 'Home', icon: Home },
  { view: 'discover', label: 'Discover', icon: Compass },
  { view: 'inbox', label: 'Inbox', icon: Bell },
  { view: 'profile', label: 'Profile', icon: User },
];

export function MobileBottomNav({ activeView, onNavigate }: MobileBottomNavProps) {
  const { unreadCount } = useApp();

  if (activeView === 'player' || activeView === 'auth') return null;

  const isActiveTab = (view: AppView) => {
    if (view === 'discover') return activeView === 'discover' || activeView === 'details';
    if (view === 'profile') return activeView === 'profile' || activeView === 'library' || activeView === 'admin';
    return activeView === view;
  };

  return (
    <nav
      aria-label="Mobile navigation"
      className={`lg:hidden fixed bottom-0 inset-x-0 z-40 pb-safe border-t ${
        activeView === 'home'
          ? 'bg-black/95 border-white/10'
          : 'bg-[#0B0B0E]/95 backdrop-blur-xl border-white/[0.08]'
      }`}
    >
      <ul className="grid grid-cols-4 h-16">
        {ITEMS.map(({ view, label, icon: Icon }) => {
          const active = isActiveTab(view);
          return (
            <li key={view}>
              <button
                type="button"
                onClick={() => onNavigate(view)}
                aria-current={active ? 'page' : undefined}
                className={`relative w-full h-full flex flex-col items-center justify-center gap-1 text-[10px] font-bold transition-colors cursor-pointer ${
                  active ? 'text-white' : 'text-zinc-500 hover:text-zinc-300'
                }`}
              >
                <span className="relative">
                  <Icon
                    className={`w-5 h-5 transition-transform ${
                      active ? 'text-[#FE2C55] scale-110' : ''
                    }`}
                    aria-hidden="true"
                  />
                  {view === 'inbox' && unreadCount > 0 && (
                    <span
                      aria-label={`${unreadCount} unread notifications`}
                      className="absolute -top-1.5 -right-2 min-w-[16px] h-4 px-1 rounded-full bg-[#FE2C55] text-[9px] font-extrabold text-white flex items-center justify-center tabular-nums"
                    >
                      {unreadCount > 9 ? '9+' : unreadCount}
                    </span>
                  )}
                </span>
                <span>{label}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
