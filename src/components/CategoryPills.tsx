import type { CategoryConfig } from '../types';

interface CategoryPillsProps {
  categories: CategoryConfig[];
  selectedSlug: string;
  onSelect: (slug: string) => void;
}

export function CategoryPills({ categories, selectedSlug, onSelect }: CategoryPillsProps) {
  const pills = categories.filter(
    (c) => c.is_active && !c.is_shorts && c.slug !== 'trending-dramas'
  );

  return (
    <div
      className="scroll-fade-x flex items-center gap-4 sm:gap-5 overflow-x-auto no-scrollbar border-b border-white/[0.07] -mx-4 px-4 scroll-pl-4 lg:mx-0 lg:px-0 lg:scroll-pl-0"
      role="tablist"
      aria-label="Drama genres"
    >
      <button
        type="button"
        role="tab"
        aria-selected={selectedSlug === 'all'}
        onClick={() => onSelect('all')}
        className={`shrink-0 py-2.5 text-[13px] sm:text-sm font-bold transition-colors cursor-pointer whitespace-nowrap ${
          selectedSlug === 'all'
            ? 'pine-tab-active text-white'
            : 'text-zinc-400 hover:text-zinc-100'
        }`}
      >
        All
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
            className={`shrink-0 py-2.5 text-[13px] sm:text-sm font-bold transition-colors cursor-pointer whitespace-nowrap ${
              active
                ? 'pine-tab-active text-white'
                : 'text-zinc-400 hover:text-zinc-100'
            }`}
          >
            {cat.name}
          </button>
        );
      })}
    </div>
  );
}
