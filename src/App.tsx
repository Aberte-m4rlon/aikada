import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { Loader2 } from 'lucide-react';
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
import { VideoPlayerPage } from './components/VideoPlayerPage';
import { useApp } from './context/AppContext';
import { usePwaInstall } from './hooks/usePwaInstall';
import { discoverVideos, getHomeFeed, getVideoDetail } from './lib/api';
import type {
  AppView,
  HomeFeedResponse,
  VideoItem,
  VideoProvider,
} from './types';

const AdminSettingsView = lazy(() =>
  import('./components/AdminSettingsView').then((m) => ({ default: m.AdminSettingsView }))
);

function mapParamToView(raw: string | null, hasId = false): AppView {
  switch (raw) {
    case 'home':
    case 'shorts':
      return 'home';
    case 'discover':
    case 'explore':
    case 'movies':
      return 'discover';
    case 'details':
      return hasId ? 'details' : 'discover';
    case 'player':
      return hasId ? 'player' : 'home';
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
  return mapParamToView(params.get('view'), Boolean(params.get('id')));
}

export default function App() {
  const { authMode, history, addRecentSearch, seedEpisodeNotifications, pushToast } = useApp();
  const pwa = usePwaInstall();

  const [activeView, setActiveView] = useState<AppView>(readInitialView);
  const [previousView, setPreviousView] = useState<AppView>('home');
  const [hydratingLink, setHydratingLink] = useState(false);

  const [homeData, setHomeData] = useState<HomeFeedResponse | null>(null);
  const [homeLoading, setHomeLoading] = useState(true);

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
  const [discoverEmptyReason, setDiscoverEmptyReason] = useState<string | undefined>();
  const [discoverNotice, setDiscoverNotice] = useState<string | undefined>();

  const [detailsVideo, setDetailsVideo] = useState<VideoItem | null>(null);
  const [playerVideo, setPlayerVideo] = useState<VideoItem | null>(null);
  const [playerQueue, setPlayerQueue] = useState<VideoItem[]>([]);

  const [commentsVideo, setCommentsVideo] = useState<VideoItem | null>(null);
  const [episodesSheetState, setEpisodesSheetState] = useState<{
    open: boolean;
    video: VideoItem | null;
    episodes: VideoItem[];
  }>({ open: false, video: null, episodes: [] });

  const syncUrl = useCallback((view: AppView, targetVideo?: VideoItem | null) => {
    if (typeof window === 'undefined') return;
    const url = new URL(window.location.href);
    if (view === 'home') {
      url.searchParams.delete('view');
      url.searchParams.delete('id');
      url.searchParams.delete('provider');
    } else if ((view === 'details' || view === 'player') && targetVideo) {
      url.searchParams.set('view', view);
      url.searchParams.set('id', targetVideo.id);
      url.searchParams.set('provider', targetVideo.provider || 'peertube');
    } else {
      url.searchParams.set('view', view);
      url.searchParams.delete('id');
      url.searchParams.delete('provider');
    }
    window.history.pushState({ view, id: targetVideo?.id }, '', url.toString());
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

  useEffect(() => {
    const onPop = () => setActiveView(readInitialView());
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  // Hydrate deep-linked ?view=details&id=... or ?view=player&id=...
  useEffect(() => {
    const needsDetails = activeView === 'details' && !detailsVideo;
    const needsPlayer = activeView === 'player' && !playerVideo;
    if (!needsDetails && !needsPlayer) return;

    const params = new URLSearchParams(window.location.search);
    const id = params.get('id')?.trim();
    const provider = (params.get('provider')?.trim().toLowerCase() || undefined) as
      | VideoProvider
      | undefined;

    if (!id) {
      setActiveView('discover');
      syncUrl('discover');
      return;
    }

    const controller = new AbortController();
    setHydratingLink(true);
    getVideoDetail(id, undefined, provider, controller.signal)
      .then((res) => {
        if (!res.video) {
          pushToast('Drama not found', 'error');
          setActiveView('discover');
          syncUrl('discover');
          return;
        }
        if (needsDetails) {
          setDetailsVideo(res.video);
        } else {
          setPlayerVideo(res.video);
          setPlayerQueue([res.video, ...(res.episodes || []).filter((e) => e.id !== res.video!.id)]);
        }
      })
      .catch(() => {
        if (controller.signal.aborted) return;
        pushToast('Drama unavailable', 'error');
        setActiveView('discover');
        syncUrl('discover');
      })
      .finally(() => {
        if (!controller.signal.aborted) setHydratingLink(false);
      });

    return () => controller.abort();
  }, [activeView, detailsVideo, playerVideo, pushToast, syncUrl]);

  useEffect(() => {
    const authTitle =
      authMode === 'signup'
        ? 'Sign up | AIKADA'
        : authMode === 'forgot'
          ? 'Reset password | AIKADA'
          : 'Log in | AIKADA';
    const titles: Record<AppView, string> = {
      home: 'AIKADA — AI Short Dramas',
      discover: 'Discover | AIKADA',
      details: detailsVideo ? `${detailsVideo.title} | AIKADA` : 'Drama | AIKADA',
      player: playerVideo ? `${playerVideo.title} | AIKADA` : 'Watch | AIKADA',
      inbox: 'Inbox | AIKADA',
      profile: 'Profile | AIKADA',
      library: 'Library | AIKADA',
      auth: authTitle,
      admin: 'Admin | AIKADA',
    };
    document.title = titles[activeView];
  }, [activeView, authMode, detailsVideo, playerVideo]);

  const loadHome = useCallback(
    async (forceRefresh = false) => {
      setHomeLoading(true);
      try {
        const data = await getHomeFeed(forceRefresh);
        setHomeData(data);
        const latestPool = data.newReleases || data.latestEpisodes || data.latest || [];
        if (latestPool.length > 0) seedEpisodeNotifications(latestPool);
        if (forceRefresh) pushToast('Catalog refreshed', 'success');
      } catch (err) {
        pushToast((err as Error)?.message || 'Failed to load dramas', 'error');
      } finally {
        setHomeLoading(false);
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
        setDiscoverEmptyReason(res.emptyReason);
        setDiscoverNotice(res.notice);
      } catch (err) {
        setDiscoverNotice((err as Error)?.message || 'Search failed.');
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
    if (shouldFetchDiscover) void fetchDiscover({ page: 1, append: false });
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
      syncUrl('details', video);
      window.scrollTo({ top: 0, behavior: 'auto' });
    },
    [activeView, syncUrl]
  );

  const handleOpenPlayer = useCallback(
    (video: VideoItem, queue?: VideoItem[]) => {
      if (activeView !== 'player') setPreviousView(activeView);
      setPlayerVideo(video);
      setPlayerQueue(queue && queue.length > 0 ? queue : [video]);
      setActiveView('player');
      syncUrl('player', video);
      window.scrollTo({ top: 0, behavior: 'auto' });
    },
    [activeView, syncUrl]
  );

  const getProgressPercent = useCallback(
    (videoId: string): number | undefined => {
      const entry = history.find((h) => h.videoId === videoId);
      if (!entry || entry.durationSeconds <= 0) return undefined;
      return Math.round((entry.progressSeconds / entry.durationSeconds) * 100);
    },
    [history]
  );

  const discoveredPool = useMemo(() => {
    const all = [
      ...(homeData?.shorts || []),
      ...(homeData?.featured || []),
      ...(homeData?.trending || []),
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

  const homeFeedVideos = useMemo(() => {
    const shorts = homeData?.shorts || [];
    const verticalRest = discoveredPool.filter((v) => v.orientation === 'vertical' || v.isShort);
    const others = homeData?.trending || [];
    const combined = [...shorts, ...verticalRest, ...others];
    const seen = new Set<string>();
    return combined.filter((v) => {
      if (v.embeddable === false || v.ageRestricted || (v.privacyStatus && v.privacyStatus !== 'public')) {
        return false;
      }
      if (seen.has(v.id)) return false;
      seen.add(v.id);
      return true;
    });
  }, [discoveredPool, homeData]);

  const isFullBleed = activeView === 'home' || activeView === 'player' || activeView === 'auth';
  const showShellNav = activeView !== 'player' && activeView !== 'auth';

  return (
    <div className="min-h-dvh bg-[#0B0B0E] text-white">
      <a href="#main-content" className="skip-link visually-hidden">
        Skip to content
      </a>

      <DesktopSidebar activeView={activeView} onNavigate={navigateTo} />

      <div className={showShellNav ? 'lg:pl-[212px] flex flex-col min-h-dvh' : 'min-h-dvh'}>
        <main
          id="main-content"
          className={
            isFullBleed
              ? 'flex-1 w-full'
              : 'flex-1 w-full max-w-[1320px] mx-auto px-4 lg:px-7 pt-4 lg:pt-6 pb-20 lg:pb-10'
          }
        >
          {activeView === 'home' && (
            <HomeFeedView
              videos={homeFeedVideos}
              loading={homeLoading}
              onOpenDetails={handleOpenDetails}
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
              emptyReason={discoverEmptyReason}
              notice={discoverNotice}
              onRetry={() => {
                if (shouldFetchDiscover) void fetchDiscover({ page: 1, append: false, refresh: true });
                else void loadHome(true);
              }}
              onPlay={handleOpenPlayer}
              onOpenDetails={handleOpenDetails}
              getProgressPercent={getProgressPercent}
            />
          )}

          {activeView === 'details' &&
            (detailsVideo ? (
              <DramaDetailsView
                video={detailsVideo}
                relatedFallback={discoveredPool}
                onBack={() => navigateTo(previousView === 'details' ? 'discover' : previousView)}
                onPlay={handleOpenPlayer}
                onOpenDetails={handleOpenDetails}
                onOpenComments={setCommentsVideo}
              />
            ) : hydratingLink ? (
              <div className="flex items-center justify-center min-h-[60vh]">
                <Loader2 className="w-6 h-6 animate-spin text-[#FE2C55]" />
              </div>
            ) : null)}

          {activeView === 'player' &&
            (playerVideo ? (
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
            ) : hydratingLink ? (
              <div className="flex items-center justify-center min-h-[60vh]">
                <Loader2 className="w-6 h-6 animate-spin text-[#FE2C55]" />
              </div>
            ) : null)}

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
            <Suspense
              fallback={
                <div className="flex items-center justify-center py-20">
                  <Loader2 className="w-6 h-6 animate-spin text-[#FE2C55]" />
                </div>
              }
            >
              <AdminSettingsView
                onConfigChanged={() => void loadHome(true)}
                discoveredPool={discoveredPool}
                onPlay={(v) => handleOpenPlayer(v, discoveredPool)}
                onOpenDetails={handleOpenDetails}
              />
            </Suspense>
          )}
        </main>
      </div>

      <MobileBottomNav activeView={activeView} onNavigate={navigateTo} />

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
