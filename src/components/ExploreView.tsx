import {
  AlertCircle,
  Compass,
  Filter,
  Loader2,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import type { CategoryConfig, ProviderStatusMap, VideoItem, VideoProvider } from '../types';
import { CategoryPills } from './CategoryPills';
import { VideoCard, VideoCardSkeleton } from './VideoCard';

const QUICK_TERMS = [
  'Pinoy AI drama',
  'AI Filipino drama',
  'AI revenge story',
  'AI love story',
  'AI horror drama',
  'AI family drama',
  'AI school drama',
  'AI short movie',
  'Roblox Tagalog story',
];

interface ExploreViewProps {
  categories: CategoryConfig[];
  selectedCategory: string;
  onSelectCategory: (slug: string) => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onSearchSubmit: (q: string) => void;
  provider: 'all' | VideoProvider;
  onProviderChange: (p: 'all' | VideoProvider) => void;
  orientation: 'all' | 'vertical' | 'horizontal';
  onOrientationChange: (o: 'all' | 'vertical' | 'horizontal') => void;
  order: 'relevance' | 'date' | 'viewCount';
  onOrderChange: (o: 'relevance' | 'date' | 'viewCount') => void;
  duration: 'any' | 'short' | 'medium' | 'long';
  onDurationChange: (d: 'any' | 'short' | 'medium' | 'long') => void;
  videos: VideoItem[];
  loading: boolean;
  loadingMore: boolean;
  hasMore: boolean;
  onLoadMore: () => void;
  totalFilteredOut: number;
  emptyReason?: string;
  notice?: string;
  cached?: boolean;
  providerStatus?: ProviderStatusMap | null;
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
  provider,
  onProviderChange,
  orientation,
  onOrientationChange,
  order,
  onOrderChange,
  duration,
  onDurationChange,
  videos,
  loading,
  loadingMore,
  hasMore,
  onLoadMore,
  totalFilteredOut,
  emptyReason,
  notice,
  cached,
  providerStatus,
  onRetry,
  onPlay,
  getProgressPercent,
}: ExploreViewProps) {
  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2.5 font-display font-extrabold text-2xl sm:text-3xl text-white">
            <Compass className="w-7 h-7 text-[#EC4899]" aria-hidden="true" />
            Explore Verified AI Dramas
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-slate-400">
            Unified 3-provider discovery (YouTube, Pexels, Pixabay) with strict AI drama relevance filtering.
          </p>
        </div>

        <button
          type="button"
          onClick={onRetry}
          disabled={loading}
          className="w-fit inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#141926] border border-white/10 text-xs sm:text-sm font-semibold text-white hover:bg-[#1E263B] disabled:opacity-50 transition cursor-pointer"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {/* Category pills */}
      <CategoryPills
        categories={categories}
        selectedSlug={selectedCategory}
        onSelect={onSelectCategory}
      />

      {/* Quick curated search terms */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mr-1">
          Curated:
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
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#0E111A] border border-white/[0.07] p-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-400 px-1">
            <Filter className="w-3.5 h-3.5" aria-hidden="true" />
            Filters:
          </span>

          <select
            aria-label="Filter by provider"
            value={provider}
            onChange={(e) => onProviderChange(e.target.value as 'all' | VideoProvider)}
            className="h-9 px-3 rounded-xl bg-[#141926] border border-white/10 text-xs font-semibold text-white cursor-pointer"
          >
            <option value="all">All Providers</option>
            <option value="youtube">YouTube</option>
            <option value="pexels">
              Pexels {providerStatus && !providerStatus.pexels.configured ? '(Key Needed)' : ''}
            </option>
            <option value="pixabay">
              Pixabay {providerStatus && !providerStatus.pixabay.configured ? '(Key Needed)' : ''}
            </option>
          </select>

          <select
            aria-label="Filter by orientation format"
            value={orientation}
            onChange={(e) =>
              onOrientationChange(e.target.value as 'all' | 'vertical' | 'horizontal')
            }
            className="h-9 px-3 rounded-xl bg-[#141926] border border-white/10 text-xs font-semibold text-white cursor-pointer"
          >
            <option value="all">All Formats</option>
            <option value="horizontal">16:9 Movies & Series</option>
            <option value="vertical">9:16 Vertical Reels</option>
          </select>

          <select
            aria-label="Sort videos"
            value={order}
            onChange={(e) => onOrderChange(e.target.value as 'relevance' | 'date' | 'viewCount')}
            className="h-9 px-3 rounded-xl bg-[#141926] border border-white/10 text-xs font-semibold text-white cursor-pointer"
          >
            <option value="relevance">Relevance</option>
            <option value="date">Latest Published</option>
            <option value="viewCount">Most Viewed</option>
          </select>

          <select
            aria-label="Filter by duration"
            value={duration}
            onChange={(e) =>
              onDurationChange(e.target.value as 'any' | 'short' | 'medium' | 'long')
            }
            className="h-9 px-3 rounded-xl bg-[#141926] border border-white/10 text-xs font-semibold text-white cursor-pointer"
          >
            <option value="any">Any Length</option>
            <option value="short">Short (&lt; 4 min)</option>
            <option value="medium">Episode (4–20 min)</option>
            <option value="long">Mini Movie (&gt; 20 min)</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
          <span>{loading ? 'Filtering...' : `${videos.length} verified`}</span>
          {totalFilteredOut > 0 && !loading && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#8B5CF6]/15 text-[#D8B4FE] text-[10px] font-bold">
              <ShieldCheck className="w-3 h-3" />
              {totalFilteredOut} unrelated removed
            </span>
          )}
          {cached && !loading && (
            <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 text-[10px] font-bold">
              Cached
            </span>
          )}
        </div>
      </div>

      {notice && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-2xl bg-amber-500/12 border border-amber-400/30 p-4 text-xs sm:text-sm text-amber-100"
        >
          <AlertCircle className="w-5 h-5 text-amber-300 shrink-0 mt-0.5" aria-hidden="true" />
          <p className="flex-1">{notice}</p>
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
        <div className="rounded-3xl bg-[#0E111A] border border-white/[0.08] py-16 px-6 text-center max-w-2xl mx-auto">
          <div className="mx-auto w-14 h-14 rounded-2xl bg-[#8B5CF6]/15 border border-[#8B5CF6]/35 flex items-center justify-center text-[#C4B5FD] mb-4">
            <ShieldCheck className="w-7 h-7" />
          </div>
          <h2 className="font-display font-bold text-xl text-white">
            No Verified AI Dramas Found
          </h2>
          <p className="mt-2 text-sm text-slate-400 leading-relaxed">
            {emptyReason ||
              `No verified AI-generated dramas matched "${searchQuery || 'this filter'}". AIKADA strictly excludes nature, travel, cooking, sports, music, tutorials, stock footage, and unrelated videos.`}
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                onSearchChange('');
                onProviderChange('all');
                onOrientationChange('all');
                onDurationChange('any');
                onSelectCategory('pinoy-drama');
              }}
              className="px-5 py-2.5 rounded-full brand-gradient text-white text-sm font-bold cursor-pointer"
            >
              Browse Pinoy AI Dramas
            </button>
            <button
              type="button"
              onClick={() => {
                onSearchChange('');
                onProviderChange('all');
                onOrientationChange('horizontal');
                onSelectCategory('ai-mini-movies');
              }}
              className="px-5 py-2.5 rounded-full bg-white/10 text-white text-sm font-semibold hover:bg-white/20 cursor-pointer"
            >
              Explore Mini Movies
            </button>
          </div>
        </div>
      ) : (
        <>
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

          {hasMore && (
            <div className="flex justify-center pt-4">
              <button
                type="button"
                onClick={onLoadMore}
                disabled={loadingMore}
                className="inline-flex items-center gap-2 px-7 py-3 rounded-full bg-[#141926] border border-[#8B5CF6]/40 text-sm font-bold text-white hover:bg-[#8B5CF6]/20 transition disabled:opacity-50 cursor-pointer"
              >
                {loadingMore && <Loader2 className="w-4 h-4 animate-spin" />}
                {loadingMore ? 'Loading more dramas...' : 'Load More AI Dramas'}
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
