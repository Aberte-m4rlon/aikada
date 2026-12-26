import { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertCircle, Clock, Film, ShieldCheck, Sparkles, Youtube } from 'lucide-react';
import { AdminSettingsView } from './components/AdminSettingsView';
import { AuthDialog } from './components/AuthDialog';
import { CategoryPills } from './components/CategoryPills';
import { DesktopSidebar } from './components/DesktopSidebar';
import { ExploreView } from './components/ExploreView';
import { HeroCarousel } from './components/HeroCarousel';
import { LibraryViews } from './components/LibraryViews';
import { MobileBottomNav } from './components/MobileBottomNav';
import { ProfileView } from './components/ProfileView';
import { PwaInstallDialog } from './components/PwaInstallDialog';
import { ShortsFeed } from './components/ShortsFeed';
import { ToastContainer } from './components/ToastContainer';
import { TopHeader } from './components/TopHeader';
import { VideoCard } from './components/VideoCard';
import { VideoRow } from './components/VideoRow';
import { WatchDialog } from './components/WatchDialog';
import { useApp } from './context/AppContext';
import { usePwaInstall } from './hooks/usePwaInstall';
import { discoverVideos, getHomeFeed } from './lib/api';
import type {
  AppView,
  HomeFeedResponse,
  ProviderStatusMap,
  VideoItem,
  VideoProvider,
} from './types';

function readInitialView(): AppView {
  if (typeof window === 'undefined') return 'home';
  const params = new URLSearchParams(window.location.search);
  const v = params.get('view');
  if (
    v === 'home' ||
    v === 'explore' ||
    v === 'shorts' ||
    v === 'movies' ||
    v === 'library' ||
    v === 'history' ||
    v === 'favorites' ||
    v === 'profile' ||
    v === 'admin'
  ) {
    return v;
  }
  return 'home';
}

