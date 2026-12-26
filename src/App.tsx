import { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertCircle, Clock, ShieldCheck, Youtube } from 'lucide-react';
import { AdminSettingsView } from './components/AdminSettingsView';
import { AuthDialog } from './components/AuthDialog';
import { CategoryPills } from './components/CategoryPills';
import { DesktopSidebar } from './components/DesktopSidebar';
import { DramaDetailsView } from './components/DramaDetailsView';
import { ExploreView } from './components/ExploreView';
import { HeroCarousel } from './components/HeroCarousel';
import { LibraryViews } from './components/LibraryViews';
import { MobileBottomNav } from './components/MobileBottomNav';
import { ProfileView } from './components/ProfileView';
import { PwaInstallDialog } from './components/PwaInstallDialog';
import { ShortsFeed } from './components/ShortsFeed';
import { ToastContainer } from './components/ToastContainer';
import { TopHeader } from './components/TopHeader';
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
  const [previousView, setPreviousView] = useState<AppView>('home');
  const [selectedHomeCategory, setSelectedHomeCategory] = useState<string>('all');

  // Home feed state
  const [homeData, setHomeData] = useState<HomeFeedResponse | null>(null);
  const [homeLoading, setHomeLoading] = useState(true);
  const [homeError, setHomeError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  // Discover state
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

  // Shorts state
  const [shortsVideos, setShortsVideos] = useState<VideoItem[]>([]);
  const [shortsLoading, setShortsLoading] = useState(false);

  // Drama Details page & Video Player modal
  const [detailsVideo, setDetailsVideo] = useState<VideoItem | null>(null);
  const [activeVideo, setActiveVideo] = useState<VideoItem | null>(null);

  useEffect(() => {
    const titles: Record<AppView, string> = {
      home: 'AIKADA — AI Drama Streaming',
      explore: 'Discover AI Dramas | AIKADA',
      shorts: 'Shorts | AIKADA',
      movies: 'AI Mini Movies | AIKADA',
      details: detailsVideo ? `${detailsVideo.title} | AIKADA` : 'Drama Details | AIKADA',
      library: 'Your Library | AIKADA',
      history: 'Watch History | AIKADA',
      favorites: 'Saved Dramas | AIKADA',
      profile: 'Profile & Preferences | AIKADA',
      admin: 'Admin Dashboard | AIKADA',
    };
    document.title = titles[activeView];
  }, [activeView, detailsVideo]);

  const loadHome = useCallback(
    async (forceRefresh = false) => {
      if (forceRefresh) setRefreshing(true);
      else setHomeLoading(true);
      setHomeError(null);

      try {
        const data = await getHomeFeed(forceRefresh);
        setHomeData(data);
        if (data.shorts?.length) setShortsVideos(data.shorts);
        if (forceRefresh) pushToast('AI drama catalog refreshed!', 'success');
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

  const handleOpenDetails = useCallback(
    (video: VideoItem) => {
      if (activeView !== 'details') setPreviousView(activeView);
      setDetailsVideo(video);
      setActiveView('details');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [activeView]
  );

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
    (
      slug: string,
      opts?: { order?: 'relevance' | 'date' | 'viewCount'; orientation?: 'all' | 'vertical' | 'horizontal' }
    ) => {
      const order = opts?.order ?? 'relevance';
      const orientation = opts?.orientation ?? 'all';
      setExploreQuery('');
      setSearchInput('');
      setExploreCategory(slug);
      setExploreOrder(order);
      setExploreOrientation(orientation);
      setActiveView('explore');
      void runExplore({ category: slug, q: '', order, orientation, page: 1 });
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
      .slice(0, 12);
  }, [allDiscovered, favorites, history, preferences.preferred_categories]);

  const continueWatchingVideos = useMemo(
    () =>
      history
        .filter(
          (h) =>
            h.progressSeconds > 5 &&
            (h.durationSeconds === 0 || h.progressSeconds < h.durationSeconds - 20)
        )
        .slice(0, 10)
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
    const target = activeVideo || detailsVideo;
    if (!target) return [];
    const sameCat = allDiscovered.filter(
      (v) => v.categorySlug === target.categorySlug && v.id !== target.id
    );
    const others = allDiscovered.filter(
      (v) => v.categorySlug !== target.categorySlug && v.id !== target.id
    );
    return [...sameCat, ...others].slice(0, 10);
  }, [activeVideo, detailsVideo, allDiscovered]);

  const categories = homeData?.categories || [];
  const trendingList = homeData?.trending || [];
  const popularThisWeek = homeData?.popularThisWeek || [];
  const newReleases = homeData?.newReleases || homeData?.latest || [];
  const recentlyAdded = homeData?.recentlyAdded || [];
  const genreSections = (homeData?.sections || []).filter((s) =>
    selectedHomeCategory === 'all'
      ? s.category.slug !== 'trending-dramas'
      : s.category.slug === selectedHomeCategory
  );

  return (
    <div className="min-h-dvh bg-[#09090C] aikada-ambient text-white">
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
          latestVideos={newReleases}
          onPlayVideo={handleOpenDetails}
          notice={homeData?.notice}
        />

        <main
          id="main-content"
          tabIndex={-1}
          className={`flex-1 w-full max-w-[1460px] mx-auto ${
            activeView === 'shorts'
              ? 'px-0 sm:px-4 lg:px-7 py-2 sm:py-3 pb-16 lg:pb-4'
              : 'px-4 lg:px-7 py-5 lg:py-6 pb-24 lg:pb-12'
          }`}
        >
          {activeView === 'home' && (
            <div className="space-y-8 lg:space-y-10">
              <h1 className="visually-hidden">AIKADA — AI Drama Streaming Platform</h1>

              {/* Genre Quick Filter Pills */}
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

              {/* Featured Drama Hero Banner */}
              {selectedHomeCategory === 'all' && (
                <HeroCarousel
                  videos={homeData?.featured || []}
                  onPlay={setActiveVideo}
                  onOpenDetails={handleOpenDetails}
                  loading={homeLoading}
                />
              )}

              {/* Continue Watching (Landscape progress cards) */}
              {selectedHomeCategory === 'all' && continueWatchingVideos.length > 0 && (
                <VideoRow
                  title="Continue Watching"
                  icon="clock"
                  variant="landscape"
                  videos={continueWatchingVideos}
                  onPlay={setActiveVideo}
                  onOpenDetails={handleOpenDetails}
                  onSeeAll={() => handleNavigate('history')}
                  getProgressPercent={getProgressPercent}
                />
              )}

              {/* Initial Skeletons */}
              {homeLoading && !homeData && (
                <div className="space-y-8">
                  <VideoRow title="Trending AI Dramas" icon="flame" videos={[]} onPlay={setActiveVideo} loading />
                  <VideoRow title="Popular This Week" icon="sparkles" videos={[]} onPlay={setActiveVideo} loading />
                </div>
              )}

              {/* Trending AI Dramas (Ranked #1–#10 poster shelf) */}
              {selectedHomeCategory === 'all' && trendingList.length > 0 && (
                <VideoRow
                  title="Trending AI Dramas"
                  subtitle="Top ranked verified AI dramas right now"
                  icon="flame"
                  ranked
                  videos={trendingList}
                  onPlay={setActiveVideo}
                  onOpenDetails={handleOpenDetails}
                  onSeeAll={() => handleOpenCategoryInExplore('trending-dramas', { order: 'viewCount' })}
                  getProgressPercent={getProgressPercent}
                />
              )}

              {/* Popular This Week */}
              {selectedHomeCategory === 'all' && popularThisWeek.length > 0 && (
                <VideoRow
                  title="Popular This Week"
                  icon="clapperboard"
                  videos={popularThisWeek}
                  onPlay={setActiveVideo}
                  onOpenDetails={handleOpenDetails}
                  onSeeAll={() => handleOpenCategoryInExplore('all', { order: 'viewCount' })}
                  getProgressPercent={getProgressPercent}
                />
              )}

              {/* New Releases */}
              {selectedHomeCategory === 'all' && newReleases.length > 0 && (
                <VideoRow
                  title="New Releases"
                  icon="tv"
                  videos={newReleases}
                  onPlay={setActiveVideo}
                  onOpenDetails={handleOpenDetails}
                  onSeeAll={() => handleOpenCategoryInExplore('all', { order: 'date' })}
                  getProgressPercent={getProgressPercent}
                />
              )}

              {/* Recommended For You */}
              {selectedHomeCategory === 'all' && recommendedVideos.length > 0 && (
                <VideoRow
                  title="Recommended For You"
                  icon="sparkles"
                  videos={recommendedVideos}
                  onPlay={setActiveVideo}
                  onOpenDetails={handleOpenDetails}
                  onSeeAll={() => handleNavigate('explore')}
                  getProgressPercent={getProgressPercent}
                />
              )}

              {/* Recently Added */}
              {selectedHomeCategory === 'all' && recentlyAdded.length > 0 && (
                <VideoRow
                  title="Recently Added"
                  icon="clock"
                  videos={recentlyAdded}
                  onPlay={setActiveVideo}
                  onOpenDetails={handleOpenDetails}
                  onSeeAll={() => handleOpenCategoryInExplore('all', { order: 'date' })}
                  getProgressPercent={getProgressPercent}
                />
              )}

              {/* Horizontal Genre Drama Collections (Pinoy Drama, Revenge, Romance, Comedy, Horror, Roblox Story Drama, AI Mini Movies, Mystery) */}
              {genreSections.map((sec) => (
                <VideoRow
                  key={sec.category.slug}
                  title={sec.category.name}
                  subtitle={sec.category.description}
                  icon={sec.category.icon}
                  videos={sec.videos}
                  onPlay={setActiveVideo}
                  onOpenDetails={handleOpenDetails}
                  onSeeAll={() => handleOpenCategoryInExplore(sec.category.slug)}
                  getProgressPercent={getProgressPercent}
                />
              ))}

              {/* Empty state if strict relevance returns zero dramas */}
              {!homeLoading && allDiscovered.length === 0 && (
                <div className="rounded-3xl bg-[#111218] border border-white/[0.08] py-16 px-6 text-center max-w-2xl mx-auto">
                  <ShieldCheck className="mx-auto w-10 h-10 text-[#FB7185] mb-3" />
                  <h2 className="font-display font-bold text-xl text-white">
                    No Verified AI Dramas Available Right Now
                  </h2>
                  <p className="mt-2 text-sm text-zinc-400">
                    {homeError ||
                      'Unrelated clips, stock footage, and tutorials are strictly excluded. Try refreshing shortly.'}
                  </p>
                  <button
                    type="button"
                    onClick={() => void loadHome(true)}
                    className="mt-5 px-6 py-2.5 rounded-full brand-gradient text-white text-sm font-bold cursor-pointer"
                  >
                    Refresh Dramas
                  </button>
                </div>
              )}

              <footer className="pt-8 border-t border-white/[0.06] flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs text-zinc-400">
                <div className="flex items-center gap-2">
                  <Youtube className="w-4 h-4 text-[#E50914] shrink-0" aria-hidden="true" />
                  <span>
                    AIKADA streams verified AI dramas via YouTube Data API v3, Pexels Video API, and Pixabay Video API with full creator attribution.
                  </span>
                </div>
                <span className="inline-flex items-center gap-1 shrink-0">
                  <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                  AI Stories. Endless Entertainment.
                </span>
              </footer>
            </div>
          )}

          {activeView === 'details' && detailsVideo && (
            <DramaDetailsView
              video={detailsVideo}
              relatedFallback={relatedFallback}
              onBack={() => handleNavigate(previousView === 'details' ? 'home' : previousView)}
              onPlay={setActiveVideo}
              onOpenDetails={handleOpenDetails}
            />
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
              onOpenDetails={handleOpenDetails}
              getProgressPercent={getProgressPercent}
            />
          )}

          {activeView === 'shorts' && (
            <ShortsFeed
              videos={shortsVideos}
              loading={shortsLoading}
              onRefresh={() => void loadShorts(true)}
              onOpenWatch={setActiveVideo}
              onOpenDetails={handleOpenDetails}
            />
          )}

          {(activeView === 'library' ||
            activeView === 'history' ||
            activeView === 'favorites') && (
            <LibraryViews
              mode={activeView}
              recommendedVideos={recommendedVideos}
              onPlay={setActiveVideo}
              onOpenDetails={handleOpenDetails}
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
        onOpenDetails={handleOpenDetails}
      />
      <AuthDialog />
      <PwaInstallDialog open={pwa.showHelp} onClose={() => pwa.setShowHelp(false)} />
      <ToastContainer />
    </div>
  );
}
