import { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Clock,
  Filter,
  Flame,
  History,
  Loader2,
  RefreshCw,
  Search,
  ShieldCheck,
  TrendingUp,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import type {
  CategoryConfig,
  HomeFeedResponse,
  ProviderStatusMap,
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
  totalFilteredOut: number;
  emptyReason?: string;
  notice?: string;
  cached?: boolean;
  providerStatus?: ProviderStatusMap | null;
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
  totalFilteredOut,
  emptyReason,
  notice,
  cached,
  providerStatus,
  onRetry,
  onPlay,
  onOpenDetails,
  getProgressPercent,
}: DiscoverViewProps) {
  const { history, preferences, recentSearches, removeRecentSearch } = useApp();
  const [searchFocused, setSearchFocused] = useState(false);

  const isSearchMode = Boolean(submittedQuery.trim());
  const isBrowseAll = !isSearchMode && selectedCategory === 'all' && provider === 'all' && orientation === 'all' && duration === 'any';

  const continueWatching = useMemo(
    () =>
      history
        .filter((h) => h.progressSeconds > 5 && (h.durationSeconds === 0 || h.progressSeconds < h.durationSeconds - 20))
        .map((h) => h.video),
    [history]
  );

  const recommended = useMemo(() => {
    const pool = [
      ...(homeFeed?.popularThisWeek || []),
      ...(homeFeed?.trending || []),
      ...(homeFeed?.sections.flatMap((s) => s.videos) || []),
    ];
    const seen = new Set<string>();
    const deduped = pool.filter((v) => {
      if (seen.has(v.id)) return false;
      seen.add(v.id);
      return true;
    });
    if (preferences.preferred_categories.length === 0) return deduped.slice(0, 12);
    const prefSet = new Set(preferences.preferred_categories);
    return [...deduped].sort(
      (a, b) => Number(prefSet.has(b.categorySlug)) - Number(prefSet.has(a.categorySlug))
    ).slice(0, 12);
  }, [homeFeed, preferences.preferred_categories]);

  const browseSections = useMemo(
    () =>
      (homeFeed?.sections || []).filter(
        (s) => !s.category.is_shorts && s.category.slug !== 'trending-dramas' && s.videos.length > 0
      ),
    [homeFeed]
  );

  const showRecentDropdown =
    searchFocused && !searchQuery.trim() && recentSearches.length > 0;

  return (
    <div className="space-y-6">
      {/* PineDrama Sticky Search & Genre Header */}
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h1 className="font-display font-extrabold text-2xl sm:text-3xl text-white tracking-tight flex items-center gap-2">
              {isSearchMode && (
                <button
                  type="button"
                  onClick={onClearSearch}
                  aria-label="Back to Discover"
                  className="w-9 h-9 rounded-full bg-[#1D1D24] hover:bg-[#262630] border border-white/10 text-white flex items-center justify-center cursor-pointer shrink-0"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
              )}
              <span className="truncate">
                {isSearchMode ? `Results for "${submittedQuery}"` : 'Discover'}
              </span>
            </h1>
            <p className="text-xs sm:text-sm text-zinc-400 mt-0.5">
              {isSearchMode
                ? 'Strict AI drama filtering active — unrelated stock footage and clips are excluded.'
                : 'Trending series, Pinoy AI dramas, revenge thrillers, romance & mini movies.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onRetry}
            disabled={loading}
            aria-label="Refresh dramas"
            className="w-10 h-10 rounded-full bg-[#1D1D24] hover:bg-[#262630] border border-white/10 text-white flex items-center justify-center disabled:opacity-50 cursor-pointer shrink-0"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>

        {/* Search Input + Recent Searches Popover */}
        <div className="relative max-w-2xl">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setSearchFocused(false);
              onSearchSubmit(searchQuery);
            }}
            className="relative"
          >
            <Search
              className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-400 pointer-events-none"
              aria-hidden="true"
            />
            <label htmlFor="discover-search-input" className="visually-hidden">
              Search AI dramas
            </label>
            <input
              id="discover-search-input"
              type="search"
              value={searchQuery}
              onFocus={() => setSearchFocused(true)}
              onBlur={() => window.setTimeout(() => setSearchFocused(false), 160)}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search AI dramas, Pinoy stories, revenge, horror, Roblox..."
              className="w-full h-12 pl-11 pr-28 rounded-full bg-[#141419] border border-white/10 text-sm text-white placeholder:text-zinc-500 focus:border-[#FE2C55] transition"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={onClearSearch}
                aria-label="Clear search"
                className="absolute right-[84px] top-1/2 -translate-y-1/2 p-1.5 rounded-full text-zinc-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
            <button
              type="submit"
              className="absolute right-1.5 top-1/2 -translate-y-1/2 px-4 h-9 rounded-full brand-gradient text-xs font-extrabold text-white cursor-pointer"
            >
              Search
            </button>
          </form>

          {showRecentDropdown && (
            <div className="absolute left-0 right-0 top-14 z-30 rounded-2xl bg-[#141419] border border-white/10 p-2 shadow-2xl">
              <p className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-zinc-500 flex items-center gap-1.5">
                <History className="w-3 h-3" /> Recent Searches
              </p>
              {recentSearches.map((term) => (
                <div
                  key={term}
                  className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl hover:bg-white/[0.06]"
                >
                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => {
                      onSearchChange(term);
                      onSearchSubmit(term);
                      setSearchFocused(false);
                    }}
                    className="flex-1 text-left text-xs sm:text-sm text-zinc-200 cursor-pointer truncate"
                  >
                    {term}
                  </button>
                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => removeRecentSearch(term)}
                    aria-label={`Remove ${term}`}
                    className="p-1 text-zinc-500 hover:text-white cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Genre Underline Tabs */}
        <CategoryPills
          categories={categories}
          selectedSlug={selectedCategory}
          onSelect={(slug) => {
            if (isSearchMode) onClearSearch();
            onSelectCategory(slug);
          }}
        />
      </div>

      {/* BROWSE MODE (Default Discover Landing) */}
      {isBrowseAll ? (
        <div className="space-y-9">
          <HeroCarousel
            videos={homeFeed?.featured || []}
            loading={homeLoading}
            onPlay={(v) => onPlay(v, homeFeed?.featured || [v])}
            onOpenDetails={onOpenDetails}
          />

          {continueWatching.length > 0 && (
            <VideoRow
              title="Continue Watching"
              icon="history"
              variant="landscape"
              videos={continueWatching}
              onPlay={(v) => onPlay(v, continueWatching)}
              onOpenDetails={onOpenDetails}
              getProgressPercent={getProgressPercent}
            />
          )}

          <VideoRow
            title="Trending Dramas"
            subtitle="Most-watched AI short dramas ranked right now"
            icon="flame"
            ranked
            loading={homeLoading}
            videos={homeFeed?.trending || []}
            onPlay={(v) => onPlay(v, homeFeed?.trending || [v])}
            onOpenDetails={onOpenDetails}
            onSeeAll={() => {
              onOrderChange('viewCount');
              onSelectCategory('pinoy-drama');
            }}
            limit={10}
            getProgressPercent={getProgressPercent}
          />

          <VideoRow
            title="Popular This Week"
            icon="sparkles"
            loading={homeLoading}
            videos={homeFeed?.popularThisWeek || []}
            onPlay={(v) => onPlay(v, homeFeed?.popularThisWeek || [v])}
            onOpenDetails={onOpenDetails}
            limit={12}
            getProgressPercent={getProgressPercent}
          />

          <VideoRow
            title="New Releases"
            icon="zap"
            loading={homeLoading}
            videos={homeFeed?.newReleases || homeFeed?.latestEpisodes || []}
            onPlay={(v) => onPlay(v, homeFeed?.newReleases || [v])}
            onOpenDetails={onOpenDetails}
            limit={12}
            getProgressPercent={getProgressPercent}
          />

          {recommended.length > 0 && (
            <VideoRow
              title="Recommended For You"
              icon="heart"
              videos={recommended}
              onPlay={(v) => onPlay(v, recommended)}
              onOpenDetails={onOpenDetails}
              limit={12}
              getProgressPercent={getProgressPercent}
            />
          )}

          {browseSections.map((section) => (
            <VideoRow
              key={section.category.slug}
              title={section.category.name}
              icon={section.category.icon}
              videos={section.videos}
              onPlay={(v) => onPlay(v, section.videos)}
              onOpenDetails={onOpenDetails}
              onSeeAll={() => onSelectCategory(section.category.slug)}
              limit={12}
              getProgressPercent={getProgressPercent}
            />
          ))}

          {/* Full Poster Grid Showcase */}
          {recommended.length > 0 && (
            <section className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display font-extrabold text-lg sm:text-xl text-white">
                  Explore All Posters
                </h2>
                <button
                  type="button"
                  onClick={() => onSelectCategory('pinoy-drama')}
                  className="text-xs font-bold text-[#FF6B85] hover:text-white cursor-pointer"
                >
                  Filter Grid →
                </button>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-3.5 sm:gap-4">
                {recommended.slice(0, 10).map((video) => (
                  <VideoCard
                    key={`grid-${video.id}`}
                    video={video}
                    variant="poster"
                    onPlay={(v) => onPlay(v, recommended)}
                    onOpenDetails={onOpenDetails}
                    progressPercent={getProgressPercent(video.id)}
                  />
                ))}
              </div>
            </section>
          )}
        </div>
      ) : (
        /* SEARCH RESULTS / FILTERED CATEGORY GRID MODE */
        <div className="space-y-5">
          {/* Quick Sort Pills */}
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { label: 'Trending', order: 'relevance', icon: Flame },
                { label: 'Popular', order: 'viewCount', icon: TrendingUp },
                { label: 'Newest', order: 'date', icon: Clock },
              ] as const
            ).map(({ label, order: o, icon: Icon }) => {
              const active = order === o;
              return (
                <button
                  key={label}
                  type="button"
                  onClick={() => onOrderChange(o)}
                  className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold border transition cursor-pointer ${
                    active
                      ? 'bg-[#FE2C55]/20 border-[#FE2C55]/60 text-white'
                      : 'bg-[#141419] border-white/[0.08] text-zinc-400 hover:text-white'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 text-[#FE2C55]" />
                  {label}
                </button>
              );
            })}
          </div>

          {/* Filter Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#141419] border border-white/[0.08] p-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-400 px-1">
                <Filter className="w-3.5 h-3.5" aria-hidden="true" />
                Filters:
              </span>
              <select
                aria-label="Filter by provider"
                value={provider}
                onChange={(e) => onProviderChange(e.target.value as 'all' | VideoProvider)}
                className="h-9 px-3 rounded-xl bg-[#1D1D24] border border-white/10 text-xs font-semibold text-white cursor-pointer"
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
                aria-label="Filter by format"
                value={orientation}
                onChange={(e) =>
                  onOrientationChange(e.target.value as 'all' | 'vertical' | 'horizontal')
                }
                className="h-9 px-3 rounded-xl bg-[#1D1D24] border border-white/10 text-xs font-semibold text-white cursor-pointer"
              >
                <option value="all">All Formats</option>
                <option value="horizontal">16:9 Mini Movies</option>
                <option value="vertical">9:16 Vertical Shorts</option>
              </select>

              <select
                aria-label="Filter by length"
                value={duration}
                onChange={(e) =>
                  onDurationChange(e.target.value as 'any' | 'short' | 'medium' | 'long')
                }
                className="h-9 px-3 rounded-xl bg-[#1D1D24] border border-white/10 text-xs font-semibold text-white cursor-pointer"
              >
                <option value="any">Any Length</option>
                <option value="short">Short (&lt; 4 min)</option>
                <option value="medium">Episode (4–20 min)</option>
                <option value="long">Full Movie (&gt; 20 min)</option>
              </select>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-400">
              <span>{loading ? 'Searching...' : `${videos.length} verified dramas`}</span>
              {totalFilteredOut > 0 && !loading && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#FE2C55]/15 text-[#FF8DA1] text-[10px] font-bold">
                  <ShieldCheck className="w-3 h-3" />
                  {totalFilteredOut} filtered out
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

          {loading ? (
            <div
              aria-busy="true"
              className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-3.5 sm:gap-4"
            >
              {Array.from({ length: 10 }).map((_, i) => (
                <VideoCardSkeleton key={i} variant="poster" />
              ))}
            </div>
          ) : videos.length === 0 ? (
            <div className="rounded-3xl bg-[#141419] border border-white/[0.08] py-16 px-6 text-center max-w-2xl mx-auto">
              <div className="mx-auto w-14 h-14 rounded-2xl bg-[#FE2C55]/15 border border-[#FE2C55]/35 flex items-center justify-center text-[#FE2C55] mb-4">
                <ShieldCheck className="w-7 h-7" />
              </div>
              <h2 className="font-display font-bold text-xl text-white">
                No Verified AI Dramas Found
              </h2>
              <p className="mt-2 text-sm text-zinc-400 leading-relaxed">
                {emptyReason ||
                  `No verified AI-generated dramas matched "${submittedQuery || searchQuery || 'this filter'}". AIKADA strictly excludes nature, travel, cooking, sports, music, tutorials, stock footage, and unrelated videos.`}
              </p>
              <div className="mt-6 flex flex-wrap justify-center gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    onClearSearch();
                    onProviderChange('all');
                    onOrientationChange('all');
                    onDurationChange('any');
                    onSelectCategory('pinoy-drama');
                  }}
                  className="px-5 py-2.5 rounded-full brand-gradient text-white text-sm font-bold cursor-pointer"
                >
                  Browse Pinoy Dramas
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClearSearch();
                    onProviderChange('all');
                    onOrientationChange('all');
                    onSelectCategory('all');
                  }}
                  className="px-5 py-2.5 rounded-full bg-[#1D1D24] border border-white/10 text-white text-sm font-semibold hover:bg-[#262630] cursor-pointer"
                >
                  Back to Discover
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-3.5 sm:gap-4">
                {videos.map((video) => (
                  <VideoCard
                    key={video.id}
                    video={video}
                    onPlay={(v) => onPlay(v, videos)}
                    onOpenDetails={onOpenDetails}
                    variant="poster"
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
                    className="inline-flex items-center gap-2 px-7 py-3 rounded-full bg-[#1D1D24] border border-[#FE2C55]/45 text-sm font-bold text-white hover:bg-[#FE2C55]/20 transition disabled:opacity-50 cursor-pointer"
                  >
                    {loadingMore && <Loader2 className="w-4 h-4 animate-spin" />}
                    {loadingMore ? 'Loading more dramas...' : 'Load More Dramas'}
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