export default function App() {
  const { favorites, history, preferences, isAdmin, addRecentSearch, pushToast } = useApp();
  const pwa = usePwaInstall();

  const [activeView, setActiveView] = useState<AppView>(readInitialView);
  const [selectedHomeCategory, setSelectedHomeCategory] = useState<string>('all');

  // Home feed state
  const [homeData, setHomeData] = useState<HomeFeedResponse | null>(null);
  const [homeLoading, setHomeLoading] = useState(true);
  const [homeError, setHomeError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  // Explore / Search state (3-provider + orientation + pagination)
  const [searchInput, setSearchInput] = useState('');
  const [exploreQuery, setExploreQuery] = useState('');
  const [exploreCategory, setExploreCategory] = useState('all');
  const [exploreProvider, setExploreProvider] = useState<'all' | VideoProvider>('all');
  const [exploreOrientation, setExploreOrientation] = useState<'all' | 'vertical' | 'horizontal'>(
    'all'
  );
  const [exploreOrder, setExploreOrder] = useState<'relevance' | 'date' | 'viewCount'>('relevance');
  const [exploreDuration, setExploreDuration] = useState<'any' | 'short' | 'medium' | 'long'>('any');
  const [exploreVideos, setExploreVideos] = useState<VideoItem[]>([]);
  const [exploreLoading, setExploreLoading] = useState(false);
  const [exploreLoadingMore, setExploreLoadingMore] = useState(false);
  const [exploreHasMore, setExploreHasMore] = useState(false);
  const [explorePage, setExplorePage] = useState(1);
  const [exploreNextToken, setExploreNextToken] = useState<string | null>(null);
  const [exploreFilteredOut, setExploreFilteredOut] = useState(0);
  const [exploreEmptyReason, setExploreEmptyReason] = useState<string | undefined>();
  const [exploreNotice, setExploreNotice] = useState<string | undefined>();
  const [exploreCached, setExploreCached] = useState(false);
  const [exploreProviderStatus, setExploreProviderStatus] = useState<ProviderStatusMap | null>(null);

  // Shorts / Reels state
  const [shortsVideos, setShortsVideos] = useState<VideoItem[]>([]);
  const [shortsLoading, setShortsLoading] = useState(false);

  // Active Watch full-length movie/series dialog
  const [activeVideo, setActiveVideo] = useState<VideoItem | null>(null);

  useEffect(() => {
    const titles: Record<AppView, string> = {
      home: 'AIKADA — AI Stories. Endless Entertainment.',
      explore: 'Explore AI Dramas | AIKADA',
      shorts: 'AI Reels & Shorts | AIKADA',
      movies: 'AI Mini Movies | AIKADA',
      library: 'Your Library | AIKADA',
      history: 'Watch History | AIKADA',
      favorites: 'Favorites | AIKADA',
      profile: 'Profile & Preferences | AIKADA',
      admin: 'Admin Settings | AIKADA',
    };
    document.title = titles[activeView];
  }, [activeView]);

  const loadHome = useCallback(
    async (forceRefresh = false) => {
      if (forceRefresh) setRefreshing(true);
      else setHomeLoading(true);
      setHomeError(null);

      try {
        const data = await getHomeFeed(forceRefresh);
        setHomeData(data);
        if (data.shorts?.length) setShortsVideos(data.shorts);
        if (forceRefresh) pushToast('AI drama feed refreshed!', 'success');
      } catch (err) {
        setHomeError((err as Error)?.message || 'Unable to load AI dramas right now.');
      } finally {
        setHomeLoading(false);
        setRefreshing(false);
      }
    },
    [pushToast]
  );

  useEffect(() => {
    void loadHome(false);
  }, [loadHome]);

  const runExplore = useCallback(
    async (opts?: {
      category?: string;
      q?: string;
      provider?: 'all' | VideoProvider;
      orientation?: 'all' | 'vertical' | 'horizontal';
      order?: 'relevance' | 'date' | 'viewCount';
      duration?: 'any' | 'short' | 'medium' | 'long';
      page?: number;
      pageToken?: string;
      append?: boolean;
      refresh?: boolean;
    }) => {
      const cat = opts?.category ?? exploreCategory;
      const q = opts?.q ?? exploreQuery;
      const provider = opts?.provider ?? exploreProvider;
      const orientation = opts?.orientation ?? exploreOrientation;
      const order = opts?.order ?? exploreOrder;
      const duration = opts?.duration ?? exploreDuration;
      const page = opts?.page ?? 1;

      if (opts?.append) setExploreLoadingMore(true);
      else {
        setExploreLoading(true);
        setExploreEmptyReason(undefined);
        setExploreNotice(undefined);
      }

      try {
        const res = await discoverVideos({
          category: cat === 'all' ? undefined : cat,
          q: q || undefined,
          provider,
          orientation,
          order,
          duration,
          page,
          pageToken: opts?.pageToken,
          refresh: opts?.refresh,
        });

        setExploreVideos((prev) => {
          if (!opts?.append) return res.videos;
          const seen = new Set(prev.map((v) => v.id));
          return [...prev, ...res.videos.filter((v) => !seen.has(v.id))];
        });
        setExplorePage(res.page || page);
        setExploreHasMore(Boolean(res.hasMore));
        setExploreNextToken(res.nextPageToken || null);
        setExploreFilteredOut(res.totalFilteredOut || 0);
        setExploreEmptyReason(res.emptyReason);
        setExploreCached(res.cached);
        setExploreNotice(res.notice);
        setExploreProviderStatus(res.providerStatus || null);
      } catch (err) {
        setExploreNotice((err as Error)?.message || 'Discovery search failed.');
        if (!opts?.append) setExploreVideos([]);
      } finally {
        setExploreLoading(false);
        setExploreLoadingMore(false);
      }
    },
    [
      exploreCategory,
      exploreQuery,
      exploreProvider,
      exploreOrientation,
      exploreOrder,
      exploreDuration,
    ]
  );

  const loadShorts = useCallback(async (refresh = false) => {
    setShortsLoading(true);
    try {
      const res = await discoverVideos({ category: 'shorts', shorts: true, refresh });
      setShortsVideos(res.videos);
    } catch {
      // keep existing verified shorts
    } finally {
      setShortsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (
      activeView === 'explore' &&
      exploreVideos.length === 0 &&
      !exploreLoading &&
      !exploreEmptyReason
    ) {
      void runExplore({ page: 1 });
    }
    if (activeView === 'shorts' && shortsVideos.length === 0 && !shortsLoading) {
      void loadShorts(false);
    }
  }, [
    activeView,
    exploreVideos.length,
    exploreLoading,
    exploreEmptyReason,
    shortsVideos.length,
    shortsLoading,
    runExplore,
    loadShorts,
  ]);

  const handleNavigate = useCallback((view: AppView) => {
    setActiveView(view);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleSearchSubmit = useCallback(
    (q: string) => {
      const trimmed = q.trim();
      if (trimmed) addRecentSearch(trimmed);
      setExploreQuery(trimmed);
      setExploreCategory('all');
      setActiveView('explore');
      void runExplore({ q: trimmed, category: 'all', page: 1 });
    },
    [addRecentSearch, runExplore]
  );

  const handleOpenCategoryInExplore = useCallback(
    (slug: string, orientation: 'all' | 'vertical' | 'horizontal' = 'all') => {
      setExploreQuery('');
      setSearchInput('');
      setExploreCategory(slug);
      setExploreOrientation(orientation);
      setActiveView('explore');
      void runExplore({ category: slug, q: '', orientation, page: 1 });
    },
    [runExplore]
  );

  const allDiscovered = useMemo(() => {
    const seen = new Set<string>();
    const pool: VideoItem[] = [];
    for (const sec of homeData?.sections || []) {
      for (const v of sec.videos) {
        if (!seen.has(v.id)) {
          seen.add(v.id);
          pool.push(v);
        }
      }
    }
    return pool;
  }, [homeData]);

  const recommendedVideos = useMemo(() => {
    const scores = new Map<string, number>();
    for (const slug of preferences.preferred_categories) {
      scores.set(slug, (scores.get(slug) || 0) + 3);
    }
    for (const fav of favorites) {
      scores.set(fav.video.categorySlug, (scores.get(fav.video.categorySlug) || 0) + 2);
    }
    for (const h of history) {
      scores.set(h.video.categorySlug, (scores.get(h.video.categorySlug) || 0) + 1);
    }
    const watchedSet = new Set(history.map((h) => h.videoId));
    return [...allDiscovered]
      .filter((v) => !watchedSet.has(v.id))
      .sort((a, b) => (scores.get(b.categorySlug) || 0) - (scores.get(a.categorySlug) || 0))
      .slice(0, 8);
  }, [allDiscovered, favorites, history, preferences.preferred_categories]);

  const continueWatchingVideos = useMemo(
    () =>
      history
        .filter(
          (h) =>
            h.progressSeconds > 5 &&
            (h.durationSeconds === 0 || h.progressSeconds < h.durationSeconds - 20)
        )
        .slice(0, 4)
        .map((h) => h.video),
    [history]
  );

  const getProgressPercent = useCallback(
    (videoId: string): number | undefined => {
      const entry = history.find((h) => h.videoId === videoId);
      if (!entry || entry.progressSeconds <= 3) return undefined;
      if (entry.durationSeconds <= 0) return 15;
      return Math.min(100, Math.round((entry.progressSeconds / entry.durationSeconds) * 100));
    },
    [history]
  );

  const relatedFallback = useMemo(() => {
    if (!activeVideo) return [];
    const sameCat = allDiscovered.filter(
      (v) => v.categorySlug === activeVideo.categorySlug && v.id !== activeVideo.id
    );
    const others = allDiscovered.filter(
      (v) => v.categorySlug !== activeVideo.categorySlug && v.id !== activeVideo.id
    );
    return [...sameCat, ...others].slice(0, 10);
  }, [activeVideo, allDiscovered]);

  const categories = homeData?.categories || [];
  const trendingSection = homeData?.sections.find((s) => s.category.slug === 'trending-dramas');
  const pinoySection = homeData?.sections.find((s) => s.category.slug === 'pinoy-drama');
  const otherSections = (homeData?.sections || []).filter((s) =>
    selectedHomeCategory === 'all'
      ? s.category.slug !== 'trending-dramas' &&
        s.category.slug !== 'pinoy-drama' &&
        s.category.slug !== 'ai-mini-movies'
      : s.category.slug === selectedHomeCategory
  );

  return (
    <div className="min-h-dvh bg-[#05060A] aikada-ambient text-white">
      <a href="#main-content" className="skip-link visually-hidden">
        Skip to main content
      </a>

      <DesktopSidebar
        activeView={activeView}
        onNavigate={handleNavigate}
        favoritesCount={favorites.length}
        historyCount={history.length}
        isInstalled={pwa.isInstalled}
        onInstallClick={() => void pwa.promptInstall()}
        isAdmin={isAdmin}
        providerStatus={homeData?.providerStatus}
      />

      <div className="lg:pl-64 flex flex-col min-h-dvh">
        <TopHeader
          searchQuery={searchInput}
          onSearchChange={setSearchInput}
          onSearchSubmit={handleSearchSubmit}
          onNavigate={handleNavigate}
          onRefresh={() => {
            if (activeView === 'explore') void runExplore({ refresh: true, page: 1 });
            else if (activeView === 'shorts') void loadShorts(true);
            else void loadHome(true);
          }}
          isRefreshing={refreshing || exploreLoading || shortsLoading}
          latestVideos={homeData?.latestEpisodes || []}
          onPlayVideo={setActiveVideo}
          notice={homeData?.notice}
        />

        <main
          id="main-content"
          tabIndex={-1}
          className={`flex-1 w-full max-w-[1440px] mx-auto ${
            activeView === 'shorts'
              ? 'px-0 sm:px-4 lg:px-7 py-2 sm:py-3 pb-16 lg:pb-4'
              : 'px-4 lg:px-7 py-5 lg:py-6 pb-24 lg:pb-12'
          }`}
        >
          {activeView === 'home' && (
            <div className="space-y-8 lg:space-y-10">
              <h1 className="visually-hidden">AIKADA — AI Stories. Endless Entertainment.</h1>

              {/* Mobile segmented switcher: For You vs Reels */}
              <div className="flex lg:hidden items-center justify-center">
                <div className="inline-flex p-1 rounded-full bg-[#111520] border border-white/[0.08]">
                  <button
                    type="button"
                    onClick={() => handleNavigate('home')}
                    className="px-5 py-1.5 rounded-full brand-gradient text-xs font-bold text-white cursor-pointer"
                  >
                    For You
                  </button>
                  <button
                    type="button"
                    onClick={() => handleNavigate('shorts')}
                    className="px-5 py-1.5 rounded-full text-xs font-semibold text-slate-300 hover:text-white cursor-pointer"
                  >
                    Reels
                  </button>
                </div>
              </div>

              {/* Category Filter Pills */}
              <CategoryPills
                categories={categories}
                selectedSlug={selectedHomeCategory}
                onSelect={setSelectedHomeCategory}
              />

              {/* Notice / Quota Warning Banner */}
              {(homeError || homeData?.notice) && (
                <div
                  role="alert"
                  className="flex flex-wrap items-center gap-3 rounded-2xl bg-amber-500/12 border border-amber-400/30 p-4 text-xs sm:text-sm text-amber-100"
                >
                  <AlertCircle className="w-5 h-5 text-amber-300 shrink-0" aria-hidden="true" />
                  <p className="flex-1 min-w-[200px]">{homeError || homeData?.notice}</p>
                  <button
                    type="button"
                    onClick={() => void loadHome(true)}
                    className="px-4 py-1.5 rounded-full bg-amber-400/20 hover:bg-amber-400/30 text-amber-200 text-xs font-bold cursor-pointer"
                  >
                    Retry
                  </button>
                </div>
              )}

              {/* Large Featured AI Drama Hero */}
              {selectedHomeCategory === 'all' && (
                <HeroCarousel
                  videos={homeData?.featured || []}
                  onPlay={setActiveVideo}
                  loading={homeLoading}
                />
              )}

              {/* Continue Watching */}
              {selectedHomeCategory === 'all' && continueWatchingVideos.length > 0 && (
                <VideoRow
                  title="Continue Watching"
                  icon="clock"
                  videos={continueWatchingVideos}
                  onPlay={setActiveVideo}
                  onSeeAll={() => handleNavigate('history')}
                  getProgressPercent={getProgressPercent}
                />
              )}

              {/* Initial Skeletons */}
              {homeLoading && !homeData && (
                <div className="space-y-8">
                  <VideoRow title="Trending AI Dramas" icon="flame" videos={[]} onPlay={setActiveVideo} loading />
                  <VideoRow title="Popular Pinoy Dramas" icon="clapperboard" videos={[]} onPlay={setActiveVideo} loading />
                </div>
              )}

              {/* Trending AI Dramas */}
              {selectedHomeCategory === 'all' && (trendingSection?.videos.length || 0) > 0 && (
                <VideoRow
                  title="Trending AI Dramas"
                  icon="flame"
                  videos={trendingSection?.videos || []}
                  onPlay={setActiveVideo}
                  onSeeAll={() => handleOpenCategoryInExplore('trending-dramas')}
                  limit={4}
                  getProgressPercent={getProgressPercent}
                />
              )}

              {/* Popular Pinoy Dramas (Spotlight layout) */}
              {selectedHomeCategory === 'all' && (pinoySection?.videos.length || 0) > 0 && (
                <VideoRow
                  title="Popular Pinoy Dramas"
                  icon="clapperboard"
                  videos={pinoySection?.videos || []}
                  onPlay={setActiveVideo}
                  onSeeAll={() => handleOpenCategoryInExplore('pinoy-drama')}
                  spotlight
                  limit={4}
                  getProgressPercent={getProgressPercent}
                />
              )}

              {/* Latest Episodes */}
              {selectedHomeCategory === 'all' && (homeData?.latestEpisodes?.length || 0) > 0 && (
                <VideoRow
                  title="Latest Episodes"
                  icon="tv"
                  videos={homeData?.latestEpisodes || []}
                  onPlay={setActiveVideo}
                  onSeeAll={() => {
                    setExploreOrder('date');
                    handleOpenCategoryInExplore('all');
                  }}
                  limit={4}
                  getProgressPercent={getProgressPercent}
                />
              )}

              {/* AI Mini Movies (Horizontal 16:9 Cinema Showcase) */}
              {selectedHomeCategory === 'all' && (homeData?.miniMovies?.length || 0) > 0 && (
                <VideoRow
                  title="AI Mini Movies"
                  icon="film"
                  videos={homeData?.miniMovies || []}
                  onPlay={setActiveVideo}
                  onSeeAll={() => handleNavigate('movies')}
                  limit={4}
                  getProgressPercent={getProgressPercent}
                />
              )}

              {/* Strict AI Drama Genre Rows (only non-empty categories render!) */}
              {otherSections.map((sec) => (
                <VideoRow
                  key={sec.category.slug}
                  title={sec.category.name}
                  icon={sec.category.icon}
                  videos={sec.videos}
                  onPlay={setActiveVideo}
                  onSeeAll={() => handleOpenCategoryInExplore(sec.category.slug)}
                  limit={selectedHomeCategory === 'all' ? 4 : 12}
                  getProgressPercent={getProgressPercent}
                />
              ))}

              {/* Empty state when strict relevance yields zero results */}
              {!homeLoading && allDiscovered.length === 0 && (
                <div className="rounded-3xl bg-[#0E111A] border border-white/[0.08] py-16 px-6 text-center max-w-2xl mx-auto">
                  <ShieldCheck className="mx-auto w-10 h-10 text-[#C4B5FD] mb-3" />
                  <h2 className="font-display font-bold text-xl text-white">
                    No Verified AI Dramas Available Right Now
                  </h2>
                  <p className="mt-2 text-sm text-slate-400">
                    {homeError ||
                      'We strictly block unrelated clips, stock footage, and tutorials. Please try refreshing to check for newly verified AI dramas.'}
                  </p>
                  <button
                    type="button"
                    onClick={() => void loadHome(true)}
                    className="mt-5 px-6 py-2.5 rounded-full brand-gradient text-white text-sm font-bold cursor-pointer"
                  >
                    Refresh AI Dramas
                  </button>
                </div>
              )}

              {/* Strict Attribution & Source Footer */}
              <footer className="pt-8 border-t border-white/[0.06] flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs text-slate-400">
                <div className="flex items-center gap-2">
                  <Youtube className="w-4 h-4 text-rose-400 shrink-0" aria-hidden="true" />
                  <span>
                    Unified discovery via YouTube Data API v3, Pexels Video API, and Pixabay Video API with strict AI drama relevance filtering. No uploads or rehosted streams.
                  </span>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  {homeData?.filteredOutTotal ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#8B5CF6]/15 text-[#D8B4FE] font-semibold">
                      <Sparkles className="w-3 h-3" />
                      {homeData.filteredOutTotal} unrelated filtered
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                      AI Stories. Endless Entertainment.
                    </span>
                  )}
                </div>
              </footer>
            </div>
          )}

          {activeView === 'movies' && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                <div>
                  <h1 className="flex items-center gap-2.5 font-display font-extrabold text-2xl sm:text-3xl text-white">
                    <Film className="w-7 h-7 text-[#8B5CF6]" aria-hidden="true" />
                    AI Mini Movies (16:9)
                  </h1>
                  <p className="mt-1 text-xs sm:text-sm text-slate-400">
                    Dedicated horizontal full-length AI drama movies and short films with episode navigation and theater playback.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleOpenCategoryInExplore('ai-mini-movies', 'horizontal')}
                  className="w-fit px-4 py-2 rounded-full bg-[#141926] border border-white/10 text-xs font-bold text-white hover:bg-[#1E263B] cursor-pointer"
                >
                  Filter & Search Movies
                </button>
              </div>
              {(homeData?.miniMovies || []).length === 0 ? (
                <div className="rounded-3xl bg-[#0E111A] border border-white/[0.08] py-16 px-6 text-center">
                  <Film className="mx-auto w-9 h-9 text-slate-500 mb-3" />
                  <p className="font-display font-bold text-white">No AI Mini Movies loaded yet</p>
                </div>
              ) : (
                <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-4">
                  {(homeData?.miniMovies || []).map((movie) => (
                    <VideoCard
                      key={movie.id}
                      video={movie}
                      onPlay={setActiveVideo}
                      progressPercent={getProgressPercent(movie.id)}
                    />
                  ))}
                </div>
              )}
            </div>
          )}

          {activeView === 'explore' && (
            <ExploreView
              categories={categories}
              selectedCategory={exploreCategory}
              onSelectCategory={(slug) => {
                setExploreCategory(slug);
                void runExplore({ category: slug, page: 1 });
              }}
              searchQuery={searchInput}
              onSearchChange={setSearchInput}
              onSearchSubmit={handleSearchSubmit}
              provider={exploreProvider}
              onProviderChange={(p) => {
                setExploreProvider(p);
                void runExplore({ provider: p, page: 1 });
              }}
              orientation={exploreOrientation}
              onOrientationChange={(o) => {
                setExploreOrientation(o);
                void runExplore({ orientation: o, page: 1 });
              }}
              order={exploreOrder}
              onOrderChange={(o) => {
                setExploreOrder(o);
                void runExplore({ order: o, page: 1 });
              }}
              duration={exploreDuration}
              onDurationChange={(d) => {
                setExploreDuration(d);
                void runExplore({ duration: d, page: 1 });
              }}
              videos={exploreVideos}
              loading={exploreLoading}
              loadingMore={exploreLoadingMore}
              hasMore={exploreHasMore}
              onLoadMore={() =>
                void runExplore({
                  page: explorePage + 1,
                  pageToken: exploreNextToken || undefined,
                  append: true,
                })
              }
              totalFilteredOut={exploreFilteredOut}
              emptyReason={exploreEmptyReason}
              notice={exploreNotice}
              cached={exploreCached}
              providerStatus={exploreProviderStatus || homeData?.providerStatus}
              onRetry={() => void runExplore({ refresh: true, page: 1 })}
              onPlay={setActiveVideo}
              getProgressPercent={getProgressPercent}
            />
          )}

          {activeView === 'shorts' && (
            <ShortsFeed
              videos={shortsVideos}
              loading={shortsLoading}
              onRefresh={() => void loadShorts(true)}
              onOpenWatch={setActiveVideo}
            />
          )}

          {(activeView === 'library' ||
            activeView === 'history' ||
            activeView === 'favorites') && (
            <LibraryViews
              mode={activeView}
              recommendedVideos={recommendedVideos}
              onPlay={setActiveVideo}
              onExplore={() => handleNavigate('explore')}
            />
          )}

          {activeView === 'profile' && (
            <ProfileView
              categories={categories}
              isInstalled={pwa.isInstalled}
              onInstallClick={() => void pwa.promptInstall()}
              onNavigate={handleNavigate}
            />
          )}

          {activeView === 'admin' && (
            <AdminSettingsView
              onConfigChanged={() => void loadHome(true)}
              discoveredPool={allDiscovered}
            />
          )}
        </main>
      </div>

      <MobileBottomNav activeView={activeView} onNavigate={handleNavigate} />

      <WatchDialog
        video={activeVideo}
        relatedFallback={relatedFallback}
        onClose={() => setActiveVideo(null)}
        onSelectVideo={(next) => setActiveVideo(next)}
      />
      <AuthDialog />
      <PwaInstallDialog open={pwa.showHelp} onClose={() => pwa.setShowHelp(false)} />
      <ToastContainer />
    </div>
  );
}
