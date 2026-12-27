import { useMemo, useState } from 'react';
import {
  AlertCircle,
  Loader2,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import type {
  CategoryConfig,
  HomeFeedResponse,
  VideoItem,
  VideoProvider,
} from '../types';
import { CategoryPills } from './CategoryPills';
import { HeroCarousel } from './HeroCarousel';
import { VideoCard, VideoCardSkeleton } from './VideoCard';
import { VideoRow } from './VideoRow';

interface DiscoverViewProps {
  homeFeed: HomeFeedResponse | null;
  homeLoading: boolean;
  categories: CategoryConfig[];
  selectedCategory: string;
  onSelectCategory: (slug: string) => void;
  searchQuery: string;
  submittedQuery: string;
  onSearchChange: (q: string) => void;
  onSearchSubmit: (q: string) => void;
  onClearSearch: () => void;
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
  emptyReason?: string;
  notice?: string;
  onRetry: () => void;
  onPlay: (video: VideoItem, queue?: VideoItem[]) => void;
  onOpenDetails: (video: VideoItem) => void;
  getProgressPercent: (videoId: string) => number | undefined;
}

export function DiscoverView({
  homeFeed,
  homeLoading,
  categories,
  selectedCategory,
  onSelectCategory,
  searchQuery,
  submittedQuery,
  onSearchChange,
  onSearchSubmit,
  onClearSearch,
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
  emptyReason,
  notice,
  onRetry,
  onPlay,
  onOpenDetails,
  getProgressPercent,
}: DiscoverViewProps) {
  const { history } = useApp();
  const [filtersOpen, setFiltersOpen] = useState(false);

  const isSearchMode = Boolean(submittedQuery.trim());
  const isBrowseAll =
    !isSearchMode &&
    selectedCategory === 'all' &&
    provider === 'all' &&
    orientation === 'all' &&
    duration === 'any';

  const continueWatching = useMemo(
    () =>
      history
        .filter(
          (h) =>
            h.progressSeconds > 5 &&
            (h.durationSeconds === 0 || h.progressSeconds < h.durationSeconds - 20)
        )
        .map((h) => h.video),
    [history]
  );

  const browseSections = useMemo(
    () =>
      (homeFeed?.sections || []).filter(
        (s) => !s.category.is_shorts && s.category.slug !== 'trending-dramas' && s.videos.length > 0
      ),
    [homeFeed]
  );

  const hasNonDefaultFilters =
    order !== 'relevance' ||
    provider !== 'all' ||
    orientation !== 'all' ||
    duration !== 'any' ||
    selectedCategory !== 'all' ||
    isSearchMode;

  const isVerticalGrid =
    orientation === 'vertical' ||
    (videos.length > 0 &&
      videos.filter((v) => v.orientation === 'vertical').length >=
        Math.ceil(videos.length * 0.6));
  const gridCardVariant: 'poster' | 'landscape' = isVerticalGrid ? 'poster' : 'landscape';
  const gridColsClass = isVerticalGrid
    ? 'grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-3 sm:gap-4'
    : 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4';

  const handleResetFilters = () => {
    onClearSearch();
    onOrderChange('relevance');
    onProviderChange('all');
    onOrientationChange('all');
    onDurationChange('any');
    onSelectCategory('all');
    setFiltersOpen(false);
  };

  return (
    <div className="space-y-5">
      {/* Sticky Search + Genre Tabs */}
      <div className="sticky top-0 z-20 -mx-4 px-4 lg:-mx-7 lg:px-7 pt-2 pb-1 bg-[#0B0B0E]/92 backdrop-blur-xl space-y-2.5">
        <div className="flex items-center gap-2">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              onSearchSubmit(searchQuery);
            }}
            className="relative flex-1"
            role="search"
          >
            <Search
              className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-400 pointer-events-none"
              aria-hidden="true"
            />
            <label htmlFor="discover-search-input" className="visually-hidden">
              Search dramas
            </label>
            <input
              id="discover-search-input"
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search AI dramas..."
              className="w-full h-11 pl-10 pr-12 rounded-full bg-[#141419] border border-white/[0.08] text-sm text-white placeholder:text-zinc-500 focus:border-[#FE2C55] transition"
            />
            {(searchQuery || isSearchMode) && (
              <button
                type="button"
                onClick={onClearSearch}
                aria-label="Clear search"
                className="absolute right-1 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full flex items-center justify-center text-zinc-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </form>

          <button
            type="button"
            onClick={() => setFiltersOpen((v) => !v)}
            aria-pressed={filtersOpen}
            aria-label="Toggle filters"
            className={`relative w-11 h-11 rounded-full border flex items-center justify-center shrink-0 transition cursor-pointer ${
              filtersOpen
                ? 'bg-[#FE2C55] border-[#FE2C55] text-white'
                : 'bg-[#141419] border-white/[0.08] text-zinc-300 hover:text-white'
            }`}
          >
            <SlidersHorizontal className="w-4 h-4" />
            {hasNonDefaultFilters && !filtersOpen && (
              <span
                aria-hidden="true"
                className="absolute top-2 right-2 w-2 h-2 rounded-full bg-[#FE2C55]"
              />
            )}
          </button>
        </div>

        <CategoryPills
          categories={categories}
          selectedSlug={selectedCategory}
          onSelect={(slug) => {
            if (isSearchMode) onClearSearch();
            onSelectCategory(slug);
          }}
        />
      </div>

      {/* Collapsible Filter Drawer */}
      {filtersOpen && (
        <div className="flex flex-wrap items-center gap-2 p-3 rounded-2xl bg-[#141419] border border-white/[0.08]">
          <select
            aria-label="Sort"
            value={order}
            onChange={(e) => onOrderChange(e.target.value as 'relevance' | 'date' | 'viewCount')}
            className="h-10 px-3 rounded-xl bg-[#1D1D24] border border-white/10 text-xs font-semibold text-white cursor-pointer"
          >
            <option value="relevance">Trending</option>
            <option value="viewCount">Popular</option>
            <option value="date">Newest</option>
          </select>
          <select
            aria-label="Provider"
            value={provider}
            onChange={(e) => onProviderChange(e.target.value as 'all' | VideoProvider)}
            className="h-10 px-3 rounded-xl bg-[#1D1D24] border border-white/10 text-xs font-semibold text-white cursor-pointer"
          >
            <option value="all">All Sources</option>
            <option value="peertube">PeerTube (AI Films)</option>
            <option value="odysee">Odysee</option>
            <option value="pixabay">Pixabay</option>
            <option value="dailymotion">Dailymotion</option>
            <option value="pexels">Pexels</option>
          </select>
          <select
            aria-label="Format"
            value={orientation}
            onChange={(e) =>
              onOrientationChange(e.target.value as 'all' | 'vertical' | 'horizontal')
            }
            className="h-10 px-3 rounded-xl bg-[#1D1D24] border border-white/10 text-xs font-semibold text-white cursor-pointer"
          >
            <option value="all">All Formats</option>
            <option value="vertical">9:16 Shorts</option>
            <option value="horizontal">16:9 Movies</option>
          </select>
          <select
            aria-label="Length"
            value={duration}
            onChange={(e) =>
              onDurationChange(e.target.value as 'any' | 'short' | 'medium' | 'long')
            }
            className="h-10 px-3 rounded-xl bg-[#1D1D24] border border-white/10 text-xs font-semibold text-white cursor-pointer"
          >
            <option value="any">Any Length</option>
            <option value="short">Short</option>
            <option value="medium">Episode</option>
            <option value="long">Full Movie</option>
          </select>

          {hasNonDefaultFilters && (
            <button
              type="button"
              onClick={handleResetFilters}
              className="h-10 px-4 rounded-xl bg-white/[0.07] hover:bg-white/[0.14] text-xs font-bold text-[#FF8DA1] hover:text-white transition cursor-pointer ml-auto"
            >
              Reset
            </button>
          )}
        </div>
      )}

      {isBrowseAll ? (
        <div className="space-y-8">
          <HeroCarousel
            videos={homeFeed?.featured || []}
            loading={homeLoading}
            onPlay={(v) => onPlay(v, homeFeed?.featured || [v])}
            onOpenDetails={onOpenDetails}
          />

          {continueWatching.length > 0 && (
            <VideoRow
              title="Continue Watching"
              variant="landscape"
              videos={continueWatching}
              onPlay={(v) => onPlay(v, continueWatching)}
              onOpenDetails={onOpenDetails}
              getProgressPercent={getProgressPercent}
            />
          )}

          <VideoRow
            title="Trending"
            ranked
            loading={homeLoading}
            videos={homeFeed?.trending || []}
            onPlay={(v) => onPlay(v, homeFeed?.trending || [v])}
            onOpenDetails={onOpenDetails}
            limit={10}
            getProgressPercent={getProgressPercent}
          />

          <VideoRow
            title="New Releases"
            loading={homeLoading}
            videos={homeFeed?.newReleases || []}
            onPlay={(v) => onPlay(v, homeFeed?.newReleases || [v])}
            onOpenDetails={onOpenDetails}
            limit={12}
            getProgressPercent={getProgressPercent}
          />

          {browseSections.map((section) => (
            <VideoRow
              key={section.category.slug}
              title={section.category.name}
              videos={section.videos}
              onPlay={(v) => onPlay(v, section.videos)}
              onOpenDetails={onOpenDetails}
              onSeeAll={() => onSelectCategory(section.category.slug)}
              limit={12}
              getProgressPercent={getProgressPercent}
            />
          ))}
        </div>
      ) : (
        <div className="space-y-5">
          {notice && (
            <div
              role="alert"
              className="flex items-center gap-3 rounded-2xl bg-amber-500/12 border border-amber-400/25 px-4 py-3 text-xs text-amber-100"
            >
              <AlertCircle className="w-4 h-4 text-amber-300 shrink-0" />
              <p className="flex-1">{notice}</p>
              <button
                type="button"
                onClick={onRetry}
                className="font-bold text-amber-200 hover:underline cursor-pointer"
              >
                Retry
              </button>
            </div>
          )}

          {loading ? (
            <div aria-busy="true" className={gridColsClass}>
              {Array.from({ length: 8 }).map((_, i) => (
                <VideoCardSkeleton key={i} variant={gridCardVariant} />
              ))}
            </div>
          ) : videos.length === 0 ? (
            <div className="py-20 px-6 text-center space-y-3 max-w-md mx-auto">
              <h2 className="font-display font-bold text-lg text-white">No AI dramas found</h2>
              <p className="text-xs text-zinc-400">
                {emptyReason || `Try searching "billionaire", "revenge", or "werewolf".`}
              </p>
              <button
                type="button"
                onClick={handleResetFilters}
                className="mt-2 px-5 py-2 rounded-full bg-[#FE2C55] text-white text-xs font-bold cursor-pointer"
              >
                Back to Discover
              </button>
            </div>
          ) : (
            <>
              <div className={gridColsClass}>
                {videos.map((video) => (
                  <VideoCard
                    key={video.id}
                    video={video}
                    onPlay={(v) => onPlay(v, videos)}
                    onOpenDetails={onOpenDetails}
                    variant={gridCardVariant}
                    progressPercent={getProgressPercent(video.id)}
                  />
                ))}
              </div>

              {hasMore && (
                <div className="flex justify-center pt-2">
                  <button
                    type="button"
                    onClick={onLoadMore}
                    disabled={loadingMore}
                    className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-[#141419] border border-white/10 text-xs font-bold text-white hover:bg-[#1D1D24] disabled:opacity-50 cursor-pointer"
                  >
                    {loadingMore && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    {loadingMore ? 'Loading...' : 'Load More'}
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
