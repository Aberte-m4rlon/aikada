import { useCallback, useEffect, useMemo, useState } from 'react';
import { AdminSettingsView } from './components/AdminSettingsView';
import { AuthDialog } from './components/AuthDialog';
import { AuthView } from './components/AuthView';
import { CommentsSheet } from './components/CommentsSheet';
import { DesktopSidebar } from './components/DesktopSidebar';
import { DiscoverView } from './components/DiscoverView';
import { DramaDetailsView } from './components/DramaDetailsView';
import { EpisodesSheet } from './components/EpisodesSheet';
import { HomeFeedView } from './components/HomeFeedView';
import { InboxView } from './components/InboxView';
import { LibraryViews } from './components/LibraryViews';
import { MobileBottomNav } from './components/MobileBottomNav';
import { ProfileView } from './components/ProfileView';
import { PwaInstallDialog } from './components/PwaInstallDialog';
import { ToastContainer } from './components/ToastContainer';
import { TopHeader } from './components/TopHeader';
import { VideoPlayerPage } from './components/VideoPlayerPage';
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

function mapParamToView(raw: string | null): AppView {
  switch (raw) {
    case 'home':
    case 'shorts':
      return 'home';
    case 'discover':
    case 'explore':
    case 'movies':
      return 'discover';
    case 'inbox':
      return 'inbox';
    case 'library':
    case 'favorites':
    case 'history':
      return 'library';
    case 'profile':
      return 'profile';
    case 'auth':
      return 'auth';
    case 'admin':
      return 'admin';
    default:
      return 'home';
  }
}

function readInitialView(): AppView {
  if (typeof window === 'undefined') return 'home';
  const params = new URLSearchParams(window.location.search);
  return mapParamToView(params.get('view'));
}

