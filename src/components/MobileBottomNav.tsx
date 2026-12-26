import { Bookmark, Compass, Home, PlaySquare, User } from 'lucide-react';
import type { AppView } from '../types';

interface MobileBottomNavProps {
  activeView: AppView;
  onNavigate: (view: AppView) => void;
}

const ITEMS: Array<{ id: AppView; label: string; icon: typeof Home }> = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'shorts', label: 'Reels', icon: PlaySquare },
  { id: 'explore', label: 'Explore', icon: Compass },
  { id: 'library', label: 'Library', icon: Bookmark },
  { id: 'profile', label: 'Profile', icon: User },
];

export function MobileBottomNav({ activeView, onNavigate }: MobileBottomNavProps) {
  return (
    <nav
      aria-label="Mobile navigation"
      className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-[#07090F]/95 backdrop-blur-xl border-t border-white/[0.08] pb-safe"
    >
      <ul className="grid grid-cols-5 items-center h-16 px-1">
        {ITEMS.map(({ id, label, icon: Icon }) => {
          const isActive =
            activeView === id ||
            (id === 'explore' && activeView === 'movies') ||
            (id === 'library' && (activeView === 'history' || activeView === 'favorites')) ||
            (id === 'profile' && activeView === 'admin');
          return (
            <li key={id} className="flex justify-center">
              <button
                type="button"
                onClick={() => onNavigate(id)}
                aria-current={isActive ? 'page' : undefined}
                className={`relative flex flex-col items-center justify-center gap-1 min-w-[56px] min-h-[46px] rounded-xl transition cursor-pointer ${
                  isActive ? 'text-white' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute -top-1.5 w-8 h-1 rounded-full brand-gradient"
                  />
                )}
                <Icon
                  className={`w-5 h-5 ${isActive ? 'text-[#EC4899]' : ''}`}
                  aria-hidden="true"
                />
                <span className="text-[11px] font-semibold leading-none">{label}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
