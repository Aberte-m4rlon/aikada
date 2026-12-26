import { AlertCircle, Compass, Filter, RefreshCw, Search } from 'lucide-react';
import type { CategoryConfig, VideoItem } from '../types';
import { CategoryPills } from './CategoryPills';
import { VideoCard, VideoCardSkeleton } from './VideoCard';

const QUICK_TERMS = [
  'Pinoy AI drama',
  'AI Filipino stories',
  'AI revenge drama',
  'AI comedy videos',
  'AI horror stories',
  'Roblox Filipino stories',
  'AI animated movies',
  'AI short films',
];

interface ExploreViewProps {
  categories: CategoryConfig[];
  selectedCategory: string;
  onSelectCategory: (slug: string) => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onSearchSubmit: (q: string) => void;
  order: 'relevance' | 'date' | 'viewCount';
  onOrderChange: (o: 'relevance' | 'date' | 'viewCount') => void;
  duration: 'any' | 'short' | 'medium' | 'long';
  onDurationChange: (d: 'any' | 'short' | 'medium' | 'long') => void;
  videos: VideoItem[];
  loading: boolean;
  notice?: string;
  cached?: boolean;
  onRetry: () => void;
  onPlay: (video: VideoItem) => void;
  getProgressPercent: (videoId: string) => number | undefined;
}

export function ExploreView({
  categories,
  selectedCategory,
  onSelectCategory,
  searchQuery,
  onSearchChange,
  onSearchSubmit,
  order,
  onOrderChange,
  duration,
  onDurationChange,
  videos,
  loading,
  notice,
  cached,
  onRetry,
  onPlay,
  getProgressPercent,
}: ExploreViewProps) {
  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2.5 font-display font-extrabold text-2xl sm:text-3xl text-white">
            <Compass className="w-7 h-7 text-[#A78BFA]" aria-hidden="true" />
            Explore AI Stories
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-slate-400">
            Live discovery powered by YouTube Data API v3 · Filter by category, length, and popularity.
          </p>
        </div>

        <button
          type="button"
          onClick={onRetry}
          disabled={loading}
          className="w-fit inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#171D28] border border-white/10 text-xs sm:text-sm font-semibold text-white hover:bg-[#1E2636] disabled:opacity-50 transition cursor-pointer"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          Refresh Results
        </button>
      </div>

      {/* Category chips */}
      <CategoryPills
        categories={categories}
        selectedSlug={selectedCategory}
        onSelect={onSelectCategory}
      />

      {/* Quick search terms */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mr-1">
          Popular:
        </span>
        {QUICK_TERMS.map((term) => (
          <button
            key={term}
            type="button"
            onClick={() => {
              onSearchChange(term);
              onSearchSubmit(term);
            }}
            className="px-3 py-1 rounded-full bg-white/[0.05] hover:bg-[#8B5CF6]/25 border border-white/[0.07] text-xs font-medium text-slate-300 hover:text-white transition cursor-pointer"
          >
            {term}
          </button>
        ))}
      </div>

      {/* Filters bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#111622] border border-white/[0.07] p-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-400 px-1">
            <Filter className="w-3.5 h-3.5" aria-hidden="true" />
            Sort:
          </span>
          <select
            aria-label="Sort videos"
            value={order}
            onChange={(e) => onOrderChange(e.target.value as 'relevance' | 'date' | 'viewCount')}
            className="h-9 px-3 rounded-xl bg-[#171D28] border border-white/10 text-xs font-semibold text-white cursor-pointer"
          >
            <option value="relevance">Relevance</option>
            <option value="date">Recently Published</option>
            <option value="viewCount">Most Viewed</option>
          </select>

          <select
            aria-label="Filter by video duration"
            value={duration}
            onChange={(e) => onDurationChange(e.target.value as 'any' | 'short' | 'medium' | 'long')}
            className="h-9 px-3 rounded-xl bg-[#171D28] border border-white/10 text-xs font-semibold text-white cursor-pointer"
          >
            <option value="any">Any Duration</option>
            <option value="short">Short (&lt; 4 min)</option>
            <option value="medium">Medium (4–20 min)</option>
            <option value="long">Full Movie (&gt; 20 min)</option>
          </select>
        </div>

        <div className="text-xs text-slate-400">
          {loading ? 'Searching YouTube...' : `${videos.length} real videos`}
          {cached && !loading && (
            <span className="ml-2 px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 text-[10px] font-bold">
              Cached
            </span>
          )}
        </div>
      </div>

      {/* API Quota / Error Banner */}
      {notice && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-2xl bg-amber-500/12 border border-amber-400/30 p-4 text-xs sm:text-sm text-amber-100"
        >
          <AlertCircle className="w-5 h-5 text-amber-300 shrink-0 mt-0.5" aria-hidden="true" />
          <div className="flex-1">
            <p className="font-semibold">{notice}</p>
          </div>
          <button
            type="button"
            onClick={onRetry}
            className="px-3 py-1 rounded-full bg-amber-400/20 hover:bg-amber-400/30 text-amber-200 text-xs font-bold cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      {/* Results Grid */}
      {loading ? (
        <div
          aria-busy="true"
          className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-4"
        >
          {Array.from({ length: 8 }).map((_, i) => (
            <VideoCardSkeleton key={i} />
          ))}
        </div>
      ) : videos.length === 0 ? (
        <div className="rounded-3xl bg-[#111622] border border-white/[0.07] py-16 px-6 text-center">
          <div className="mx-auto w-14 h-14 rounded-2xl bg-[#8B5CF6]/15 border border-[#8B5CF6]/30 flex items-center justify-center text-[#A78BFA] mb-4">
            <Search className="w-7 h-7" />
          </div>
          <h2 className="font-display font-bold text-lg text-white">No matching videos found</h2>
          <p className="mt-1.5 text-sm text-slate-400 max-w-md mx-auto">
            {searchQuery
              ? `We couldn't find public YouTube videos for "${searchQuery}". Try another keyword or clear filters.`
              : 'Pick a category chip or search above to discover AI stories.'}
          </p>
          <button
            type="button"
            onClick={() => {
              onSearchChange('');
              onSelectCategory('pinoy-drama');
              onOrderChange('relevance');
              onDurationChange('any');
            }}
            className="mt-5 px-5 py-2.5 rounded-full brand-gradient text-white text-sm font-bold cursor-pointer"
          >
            Browse Pinoy AI Drama
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-4">
          {videos.map((video) => (
            <VideoCard
              key={video.id}
              video={video}
              onPlay={onPlay}
              progressPercent={getProgressPercent(video.id)}
            />
          ))}
        </div>
      )}
    </div>
  );
}
