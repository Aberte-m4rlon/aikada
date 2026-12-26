import { Flame } from 'lucide-react';
import type { CategoryConfig } from '../types';
import { CategoryIcon } from './CategoryIcon';

interface CategoryPillsProps {
  categories: CategoryConfig[];
  selectedSlug: string;
  onSelect: (slug: string) => void;
}

const SHORT_LABELS: Record<string, string> = {
  'pinoy-drama': 'Pinoy Drama',
  'ai-romance': 'Romance',
  'ai-revenge': 'Revenge',
  'ai-horror': 'Horror',
  'ai-family': 'Family',
  'ai-school': 'School',
  'roblox-drama': 'Roblox Stories',
  'ai-mini-movies': 'Mini Movies',
};

export function CategoryPills({ categories, selectedSlug, onSelect }: CategoryPillsProps) {
  const pills = categories.filter(
    (c) => c.is_active && !c.is_shorts && c.slug !== 'trending-dramas'
  );

  return (
    <div
      className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1 -mx-4 px-4 lg:mx-0 lg:px-0"
      role="tablist"
      aria-label="AI Drama categories"
    >
      <button
        type="button"
        role="tab"
        aria-selected={selectedSlug === 'all'}
        onClick={() => onSelect('all')}
        className={`shrink-0 inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs sm:text-sm font-semibold transition-all cursor-pointer whitespace-nowrap min-h-[38px] ${
          selectedSlug === 'all'
            ? 'brand-gradient text-white brand-glow'
            : 'bg-[#111520] text-slate-300 border border-white/[0.08] hover:bg-[#192030] hover:text-white'
        }`}
      >
        <Flame className="w-4 h-4" aria-hidden="true" />
        For You
      </button>

      {pills.map((cat) => {
        const active = selectedSlug === cat.slug;
        const label = SHORT_LABELS[cat.slug] || cat.name;
        return (
          <button
            key={cat.slug}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onSelect(cat.slug)}
            className={`shrink-0 inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs sm:text-sm font-semibold transition-all cursor-pointer whitespace-nowrap min-h-[38px] ${
              active
                ? 'brand-gradient text-white brand-glow'
                : 'bg-[#111520] text-slate-300 border border-white/[0.08] hover:bg-[#192030] hover:text-white'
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
