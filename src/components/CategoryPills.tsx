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
      className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto no-scrollbar border-b border-white/[0.08] -mx-4 px-4 lg:mx-0 lg:px-0"
      role="tablist"
      aria-label="Drama genres"
    >
      <button
        type="button"
        role="tab"
        aria-selected={selectedSlug === 'all'}
        onClick={() => onSelect('all')}
        className={`shrink-0 inline-flex items-center gap-1.5 px-3 py-2.5 text-xs sm:text-sm font-bold transition-colors cursor-pointer whitespace-nowrap min-h-[42px] ${
          selectedSlug === 'all'
            ? 'pine-tab-active text-white'
            : 'text-zinc-400 hover:text-zinc-100'
        }`}
      >
        <Flame className={`w-4 h-4 ${selectedSlug === 'all' ? 'text-[#FE2C55]' : ''}`} aria-hidden="true" />
        All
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
            className={`shrink-0 inline-flex items-center gap-1.5 px-3 py-2.5 text-xs sm:text-sm font-bold transition-colors cursor-pointer whitespace-nowrap min-h-[42px] ${
              active
                ? 'pine-tab-active text-white'
                : 'text-zinc-400 hover:text-zinc-100'
            }`}
          >
            <CategoryIcon name={cat.icon} className={`w-3.5 h-3.5 ${active ? 'text-[#FE2C55]' : ''}`} />
            {label}
          </button>
        );
      })}
    </div>
  );
}
