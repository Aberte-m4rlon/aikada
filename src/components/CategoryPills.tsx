import { Flame } from 'lucide-react';
import type { CategoryConfig } from '../types';
import { CategoryIcon } from './CategoryIcon';

interface CategoryPillsProps {
  categories: CategoryConfig[];
  selectedSlug: string;
  onSelect: (slug: string) => void;
}

export function CategoryPills({ categories, selectedSlug, onSelect }: CategoryPillsProps) {
  const pills = categories.filter((c) => c.is_active && !c.is_shorts && c.slug !== 'trending');

  return (
    <div
      className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1 -mx-4 px-4 lg:mx-0 lg:px-0"
      role="tablist"
      aria-label="Video categories"
    >
      <button
        type="button"
        role="tab"
        aria-selected={selectedSlug === 'all'}
        onClick={() => onSelect('all')}
        className={`shrink-0 inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs sm:text-sm font-semibold transition-all cursor-pointer whitespace-nowrap min-h-[38px] ${
          selectedSlug === 'all'
            ? 'brand-gradient text-white brand-glow'
            : 'bg-[#171D28] text-slate-300 border border-white/[0.07] hover:bg-[#1E2636] hover:text-white'
        }`}
      >
        <Flame className="w-4 h-4" aria-hidden="true" />
        For You
      </button>

      {pills.map((cat) => {
        const active = selectedSlug === cat.slug;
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
                : 'bg-[#171D28] text-slate-300 border border-white/[0.07] hover:bg-[#1E2636] hover:text-white'
            }`}
          >
            <CategoryIcon name={cat.icon} className="w-3.5 h-3.5" />
            {cat.name.replace(/^AI\s+/i, (m) => (cat.slug === 'ai-movies' ? m : '')).replace(/\s+Stories$/i, '')}
          </button>
        );
      })}
    </div>
  );
}