export default function App() {
  const {
    history,
    preferences,
    addRecentSearch,
    seedEpisodeNotifications,
    pushToast,
  } = useApp();
  const pwa = usePwaInstall();

  const [activeView, setActiveView] = useState<AppView>(readInitialView);
  const [previousView, setPreviousView] = useState<AppView>('home');

  // Home feed data (shared across HomeFeedView, DiscoverView, Admin, Library)
  const [homeData, setHomeData] = useState<HomeFeedResponse | null>(null);
  const [homeLoading, setHomeLoading] = useState(true);
  const [homeError, setHomeError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  // Discover search & filter state
  const [searchInput, setSearchInput] = useState('');
  const [submittedQuery, setSubmittedQuery] = useState('');
  const [discoverCategory, setDiscoverCategory] = useState('all');
  const [discoverProvider, setDiscoverProvider] = useState<'all' | VideoProvider>('all');
  const [discoverOrientation, setDiscoverOrientation] = useState<'all' | 'vertical' | 'horizontal'>('all');
  const [discoverOrder, setDiscoverOrder] = useState<'relevance' | 'date' | 'viewCount'>('relevance');
  const [discoverDuration, setDiscoverDuration] = useState<'any' | 'short' | 'medium' | 'long'>('any');
  const [discoverVideosList, setDiscoverVideosList] = useState<VideoItem[]>([]);
  const [discoverLoading, setDiscoverLoading] = useState(false);
  const [discoverLoadingMore, setDiscoverLoadingMore] = useState(false);
  const [discoverHasMore, setDiscoverHasMore] = useState(false);
  const [discoverPage, setDiscoverPage] = useState(1);
  const [discoverNextToken, setDiscoverNextToken] = useState<string | null>(null);
  const [discoverFilteredOut, setDiscoverFilteredOut] = useState(0);
  const [discoverEmptyReason, setDiscoverEmptyReason] = useState<string | undefined>();
  const [discoverNotice, setDiscoverNotice] = useState<string | undefined>();
  const [discoverCached, setDiscoverCached] = useState(false);
  const [discoverProviderStatus, setDiscoverProviderStatus] = useState<ProviderStatusMap | null>(null);

  // Active Drama Details & Full-screen Player state
  const [detailsVideo, setDetailsVideo] = useState<VideoItem | null>(null);
  const [playerVideo, setPlayerVideo] = useState<VideoItem | null>(null);
  const [playerQueue, setPlayerQueue] = useState<VideoItem[]>([]);

  // Global PineDrama Sheets
  const [commentsVideo, setCommentsVideo] = useState<VideoItem | null>(null);
  const [episodesSheetState, setEpisodesSheetState] = useState<{
    open: boolean;
    video: VideoItem | null;
    episodes: VideoItem[];
  }>({ open: false, video: null, episodes: [] });

  const syncUrl = useCallback((view: AppView, replace = false) => {
    if (typeof window === 'undefined') return;
    if (view === 'details' || view === 'player') return;
    const url = new URL(window.location.href);
    if (view === 'home') url.searchParams.delete('view');
    else url.searchParams.set('view', view);
    if (replace) window.history.replaceState({ view }, '', url.toString());
    else window.history.pushState({ view }, '', url.toString());
  }, []);

  const navigateTo = useCallback(
    (view: AppView) => {
      if (view !== activeView) {
        if (activeView !== 'details' && activeView !== 'player' && activeView !== 'auth') {
          setPreviousView(activeView);
        }
        setActiveView(view);
        syncUrl(view);
        window.scrollTo({ top: 0, behavior: 'auto' });
      }
    },
    [activeView, syncUrl]
  );

  // Listen to browser back/forward
  useEffect(() => {
    const onPop = () => {
      const next = readInitialView();
      setActiveView(next);
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  useEffect(() => {
    const titles: Record<AppView, string> = {
      home: 'AIKADA — AI Short Dramas',
      discover: 'Discover AI Dramas | AIKADA',
      details: detailsVideo ? `${detailsVideo.title} | AIKADA` : 'Drama Details | AIKADA',
      player: playerVideo ? `Watching: ${playerVideo.title} | AIKADA` : 'Player | AIKADA',
      inbox: 'Inbox | AIKADA',
      profile: 'Profile | AIKADA',
      library: 'Library | AIKADA',
      auth: 'Sign In | AIKADA',
      admin: 'Admin Dashboard | AIKADA',
    };
    document.title = titles[activeView];
  }, [activeView, detailsVideo, playerVideo]);

  const loadHome = useCallback(
    async (forceRefresh = false) => {
      if (forceRefresh) setRefreshing(true);
      else setHomeLoading(true);
      setHomeError(null);
      try {
        const data = await getHomeFeed(forceRefresh);
        setHomeData(data);
        const latestPool = data.newReleases || data.latestEpisodes || data.latest || [];
        if (latestPool.length > 0) seedEpisodeNotifications(latestPool);
        if (forceRefresh) pushToast('AI drama catalog refreshed!', 'success');
      } catch (err) {
        const msg = (err as Error)?.message || 'Failed to load AI drama catalog.';
        setHomeError(msg);
        if (forceRefresh) pushToast(msg, 'error');
      } finally {
        setHomeLoading(false);
        setRefreshing(false);
      }
    },
    [pushToast, seedEpisodeNotifications]
  );

  useEffect(() => {
    void loadHome(false);
  }, [loadHome]);

  const fetchDiscover = useCallback(
    async (opts?: { page?: number; pageToken?: string; append?: boolean; refresh?: boolean }) => {
      const page = opts?.page ?? 1;
      const append = Boolean(opts?.append);
      if (append) setDiscoverLoadingMore(true);
      else setDiscoverLoading(true);
      setDiscoverNotice(undefined);
      setDiscoverEmptyReason(undefined);

      try {
        const isQuery = Boolean(submittedQuery.trim());
        const res = await discoverVideos({
          q: isQuery ? submittedQuery.trim() : undefined,
          category: !isQuery && discoverCategory !== 'all' ? discoverCategory : undefined,
          provider: discoverProvider,
          orientation: discoverOrientation,
          order: discoverOrder,
          duration: discoverDuration,
          page,
          pageToken: opts?.pageToken,
          refresh: opts?.refresh,
        });

        setDiscoverVideosList((prev) => {
          if (!append) return res.videos;
          const seen = new Set(prev.map((v) => v.id));
          return [...prev, ...res.videos.filter((v) => !seen.has(v.id))];
        });
        setDiscoverPage(res.page || page);
        setDiscoverHasMore(Boolean(res.hasMore));
        setDiscoverNextToken(res.nextPageToken || null);
        setDiscoverFilteredOut(res.totalFilteredOut || 0);
        setDiscoverEmptyReason(res.emptyReason);
        setDiscoverNotice(res.notice);
        setDiscoverCached(Boolean(res.cached));
        setDiscoverProviderStatus(res.providerStatus || null);
      } catch (err) {
        setDiscoverNotice((err as Error)?.message || 'Discovery search failed.');
      } finally {
        setDiscoverLoading(false);
        setDiscoverLoadingMore(false);
      }
    },
    [
      discoverCategory,
      discoverDuration,
      discoverOrder,
      discoverOrientation,
      discoverProvider,
      submittedQuery,
    ]
  );

  const shouldFetchDiscover =
    activeView === 'discover' &&
    (Boolean(submittedQuery.trim()) ||
      discoverCategory !== 'all' ||
      discoverProvider !== 'all' ||
      discoverOrientation !== 'all' ||
      discoverDuration !== 'any');

  useEffect(() => {
    if (shouldFetchDiscover) {
      void fetchDiscover({ page: 1, append: false });
    }
  }, [fetchDiscover, shouldFetchDiscover]);

  const handleSearchSubmit = useCallback(
    (raw: string) => {
      const clean = raw.trim();
      setSearchInput(clean);
      setSubmittedQuery(clean);
      if (clean) addRecentSearch(clean);
      if (activeView !== 'discover') navigateTo('discover');
    },
    [activeView, addRecentSearch, navigateTo]
  );

  const handleClearSearch = useCallback(() => {
    setSearchInput('');
    setSubmittedQuery('');
  }, []);

  const handleOpenDetails = useCallback(
    (video: VideoItem) => {
      if (activeView !== 'details' && activeView !== 'player') setPreviousView(activeView);
      setDetailsVideo(video);
      setActiveView('details');
      window.scrollTo({ top: 0, behavior: 'auto' });
    },
    [activeView]
  );

  const handleOpenPlayer = useCallback(
    (video: VideoItem, queue?: VideoItem[]) => {
      if (activeView !== 'player') setPreviousView(activeView);
      setPlayerVideo(video);
      setPlayerQueue(queue && queue.length > 0 ? queue : [video]);
      setActiveView('player');
      window.scrollTo({ top: 0, behavior: 'auto' });
    },
    [activeView]
  );

  const getProgressPercent = useCallback(
    (videoId: string): number | undefined => {
      const entry = history.find((h) => h.videoId === videoId);
      if (!entry || entry.durationSeconds <= 0) return undefined;
      return Math.round((entry.progressSeconds / entry.durationSeconds) * 100);
    },
    [history]
  );

  // Deduplicated global pool (for Home feed, Admin, Library recommendations)
  const discoveredPool = useMemo(() => {
    const all = [
      ...(homeData?.shorts || []),
      ...(homeData?.featured || []),
      ...(homeData?.trending || []),
      ...(homeData?.popularThisWeek || []),
      ...(homeData?.newReleases || []),
      ...(homeData?.sections.flatMap((s) => s.videos) || []),
    ];
    const seen = new Set<string>();
    return all.filter((v) => {
      if (seen.has(v.id)) return false;
      seen.add(v.id);
      return true;
    });
  }, [homeData]);

  // Vertical Home Feed prioritizes actual Shorts/vertical videos, then trending dramas
  const homeFeedVideos = useMemo(() => {
    const shorts = homeData?.shorts || [];
    const verticalRest = discoveredPool.filter((v) => v.orientation === 'vertical' || v.isShort);
    const others = homeData?.trending || [];
    const combined = [...shorts, ...verticalRest, ...others];
    const seen = new Set<string>();
    return combined.filter((v) => {
      if (seen.has(v.id)) return false;
      seen.add(v.id);
      return true;
    });
  }, [discoveredPool, homeData]);

  const recommendedForLibrary = useMemo(() => {
    const prefSet = new Set(preferences.preferred_categories);
    const pool = [...discoveredPool];
    if (prefSet.size > 0) {
      pool.sort((a, b) => Number(prefSet.has(b.categorySlug)) - Number(prefSet.has(a.categorySlug)));
    }
    return pool.slice(0, 10);
  }, [discoveredPool, preferences.preferred_categories]);

  const isFullBleed = activeView === 'home' || activeView === 'player' || activeView === 'auth';
  const showShellNav = activeView !== 'player' && activeView !== 'auth';

  return (
    <div className="min-h-dvh bg-[#0B0B0E] text-white">
      <a href="#main-content" className="skip-link visually-hidden">
        Skip to content
      </a>

      {/* Desktop Left Sidebar */}
      <DesktopSidebar
        activeView={activeView}
        providerStatus={discoverProviderStatus || homeData?.providerStatus || null}
        canInstall={pwa.canPrompt}
        isInstalled={pwa.isInstalled}
        onNavigate={navigateTo}
        onInstallClick={() => void pwa.promptInstall()}
      />

      {/* Main Content Area */}
      <div className={showShellNav ? 'lg:pl-[240px] flex flex-col min-h-dvh' : 'min-h-dvh'}>
        {!isFullBleed && (
          <TopHeader
            searchQuery={searchInput}
            onSearchChange={setSearchInput}
            onSearchSubmit={handleSearchSubmit}
            onNavigate={navigateTo}
            onRefresh={() => void loadHome(true)}
            isRefreshing={refreshing}
            notice={homeError || homeData?.notice}
          />
        )}

        <main
          id="main-content"
          className={
            isFullBleed
              ? 'flex-1 w-full'
              : 'flex-1 w-full max-w-[1440px] mx-auto px-4 lg:px-7 pt-5 pb-24 lg:pb-12 pine-ambient'
          }
        >
          {activeView === 'home' && (
            <HomeFeedView
              videos={homeFeedVideos}
              loading={homeLoading}
              onOpenDetails={handleOpenDetails}
              onOpenPlayer={handleOpenPlayer}
              onOpenDiscover={() => navigateTo('discover')}
              onOpenComments={setCommentsVideo}
              onOpenEpisodes={(video, episodes) =>
                setEpisodesSheetState({ open: true, video, episodes })
              }
            />
          )}

          {activeView === 'discover' && (
            <DiscoverView
              homeFeed={homeData}
              homeLoading={homeLoading}
              categories={homeData?.categories || []}
              selectedCategory={discoverCategory}
              onSelectCategory={setDiscoverCategory}
              searchQuery={searchInput}
              submittedQuery={submittedQuery}
              onSearchChange={setSearchInput}
              onSearchSubmit={handleSearchSubmit}
              onClearSearch={handleClearSearch}
              provider={discoverProvider}
              onProviderChange={setDiscoverProvider}
              orientation={discoverOrientation}
              onOrientationChange={setDiscoverOrientation}
              order={discoverOrder}
              onOrderChange={setDiscoverOrder}
              duration={discoverDuration}
              onDurationChange={setDiscoverDuration}
              videos={discoverVideosList}
              loading={discoverLoading}
              loadingMore={discoverLoadingMore}
              hasMore={discoverHasMore}
              onLoadMore={() =>
                void fetchDiscover({
                  page: discoverPage + 1,
                  pageToken: discoverNextToken || undefined,
                  append: true,
                })
              }
              totalFilteredOut={discoverFilteredOut}
              emptyReason={discoverEmptyReason}
              notice={discoverNotice}
              cached={discoverCached}
              providerStatus={discoverProviderStatus || homeData?.providerStatus || null}
              onRetry={() => {
                if (shouldFetchDiscover) void fetchDiscover({ page: 1, append: false, refresh: true });
                else void loadHome(true);
              }}
              onPlay={handleOpenPlayer}
              onOpenDetails={handleOpenDetails}
              getProgressPercent={getProgressPercent}
            />
          )}

          {activeView === 'details' && detailsVideo && (
            <DramaDetailsView
              video={detailsVideo}
              relatedFallback={discoveredPool}
              onBack={() => navigateTo(previousView === 'details' ? 'discover' : previousView)}
              onPlay={handleOpenPlayer}
              onOpenDetails={handleOpenDetails}
              onOpenComments={setCommentsVideo}
            />
          )}

          {activeView === 'player' && playerVideo && (
            <VideoPlayerPage
              video={playerVideo}
              queue={playerQueue}
              onSelectVideo={handleOpenPlayer}
              onBack={() => navigateTo(previousView === 'player' ? 'home' : previousView)}
              onOpenDetails={handleOpenDetails}
              onOpenComments={setCommentsVideo}
              onOpenEpisodes={(video, episodes) =>
                setEpisodesSheetState({ open: true, video, episodes })
              }
            />
          )}

          {activeView === 'inbox' && (
            <InboxView
              onOpenDetails={handleOpenDetails}
              onOpenDiscover={() => navigateTo('discover')}
            />
          )}

          {activeView === 'profile' && (
            <ProfileView
              categories={homeData?.categories || []}
              isInstalled={pwa.isInstalled}
              onInstallClick={() => void pwa.promptInstall()}
              onNavigate={navigateTo}
              onPlay={handleOpenPlayer}
              onOpenDetails={handleOpenDetails}
            />
          )}

          {activeView === 'library' && (
            <LibraryViews
              recommendedVideos={recommendedForLibrary}
              onPlay={handleOpenPlayer}
              onOpenDetails={handleOpenDetails}
              onExplore={() => navigateTo('discover')}
            />
          )}

          {activeView === 'auth' && (
            <AuthView
              onSuccess={() => navigateTo('profile')}
              onGuestContinue={() => navigateTo('home')}
            />
          )}

          {activeView === 'admin' && (
            <AdminSettingsView
              onConfigChanged={() => void loadHome(true)}
              discoveredPool={discoveredPool}
              onPlay={(v) => handleOpenPlayer(v, discoveredPool)}
              onOpenDetails={handleOpenDetails}
            />
          )}
        </main>
      </div>

      {/* Exact PineDrama 4-tab Mobile Bottom Navigation */}
      <MobileBottomNav activeView={activeView} onNavigate={navigateTo} />

      {/* Shared Native Modal Sheets & Dialogs */}
      <CommentsSheet video={commentsVideo} onClose={() => setCommentsVideo(null)} />
      <EpisodesSheet
        open={episodesSheetState.open}
        title={episodesSheetState.video?.title}
        currentVideo={episodesSheetState.video}
        episodes={episodesSheetState.episodes}
        onSelect={(ep) => {
          const list = episodesSheetState.episodes.length ? episodesSheetState.episodes : [ep];
          handleOpenPlayer(ep, list);
        }}
        onClose={() => setEpisodesSheetState((s) => ({ ...s, open: false }))}
      />
      <AuthDialog />
      <PwaInstallDialog
        open={pwa.showHelp}
        canPrompt={pwa.canPrompt}
        onPrompt={() => void pwa.promptInstall()}
        onClose={() => pwa.setShowHelp(false)}
      />
      <ToastContainer />
    </div>
  );
}
