import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bookmark,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Eye,
  EyeOff,
  Heart,
  ListVideo,
  MessageCircle,
  Play,
  Search,
  Share2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { normalizeCreatorKey, useApp } from '../context/AppContext';
import { getVideoDetail } from '../lib/api';
import { formatCleanTitle, formatCompactNumber } from '../lib/format';
import type { VideoItem } from '../types';
import { VideoPlayer } from './VideoPlayer';

interface HomeFeedViewProps {
  videos: VideoItem[];
  loading: boolean;
  onOpenDetails: (video: VideoItem) => void;
  onOpenDiscover: () => void;
  onOpenComments: (video: VideoItem) => void;
  onOpenEpisodes: (video: VideoItem, episodes: VideoItem[]) => void;
}

type FeedTab = 'foryou' | 'following';

export function HomeFeedView({
  videos,
  loading,
  onOpenDetails,
  onOpenDiscover,
  onOpenComments,
  onOpenEpisodes,
}: HomeFeedViewProps) {
  const {
    isFavorite,
    toggleFavorite,
    isLiked,
    toggleLike,
    follows,
    preferences,
    recordProgress,
    getProgress,
    pushToast,
  } = useApp();

  const [feedTab, setFeedTab] = useState<FeedTab>('foryou');
  const [activeIndex, setActiveIndex] = useState(0);
  const [muted, setMuted] = useState(preferences.prefer_shorts_muted);
  const [activeEpisodes, setActiveEpisodes] = useState<VideoItem[]>([]);
  const [heartBurstId, setHeartBurstId] = useState<string | null>(null);
  const [cleanMode, setCleanMode] = useState(false);
  const [erroredIds, setErroredIds] = useState<Record<string, boolean>>({});
  const [enrichedVideos, setEnrichedVideos] = useState<Record<string, VideoItem>>({});
  const lastTapRef = useRef<number>(0);
  const autoSkipCountRef = useRef<number>(0);
  const autoSkipTimerRef = useRef<number | null>(null);
  const trackRef = useRef<HTMLDivElement>(null);

  const feedItems = useMemo(() => {
    if (feedTab === 'following') {
      const keys = new Set(follows.map((f) => f.creatorKey));
      if (keys.size === 0) return [];
      return videos.filter((v) => keys.has(normalizeCreatorKey(v.channelTitle)));
    }
    return videos;
  }, [feedTab, follows, videos]);

  const clampedIndex = feedItems.length > 0 ? Math.min(activeIndex, feedItems.length - 1) : 0;
  const activeVideo = feedItems[clampedIndex] ?? null;

  useEffect(() => {
    autoSkipCountRef.current = 0;
    setActiveIndex(0);
    trackRef.current?.scrollTo({ top: 0, behavior: 'auto' });
  }, [feedTab]);

  useEffect(() => {
    return () => {
      if (autoSkipTimerRef.current !== null) window.clearTimeout(autoSkipTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!activeVideo) {
      setActiveEpisodes([]);
      return;
    }
    const controller = new AbortController();
    setActiveEpisodes([activeVideo]);
    getVideoDetail(activeVideo.id, activeVideo.categorySlug, activeVideo.provider, controller.signal)
      .then((res) => {
        if (res.video && (res.video.hlsUrl || res.video.videoUrl)) {
          setEnrichedVideos((prev) => ({
            ...prev,
            [activeVideo.id]: res.video!,
          }));
        }
        if (res.episodes && res.episodes.length > 0) {
          setActiveEpisodes([
            res.video || activeVideo,
            ...res.episodes.filter((e) => e.id !== activeVideo.id),
          ]);
        }
      })
      .catch(() => {});
    return () => controller.abort();
  }, [activeVideo?.id, activeVideo?.categorySlug, activeVideo?.provider]);

  useEffect(() => {
    const track = trackRef.current;
    if (!track || feedItems.length === 0) return;

    const handleSnapChange = (e: Event) => {
      const ev = e as Event & { snapTargetBlock?: Element | null };
      const idxAttr = ev.snapTargetBlock?.getAttribute('data-slide-index');
      if (idxAttr !== null && idxAttr !== undefined) {
        const parsed = Number(idxAttr);
        if (!Number.isNaN(parsed)) setActiveIndex(parsed);
      }
    };

    const slides = Array.from(track.querySelectorAll<HTMLElement>('[data-slide-index]'));
    const io = new IntersectionObserver(
      (entries) => {
        let best: { idx: number; ratio: number } | null = null;
        for (const entry of entries) {
          const idx = Number((entry.target as HTMLElement).dataset.slideIndex);
          if (entry.isIntersecting && (!best || entry.intersectionRatio > best.ratio)) {
            best = { idx, ratio: entry.intersectionRatio };
          }
        }
        if (best && best.ratio >= 0.55) setActiveIndex(best.idx);
      },
      { root: track, threshold: [0.55, 0.75] }
    );

    slides.forEach((el) => io.observe(el));
    track.addEventListener('scrollsnapchange', handleSnapChange);
    return () => {
      io.disconnect();
      track.removeEventListener('scrollsnapchange', handleSnapChange);
    };
  }, [feedItems.length]);

  const scrollToSlide = useCallback(
    (idx: number, isAutoSkip = false) => {
      if (!isAutoSkip) autoSkipCountRef.current = 0;
      const track = trackRef.current;
      if (!track || feedItems.length === 0) return;
      const target = Math.max(0, Math.min(feedItems.length - 1, idx));
      setActiveIndex(target);
      const slideEl = track.querySelector<HTMLElement>(`[data-slide-index="${target}"]`);
      slideEl?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    },
    [feedItems.length]
  );

  const handleVideoErrorState = useCallback(
    (videoId: string, idx: number, isActiveSlide: boolean, hasError: boolean) => {
      setErroredIds((prev) => {
        if (Boolean(prev[videoId]) === hasError) return prev;
        return { ...prev, [videoId]: hasError };
      });
      if (hasError && isActiveSlide && idx < feedItems.length - 1 && autoSkipCountRef.current < 4) {
        if (autoSkipTimerRef.current !== null) window.clearTimeout(autoSkipTimerRef.current);
        autoSkipCountRef.current += 1;
        autoSkipTimerRef.current = window.setTimeout(() => {
          scrollToSlide(idx + 1, true);
        }, 250);
      }
    },
    [feedItems.length, scrollToSlide]
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (document.querySelector('dialog[open]')) return;
      if (e.key === 'ArrowDown' || e.key === 'j') {
        e.preventDefault();
        scrollToSlide(clampedIndex + 1);
      } else if (e.key === 'ArrowUp' || e.key === 'k') {
        e.preventDefault();
        scrollToSlide(clampedIndex - 1);
      } else if (e.key === 'm') {
        setMuted((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [clampedIndex, scrollToSlide]);

  const handleShare = async (video: VideoItem) => {
    const url = video.canonicalUrl || video.youtubeUrl;
    try {
      if (navigator.share) {
        await navigator.share({ title: formatCleanTitle(video.title), url });
      } else {
        await navigator.clipboard.writeText(url);
        pushToast('Link copied', 'success');
      }
    } catch {
      // cancelled
    }
  };

  const handleDoubleTapLike = (video: VideoItem) => {
    const now = Date.now();
    if (now - lastTapRef.current < 300) {
      if (!isLiked(video.id)) void toggleLike(video);
      setHeartBurstId(video.id);
      window.setTimeout(() => setHeartBurstId(null), 750);
    }
    lastTapRef.current = now;
  };

  return (
    <div className="relative w-full h-[calc(100dvh-64px-max(0.5rem,env(safe-area-inset-bottom,0px)))] lg:h-dvh bg-[#000000] overflow-hidden select-none flex items-center justify-center">
      {/* Minimal Floating Top Bar: For You | Following + Search */}
      {!cleanMode && (
        <header className="pointer-events-none absolute top-0 inset-x-0 z-30 px-4 pt-safe-3 pb-7 bg-gradient-to-b from-black/85 via-black/40 to-transparent">
          <div className="relative min-h-[44px] flex items-center justify-center">
            <div
              role="tablist"
              aria-label="Home feed"
              className="pointer-events-auto flex items-center gap-6"
            >
              <button
                type="button"
                role="tab"
                aria-selected={feedTab === 'following'}
                onClick={() => setFeedTab('following')}
                className={`min-h-[40px] flex items-center pb-1 text-[15px] font-extrabold tracking-tight transition cursor-pointer ${
                  feedTab === 'following'
                    ? 'pine-tab-active text-white drop-shadow'
                    : 'text-white/65 hover:text-white'
                }`}
              >
                Following
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={feedTab === 'foryou'}
                onClick={() => setFeedTab('foryou')}
                className={`min-h-[40px] flex items-center pb-1 text-[15px] font-extrabold tracking-tight transition cursor-pointer ${
                  feedTab === 'foryou'
                    ? 'pine-tab-active text-white drop-shadow'
                    : 'text-white/65 hover:text-white'
                }`}
              >
                For You
              </button>
            </div>

            <button
              type="button"
              onClick={onOpenDiscover}
              aria-label="Search dramas"
              className="pointer-events-auto absolute right-0 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-black/50 hover:bg-black/75 text-white flex items-center justify-center backdrop-blur-md transition cursor-pointer"
            >
              <Search className="w-4 h-4" />
            </button>
          </div>
        </header>
      )}

      {loading && videos.length === 0 ? (
        <div className="w-full max-w-[420px] h-full sm:h-[94dvh] sm:rounded-2xl skeleton-pulse" />
      ) : feedTab === 'following' && feedItems.length === 0 ? (
        <div className="px-6 text-center max-w-xs space-y-3">
          <h1 className="font-display font-bold text-lg text-white">No followed series yet</h1>
          <p className="text-xs text-zinc-400">Follow a creator on a drama page to see new drops here.</p>
          <button
            type="button"
            onClick={() => setFeedTab('foryou')}
            className="px-5 py-2 rounded-full bg-[#FE2C55] text-white text-xs font-bold cursor-pointer"
          >
            Watch For You
          </button>
        </div>
      ) : feedItems.length === 0 ? (
        <div className="px-6 text-center max-w-xs space-y-3">
          <h1 className="font-display font-bold text-lg text-white">No dramas right now</h1>
          <button
            type="button"
            onClick={onOpenDiscover}
            className="px-5 py-2 rounded-full bg-[#FE2C55] text-white text-xs font-bold cursor-pointer"
          >
            Open Discover
          </button>
        </div>
      ) : (
        <div
          ref={trackRef}
          className="pine-feed-track w-full h-full overflow-y-auto no-scrollbar snap-y snap-mandatory"
        >
          {feedItems.map((video, idx) => {
            const isActive = idx === clampedIndex;
            const isNear = Math.abs(idx - clampedIndex) <= 1;
            const isErrored = Boolean(erroredIds[video.id]);
            const showOverlays = !cleanMode && !isErrored;
            const saved = isFavorite(video.id);
            const liked = isLiked(video.id);
            const progress = getProgress(video.id);
            const startAt =
              progress &&
              progress.progressSeconds > 5 &&
              progress.progressSeconds < (video.durationSeconds || 9999) - 10
                ? progress.progressSeconds
                : 0;
            const epText = video.episodeNumber ? `EP ${video.episodeNumber}` : 'EP 1';
            const cleanTitle = formatCleanTitle(video.title);

            return (
              <section
                key={video.id}
                data-slide-index={idx}
                aria-label={cleanTitle}
                className="pine-feed-slide relative w-full h-full flex items-center justify-center bg-black overflow-hidden"
              >
                <img
                  src={video.thumbnailHigh || video.thumbnail}
                  alt=""
                  aria-hidden="true"
                  className="hidden sm:block absolute inset-0 w-full h-full object-cover opacity-20 blur-3xl scale-110 pointer-events-none"
                />

                <div
                  onClick={
                    video.provider === 'dailymotion' || video.provider === 'odysee'
                      ? undefined
                      : () => handleDoubleTapLike(video)
                  }
                  className={
                    video.orientation === 'vertical'
                      ? 'relative w-full h-full sm:w-auto sm:h-[calc(100%-24px)] sm:aspect-[9/16] sm:rounded-2xl overflow-hidden bg-black shadow-2xl'
                      : 'relative w-full h-full flex items-center justify-center lg:w-[min(920px,calc(100%-150px))] lg:h-auto lg:aspect-video lg:rounded-2xl overflow-hidden bg-black shadow-2xl'
                  }
                >
                  {isActive ? (
                    <VideoPlayer
                      video={enrichedVideos[video.id] || video}
                      startSeconds={startAt}
                      autoplay
                      muted={muted}
                      vertical={video.orientation === 'vertical'}
                      showCustomControls={false}
                      onProgress={(sec, dur) => recordProgress(video, sec, dur)}
                      onErrorState={(hasErr) => handleVideoErrorState(video.id, idx, isActive, hasErr)}
                      onEnded={() => {
                        if (preferences.autoplay_next && idx < feedItems.length - 1) {
                          scrollToSlide(idx + 1);
                        }
                      }}
                      onNext={() => scrollToSlide(idx + 1)}
                    />
                  ) : isNear ? (
                    <div className="relative w-full h-full bg-black">
                      <img
                        src={video.thumbnailHigh || video.thumbnail}
                        alt={cleanTitle}
                        className="w-full h-full object-cover opacity-80"
                      />
                      <div className="absolute inset-0 flex items-center justify-center">
                        <Play className="w-12 h-12 text-white/90 fill-current" />
                      </div>
                      <div
                        role="progressbar"
                        aria-label="Short playback progress"
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-valuenow={0}
                        className="pointer-events-none absolute inset-x-0 bottom-0 h-1 bg-white/20"
                      />
                    </div>
                  ) : (
                    <div className="w-full h-full bg-black" />
                  )}

                  {heartBurstId === video.id && (
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 flex items-center justify-center z-30"
                    >
                      <Heart className="w-24 h-24 text-[#FE2C55] fill-current heart-burst drop-shadow-2xl" />
                    </div>
                  )}

                  {showOverlays && isActive && muted && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setMuted(false);
                      }}
                      className="absolute left-3.5 top-20 lg:top-4 z-20 inline-flex items-center gap-1.5 min-h-[32px] px-3 rounded-full bg-black/55 hover:bg-black/80 text-[11px] font-bold text-white backdrop-blur-md transition cursor-pointer"
                    >
                      <VolumeX className="w-3.5 h-3.5 text-[#FE2C55]" aria-hidden="true" />
                      Tap for sound
                    </button>
                  )}

                  {showOverlays && (
                    <>
                      {video.provider !== 'dailymotion' && video.provider !== 'odysee' && (
                        <div
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-x-0 bottom-0 h-[42%] bg-gradient-to-t from-black/90 via-black/35 to-transparent z-10"
                        />
                      )}

                      {/* Right Rail: 44x44px touch targets */}
                      <div
                        className={`absolute right-2.5 z-20 flex flex-col items-center gap-2.5 ${
                          video.provider === 'dailymotion' || video.provider === 'odysee'
                            ? 'bottom-28'
                            : 'bottom-16'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            void toggleLike(video);
                          }}
                          aria-pressed={liked}
                          aria-label={liked ? 'Unlike' : 'Like'}
                          className="w-11 h-11 rounded-full bg-black/35 hover:bg-black/60 backdrop-blur-sm flex flex-col items-center justify-center text-white transition cursor-pointer"
                        >
                          <Heart
                            className={`w-6 h-6 drop-shadow transition ${
                              liked ? 'text-[#FE2C55] fill-current' : 'text-white'
                            }`}
                          />
                          {video.likeCount !== null && video.likeCount > 0 && (
                            <span className="text-[9px] font-bold leading-none mt-0.5 tabular-nums">
                              {formatCompactNumber(video.likeCount + (liked ? 1 : 0))}
                            </span>
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            void toggleFavorite(video);
                          }}
                          aria-pressed={saved}
                          aria-label={saved ? 'Remove from watchlist' : 'Save to watchlist'}
                          className="w-11 h-11 rounded-full bg-black/35 hover:bg-black/60 backdrop-blur-sm flex items-center justify-center text-white transition cursor-pointer"
                        >
                          <Bookmark
                            className={`w-6 h-6 drop-shadow transition ${
                              saved ? 'text-[#FFB800] fill-current' : 'text-white'
                            }`}
                          />
                        </button>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onOpenComments(video);
                          }}
                          aria-label="Comments"
                          className="w-11 h-11 rounded-full bg-black/35 hover:bg-black/60 backdrop-blur-sm flex items-center justify-center text-white transition cursor-pointer"
                        >
                          <MessageCircle className="w-6 h-6 drop-shadow" />
                        </button>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            void handleShare(video);
                          }}
                          aria-label="Share"
                          className="w-11 h-11 rounded-full bg-black/35 hover:bg-black/60 backdrop-blur-sm flex items-center justify-center text-white transition cursor-pointer"
                        >
                          <Share2 className="w-5 h-5 drop-shadow" />
                        </button>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setMuted((prev) => !prev);
                          }}
                          aria-pressed={muted}
                          aria-label={muted ? 'Unmute' : 'Mute'}
                          className="w-11 h-11 rounded-full bg-black/35 hover:bg-black/60 backdrop-blur-sm flex items-center justify-center text-white transition cursor-pointer"
                        >
                          {muted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
                        </button>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setCleanMode(true);
                          }}
                          aria-label="Hide controls"
                          title="Hide controls"
                          className="w-11 h-11 rounded-full bg-black/35 hover:bg-black/60 backdrop-blur-sm flex items-center justify-center text-white/90 hover:text-white transition cursor-pointer"
                        >
                          <EyeOff className="w-5 h-5" />
                        </button>
                      </div>

                      {/* Minimal Bottom Overlay: Clean Title + Single Episodes Pill */}
                      <div
                        className={`absolute left-3.5 right-16 z-20 space-y-2.5 ${
                          video.provider === 'dailymotion' || video.provider === 'odysee'
                            ? 'bottom-16'
                            : 'bottom-5'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onOpenDetails(video);
                          }}
                          className="block text-left cursor-pointer"
                        >
                          <h2 className="font-display font-bold text-[15px] text-white leading-snug line-clamp-2 drop-shadow">
                            {cleanTitle}
                          </h2>
                        </button>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onOpenEpisodes(
                              video,
                              isActive && activeEpisodes.length > 0 ? activeEpisodes : [video]
                            );
                          }}
                          className="inline-flex items-center gap-1.5 min-h-[36px] px-3.5 py-1.5 rounded-full bg-white/15 hover:bg-white/25 backdrop-blur-md text-[11px] font-bold text-white transition cursor-pointer"
                        >
                          <ListVideo className="w-3.5 h-3.5 text-[#FE2C55]" />
                          {epText} · Episodes
                          <ChevronRight className="w-3 h-3 opacity-80" />
                        </button>
                      </div>
                    </>
                  )}
                </div>
              </section>
            );
          })}
        </div>
      )}

      {/* Subtle restore icon when Clean View is active */}
      {cleanMode && feedItems.length > 0 && (
        <button
          type="button"
          onClick={() => setCleanMode(false)}
          aria-label="Show controls"
          title="Show controls"
          className="absolute right-4 bottom-5 z-30 w-10 h-10 rounded-full bg-black/45 text-white/75 hover:text-white opacity-45 hover:opacity-100 flex items-center justify-center backdrop-blur-sm transition cursor-pointer"
        >
          <Eye className="w-4 h-4" />
        </button>
      )}

      {/* Subtle Desktop Up/Down Arrows */}
      {!cleanMode && feedItems.length > 1 && (
        <div className="hidden lg:flex flex-col gap-2 absolute right-6 top-1/2 -translate-y-1/2 z-30">
          <button
            type="button"
            disabled={clampedIndex === 0}
            onClick={() => scrollToSlide(clampedIndex - 1)}
            aria-label="Previous drama"
            className="w-10 h-10 rounded-full bg-white/[0.08] hover:bg-white/[0.16] text-white flex items-center justify-center disabled:opacity-25 transition cursor-pointer"
          >
            <ChevronUp className="w-5 h-5" />
          </button>
          <button
            type="button"
            disabled={clampedIndex >= feedItems.length - 1}
            onClick={() => scrollToSlide(clampedIndex + 1)}
            aria-label="Next drama"
            className="w-10 h-10 rounded-full bg-white/[0.08] hover:bg-white/[0.16] text-white flex items-center justify-center disabled:opacity-25 transition cursor-pointer"
          >
            <ChevronDown className="w-5 h-5" />
          </button>
        </div>
      )}
    </div>
  );
}
