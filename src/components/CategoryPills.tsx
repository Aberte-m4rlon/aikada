import { Flame } from 'lucide-react';
import type { CategoryConfig } from '../types';
import { CategoryIcon } from './CategoryIcon';

interface CategoryPillsProps {
  categories: CategoryConfig[];
  selectedSlug: string;
  onSelect: (slug: string) => void;
}

const GENRE_LABELS: Record<string, string> = {
  'pinoy-drama': 'Pinoy Drama',
  revenge: 'Revenge',
  romance: 'Romance',
  comedy: 'Comedy',
  horror: 'Horror',
  'roblox-drama': 'Roblox Story Drama',
  'ai-mini-movies': 'AI Mini Movies',
  mystery: 'Mystery',
};

export function CategoryPills({ categories, selectedSlug, onSelect }: CategoryPillsProps) {
  const pills = categories.filter(
    (c) => c.is_active && !c.is_shorts && c.slug !== 'trending-dramas'
  );

  return (
    <div
      className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1 -mx-4 px-4 lg:mx-0 lg:px-0"
      role="tablist"
      aria-label="Drama genres"
    >
      <button
        type="button"
        role="tab"
        aria-selected={selectedSlug === 'all'}
        onClick={() => onSelect('all')}
        className={`shrink-0 inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs sm:text-sm font-bold transition-all cursor-pointer whitespace-nowrap min-h-[38px] ${
          selectedSlug === 'all'
            ? 'brand-gradient text-white brand-glow'
            : 'bg-[#181A22] text-zinc-300 border border-white/[0.08] hover:bg-[#232632] hover:text-white'
        }`}
      >
        <Flame className="w-4 h-4" aria-hidden="true" />
        All Dramas
      </button>

      {pills.map((cat) => {
        const active = selectedSlug === cat.slug;
        const label = GENRE_LABELS[cat.slug] || cat.name;
        return (
          <button
            key={cat.slug}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onSelect(cat.slug)}
            className={`shrink-0 inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs sm:text-sm font-bold transition-all cursor-pointer whitespace-nowrap min-h-[38px] ${
              active
                ? 'brand-gradient text-white brand-glow'
                : 'bg-[#181A22] text-zinc-300 border border-white/[0.08] hover:bg-[#232632] hover:text-white'
            }`}
          >
            <CategoryIcon name={cat.icon} className="w-3.5 h-3.5" />
            {label}
          </button>
        );
      })}
    </div>
  );
}
