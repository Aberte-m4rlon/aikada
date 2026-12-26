import { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertCircle, Clock, Sparkles, Youtube } from 'lucide-react';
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
import { VideoRow } from './components/VideoRow';
import { WatchDialog } from './components/WatchDialog';
import { useApp } from './context/AppContext';
import { usePwaInstall } from './hooks/usePwaInstall';
import { discoverVideos, getHomeFeed } from './lib/api';
import type { AppView, HomeFeedResponse, VideoItem } from './types';

function readInitialView(): AppView {
  if (typeof window === 'undefined') return 'home';
  const params = new URLSearchParams(window.location.search);
  const v = params.get('view');
  if (
    v === 'home' ||
    v === 'explore' ||
    v === 'shorts' ||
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

  // Explore / Search state
  const [searchInput, setSearchInput] = useState('');
  const [exploreQuery, setExploreQuery] = useState('');
  const [exploreCategory, setExploreCategory] = useState('all');
  const [exploreOrder, setExploreOrder] = useState<'relevance' | 'date' | 'viewCount'>('relevance');
  const [exploreDuration, setExploreDuration] = useState<'any' | 'short' | 'medium' | 'long'>('any');
  const [exploreVideos, setExploreVideos] = useState<VideoItem[]>([]);
  const [exploreLoading, setExploreLoading] = useState(false);
  const [exploreNotice, setExploreNotice] = useState<string | undefined>();
  const [exploreCached, setExploreCached] = useState(false);

  // Shorts state
  const [shortsVideos, setShortsVideos] = useState<VideoItem[]>([]);
  const [shortsLoading, setShortsLoading] = useState(false);

  // Active Watch player modal
  const [activeVideo, setActiveVideo] = useState<VideoItem | null>(null);

  // Update document title per SPA view
  useEffect(() => {
    const titles: Record<AppView, string> = {
      home: 'AIKADA — AI Stories. Endless Entertainment.',
      explore: 'Explore AI Videos | AIKADA',
      shorts: 'AI Shorts | AIKADA',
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
        if (data.shorts?.length) {
          setShortsVideos(data.shorts);
        }
        if (forceRefresh) pushToast('Discoveries refreshed!', 'success');
      } catch (err) {
        setHomeError((err as Error)?.message || 'Unable to load AI videos right now.');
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
      order?: 'relevance' | 'date' | 'viewCount';
      duration?: 'any' | 'short' | 'medium' | 'long';
      refresh?: boolean;
    }) => {
      const cat = opts?.category ?? exploreCategory;
      const q = opts?.q ?? exploreQuery;
      const order = opts?.order ?? exploreOrder;
      const duration = opts?.duration ?? exploreDuration;

      setExploreLoading(true);
      setExploreNotice(undefined);
      try {
        const res = await discoverVideos({
          category: cat === 'all' ? undefined : cat,
          q: q || undefined,
          order,
          duration,
          refresh: opts?.refresh,
        });
        setExploreVideos(res.videos);
        setExploreCached(res.cached);
        setExploreNotice(res.notice);
      } catch (err) {
        setExploreNotice((err as Error)?.message || 'Discovery search failed.');
      } finally {
        setExploreLoading(false);
      }
    },
    [exploreCategory, exploreQuery, exploreOrder, exploreDuration]
  );

  const loadShorts = useCallback(async (refresh = false) => {
    setShortsLoading(true);
    try {
      const res = await discoverVideos({ category: 'shorts', shorts: true, refresh });
      if (res.videos.length) setShortsVideos(res.videos);
    } catch {
      // keep existing shorts
    } finally {
      setShortsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (activeView === 'explore' && exploreVideos.length === 0 && !exploreLoading) {
      void runExplore();
    }
    if (activeView === 'shorts' && shortsVideos.length === 0 && !shortsLoading) {
      void loadShorts(false);
    }
  }, [activeView, exploreVideos.length, exploreLoading, shortsVideos.length, shortsLoading, runExplore, loadShorts]);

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
      void runExplore({ q: trimmed, category: 'all' });
    },
    [addRecentSearch, runExplore]
  );

  const handleOpenCategoryInExplore = useCallback(
    (slug: string) => {
      setExploreQuery('');
      setSearchInput('');
      setExploreCategory(slug);
      setActiveView('explore');
      void runExplore({ category: slug, q: '' });
    },
    [runExplore]
  );

  const handleHomeCategorySelect = useCallback(
    (slug: string) => {
      setSelectedHomeCategory(slug);
      if (slug === 'shorts') {
        handleNavigate('shorts');
      }
    },
    [handleNavigate]
  );

  // Deduplicated pool of all discovered videos for recommendations & related fallback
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

  // Dynamic Personalized Recommendations based on user's preferred/favorited/watched genres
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

  const continueWatchingVideos = useMemo(() => {
    return history
      .filter(
        (h) =>
          h.progressSeconds > 5 &&
          (h.durationSeconds === 0 || h.progressSeconds < h.durationSeconds - 20)
      )
      .slice(0, 4)
      .map((h) => h.video);
  }, [history]);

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
  const visibleSections = (homeData?.sections || []).filter((sec) =>
    selectedHomeCategory === 'all' ? true : sec.category.slug === selectedHomeCategory
  );

  return (
    <div className="min-h-dvh bg-[#090B10] aikada-ambient text-white">
      <a href="#main-content" className="skip-link visually-hidden">
        Skip to main content
      </a>

      {/* Fixed Desktop Left Sidebar */}
      <DesktopSidebar
        activeView={activeView}
        onNavigate={handleNavigate}
        favoritesCount={favorites.length}
        historyCount={history.length}
        isInstalled={pwa.isInstalled}
        onInstallClick={() => void pwa.promptInstall()}
        isAdmin={isAdmin}
      />

      {/* Main Content Shell */}
      <div className="lg:pl-64 flex flex-col min-h-dvh">
        <TopHeader
          searchQuery={searchInput}
          onSearchChange={setSearchInput}
          onSearchSubmit={handleSearchSubmit}
          onNavigate={handleNavigate}
          onRefresh={() => {
            if (activeView === 'explore') void runExplore({ refresh: true });
            else if (activeView === 'shorts') void loadShorts(true);
            else void loadHome(true);
          }}
          isRefreshing={refreshing || exploreLoading || shortsLoading}
          latestVideos={homeData?.latest || []}
          onPlayVideo={setActiveVideo}
          notice={homeData?.notice}
        />

        <main
          id="main-content"
          tabIndex={-1}
          className={`flex-1 w-full max-w-[1440px] mx-auto ${
            activeView === 'shorts'
              ? 'px-0 sm:px-4 lg:px-7 py-2 sm:py-4 pb-16 lg:pb-4'
              : 'px-4 lg:px-7 py-5 lg:py-6 pb-24 lg:pb-12'
          }`}
        >
          {activeView === 'home' && (
            <div className="space-y-8 lg:space-y-10">
              <h1 className="visually-hidden">AIKADA — AI Stories. Endless Entertainment.</h1>

              {/* Horizontal Category Navigation */}
              <CategoryPills
                categories={categories}
                selectedSlug={selectedHomeCategory}
                onSelect={handleHomeCategorySelect}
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

              {/* Featured AI Video Hero Carousel */}
              {selectedHomeCategory === 'all' && (
                <HeroCarousel
                  videos={homeData?.featured || []}
                  onPlay={setActiveVideo}
                  loading={homeLoading}
                />
              )}

              {/* Continue Watching Row (shown when user has active history) */}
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

              {/* Initial Loading Skeletons */}
              {homeLoading && !homeData && (
                <div className="space-y-8">
                  <VideoRow title="Trending Now" icon="flame" videos={[]} onPlay={setActiveVideo} loading />
                  <VideoRow
                    title="Popular Pinoy AI Dramas"
                    icon="clapperboard"
                    videos={[]}
                    onPlay={setActiveVideo}
                    loading
                  />
                </div>
              )}

              {/* Curated Category Discovery Rows */}
              {visibleSections.map((sec) => {
                const displayTitle =
                  sec.category.slug === 'pinoy-drama'
                    ? 'Popular Pinoy AI Dramas'
                    : sec.category.name;
                return (
                  <VideoRow
                    key={sec.category.slug}
                    title={displayTitle}
                    icon={sec.category.icon}
                    videos={sec.videos}
                    onPlay={setActiveVideo}
                    onSeeAll={() => handleOpenCategoryInExplore(sec.category.slug)}
                    spotlight={selectedHomeCategory === 'all' && sec.category.slug === 'pinoy-drama'}
                    limit={selectedHomeCategory === 'all' ? 4 : 12}
                    getProgressPercent={getProgressPercent}
                  />
                );
              })}

              {/* Latest Discoveries */}
              {selectedHomeCategory === 'all' && (homeData?.latest?.length || 0) > 0 && (
                <VideoRow
                  title="Latest Discoveries"
                  icon="clock"
                  videos={homeData?.latest || []}
                  onPlay={setActiveVideo}
                  onSeeAll={() => {
                    setExploreOrder('date');
                    handleOpenCategoryInExplore('all');
                  }}
                  limit={4}
                  getProgressPercent={getProgressPercent}
                />
              )}

              {/* Recommended Videos */}
              {selectedHomeCategory === 'all' && recommendedVideos.length > 0 && (
                <VideoRow
                  title="Recommended For You"
                  icon="sparkles"
                  videos={recommendedVideos}
                  onPlay={setActiveVideo}
                  onSeeAll={() => handleNavigate('explore')}
                  limit={4}
                  getProgressPercent={getProgressPercent}
                />
              )}

              {/* Empty state if API returned zero items */}
              {!homeLoading && allDiscovered.length === 0 && (
                <div className="rounded-3xl bg-[#111622] border border-white/[0.08] py-16 px-6 text-center">
                  <Sparkles className="mx-auto w-10 h-10 text-[#A78BFA] mb-3" />
                  <h2 className="font-display font-bold text-xl text-white">
                    Ready to discover AI stories
                  </h2>
                  <p className="mt-2 text-sm text-slate-400 max-w-md mx-auto">
                    {homeError ||
                      'Live videos could not be loaded right now. Check your connection or try refreshing in a moment.'}
                  </p>
                  <button
                    type="button"
                    onClick={() => void loadHome(true)}
                    className="mt-5 px-6 py-2.5 rounded-full brand-gradient text-white text-sm font-bold cursor-pointer"
                  >
                    Try Again
                  </button>
                </div>
              )}

              {/* Attribution Footer */}
              <footer className="pt-8 border-t border-white/[0.06] flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs text-slate-400">
                <div className="flex items-center gap-2">
                  <Youtube className="w-4 h-4 text-rose-400 shrink-0" aria-hidden="true" />
                  <span>
                    Powered by YouTube Data API v3 & official YouTube embedded player. AIKADA does not host, upload, or copy video files.
                  </span>
                </div>
                <div className="flex items-center gap-4 shrink-0">
                  <span className="inline-flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                    AI Stories. Endless Entertainment.
                  </span>
                </div>
              </footer>
            </div>
          )}

          {activeView === 'explore' && (
            <ExploreView
              categories={categories}
              selectedCategory={exploreCategory}
              onSelectCategory={(slug) => {
                setExploreCategory(slug);
                void runExplore({ category: slug });
              }}
              searchQuery={searchInput}
              onSearchChange={setSearchInput}
              onSearchSubmit={handleSearchSubmit}
              order={exploreOrder}
              onOrderChange={(o) => {
                setExploreOrder(o);
                void runExplore({ order: o });
              }}
              duration={exploreDuration}
              onDurationChange={(d) => {
                setExploreDuration(d);
                void runExplore({ duration: d });
              }}
              videos={exploreVideos}
              loading={exploreLoading}
              notice={exploreNotice}
              cached={exploreCached}
              onRetry={() => void runExplore({ refresh: true })}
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

      {/* Fixed Mobile Bottom Nav (Home, Explore, Shorts, Library, Profile) */}
      <MobileBottomNav activeView={activeView} onNavigate={handleNavigate} />

      {/* Native Modal Dialogs */}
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
