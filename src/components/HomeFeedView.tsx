import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bookmark,
  Check,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  Heart,
  Info,
  ListVideo,
  Maximize2,
  MessageCircle,
  Play,
  Plus,
  Search,
  Share2,
  Sparkles,
  UserPlus,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { normalizeCreatorKey, useApp } from '../context/AppContext';
import { getVideoDetail } from '../lib/api';
import { formatCompactNumber, formatViewCount } from '../lib/format';
import type { VideoItem } from '../types';
import { VideoPlayer } from './VideoPlayer';

interface HomeFeedViewProps {
  videos: VideoItem[];
  loading: boolean;
  onOpenDetails: (video: VideoItem) => void;
  onOpenPlayer: (video: VideoItem, queue?: VideoItem[]) => void;
  onOpenDiscover: () => void;
  onOpenComments: (video: VideoItem) => void;
  onOpenEpisodes: (video: VideoItem, episodes: VideoItem[]) => void;
}

type FeedTab = 'foryou' | 'following';

export function HomeFeedView({
  videos,
  loading,
  onOpenDetails,
  onOpenPlayer,
  onOpenDiscover,
  onOpenComments,
  onOpenEpisodes,
}: HomeFeedViewProps) {
  const {
    isFavorite,
    toggleFavorite,
    isLiked,
    toggleLike,
    isFollowingCreator,
    toggleFollowCreator,
    follows,
    preferences,
    recordProgress,
    getProgress,
    pushToast,
  } = useApp();

  const [feedTab, setFeedTab] = useState<FeedTab>('foryou');
  const [activeIndex, setActiveIndex] = useState(0);
  const [muted, setMuted] = useState(preferences.prefer_shorts_muted);
  const [cleanMode, setCleanMode] = useState(false);
  const [companionTab, setCompanionTab] = useState<'info' | 'episodes' | 'upnext'>('info');
  const [activeEpisodes, setActiveEpisodes] = useState<VideoItem[]>([]);
  const [heartBurstId, setHeartBurstId] = useState<string | null>(null);
  const lastTapRef = useRef<number>(0);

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
    setActiveIndex(0);
    trackRef.current?.scrollTo({ top: 0, behavior: 'auto' });
  }, [feedTab]);

  // Preload episodes for active slide (used by Episodes sheet & desktop companion panel)
  useEffect(() => {
    if (!activeVideo) {
      setActiveEpisodes([]);
      return;
    }
    const controller = new AbortController();
    setActiveEpisodes([activeVideo]);
    getVideoDetail(activeVideo.id, activeVideo.categorySlug, activeVideo.provider, controller.signal)
      .then((res) => {
        if (res.episodes && res.episodes.length > 0) {
          setActiveEpisodes([
            res.video || activeVideo,
            ...res.episodes.filter((e) => e.id !== activeVideo.id),
          ]);
        }
      })
      .catch(() => {
        // Keep activeVideo as sole entry
      });
    return () => controller.abort();
  }, [activeVideo?.id, activeVideo?.categorySlug, activeVideo?.provider]);

  // Sync activeIndex via scrollsnapchange + IntersectionObserver fallback (Modern Web Guidance)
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
        if (best && best.ratio >= 0.55) {
          setActiveIndex(best.idx);
        }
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
    (idx: number) => {
      const track = trackRef.current;
      if (!track || feedItems.length === 0) return;
      const target = Math.max(0, Math.min(feedItems.length - 1, idx));
      setActiveIndex(target);
      const slideEl = track.querySelector<HTMLElement>(`[data-slide-index="${target}"]`);
      if (slideEl) {
        slideEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    },
    [feedItems.length]
  );

  // Keyboard up/down navigation on desktop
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
        await navigator.share({
          title: video.title,
          text: `Watch "${video.title}" on AIKADA`,
          url,
        });
      } else {
        await navigator.clipboard.writeText(url);
        pushToast('Drama link copied!', 'success');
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
    <div className="relative flex w-full h-[calc(100dvh-64px-env(safe-area-inset-bottom,0px))] lg:h-dvh bg-[#000000] overflow-hidden select-none">
      {/* Center Vertical Feed Stage */}
      <div className="relative flex-1 min-w-0 h-full flex items-center justify-center bg-black">
        {/* PineDrama Floating Top Overlay Bar */}
        <header className="pointer-events-none absolute top-0 inset-x-0 z-30 flex items-center justify-between gap-2 px-3 sm:px-5 pt-3 pb-6 pt-safe bg-gradient-to-b from-black/80 via-black/35 to-transparent">
          <button
            type="button"
            onClick={() => setCleanMode((v) => !v)}
            aria-pressed={cleanMode}
            aria-label={cleanMode ? 'Show feed controls' : 'Enable clean viewing mode'}
            className="pointer-events-auto w-9 h-9 rounded-full bg-black/45 hover:bg-black/75 border border-white/15 text-white flex items-center justify-center backdrop-blur-md transition cursor-pointer"
          >
            {cleanMode ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
          </button>

          {/* Following | For You Segmented Tabs */}
          <div
            role="tablist"
            aria-label="Home drama feed"
            className="pointer-events-auto flex items-center gap-5"
          >
            <button
              type="button"
              role="tab"
              aria-selected={feedTab === 'following'}
              onClick={() => setFeedTab('following')}
              className={`pb-1.5 text-sm sm:text-[15px] font-extrabold tracking-tight transition cursor-pointer ${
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
              className={`pb-1.5 text-sm sm:text-[15px] font-extrabold tracking-tight transition cursor-pointer ${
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
            aria-label="Search and discover dramas"
            className="pointer-events-auto w-9 h-9 rounded-full bg-black/45 hover:bg-black/75 border border-white/15 text-white flex items-center justify-center backdrop-blur-md transition cursor-pointer"
          >
            <Search className="w-4 h-4" />
          </button>
        </header>

        {/* Loading State */}
        {loading && videos.length === 0 ? (
          <div className="w-full max-w-[440px] h-full sm:h-[94dvh] sm:rounded-3xl skeleton-pulse flex flex-col items-center justify-center gap-3">
            <Sparkles className="w-8 h-8 text-[#FE2C55]" />
            <p className="text-xs font-semibold text-zinc-200">Loading verified AI short dramas...</p>
          </div>
        ) : feedTab === 'following' && feedItems.length === 0 ? (
          <div className="px-6 text-center max-w-sm">
            <div className="w-16 h-16 mx-auto rounded-3xl bg-[#141419] border border-white/10 flex items-center justify-center text-[#FE2C55] mb-4">
              <UserPlus className="w-8 h-8" />
            </div>
            <h1 className="font-display font-extrabold text-xl text-white">
              Your Following feed is empty
            </h1>
            <p className="mt-2 text-sm text-zinc-400 leading-relaxed">
              Tap the <strong className="text-white">+</strong> button on any creator avatar in For You to follow their AI drama series here.
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-2.5">
              <button
                type="button"
                onClick={() => setFeedTab('foryou')}
                className="px-6 py-2.5 rounded-full brand-gradient text-white text-sm font-bold brand-glow cursor-pointer"
              >
                Explore For You
              </button>
              <button
                type="button"
                onClick={onOpenDiscover}
                className="px-5 py-2.5 rounded-full bg-[#1D1D24] border border-white/10 text-white text-sm font-semibold cursor-pointer"
              >
                Browse Genres
              </button>
            </div>
          </div>
        ) : feedItems.length === 0 ? (
          <div className="px-6 text-center max-w-sm">
            <h1 className="font-display font-extrabold text-xl text-white">
              No short dramas right now
            </h1>
            <p className="mt-2 text-sm text-zinc-400">
              Try browsing all AI drama categories in Discover.
            </p>
            <button
              type="button"
              onClick={onOpenDiscover}
              className="mt-5 px-6 py-2.5 rounded-full brand-gradient text-white text-sm font-bold cursor-pointer"
            >
              Open Discover
            </button>
          </div>
        ) : (
          /* Vertical Snap Feed */
          <div
            ref={trackRef}
            className="pine-feed-track w-full h-full overflow-y-auto no-scrollbar snap-y snap-mandatory"
          >
            {feedItems.map((video, idx) => {
              const isActive = idx === clampedIndex;
              const isNear = Math.abs(idx - clampedIndex) <= 1;
              const saved = isFavorite(video.id);
              const liked = isLiked(video.id);
              const followed = isFollowingCreator(video.channelTitle);
              const progress = getProgress(video.id);
              const startAt =
                progress && progress.progressSeconds > 5 && progress.progressSeconds < (video.durationSeconds || 9999) - 10
                  ? progress.progressSeconds
                  : 0;
              const epBadge = video.episodeNumber
                ? `EP ${video.episodeNumber}`
                : video.episodeCount && video.episodeCount > 1
                  ? `${video.episodeCount} EPS`
                  : video.duration || 'SHORT';
              const initial = (video.channelTitle || 'A').charAt(0).toUpperCase();

              return (
                <section
                  key={video.id}
                  data-slide-index={idx}
                  aria-label={`Drama ${idx + 1} of ${feedItems.length}: ${video.title}`}
                  className="pine-feed-slide relative w-full h-full flex items-center justify-center bg-black overflow-hidden"
                >
                  {/* Ambient blurred poster backdrop on wide screens */}
                  <img
                    src={video.thumbnailHigh || video.thumbnail}
                    alt=""
                    aria-hidden="true"
                    className="hidden sm:block absolute inset-0 w-full h-full object-cover opacity-20 blur-3xl scale-110 pointer-events-none"
                  />

                  {/* 9:16 Video Frame */}
                  <div
                    onClick={() => handleDoubleTapLike(video)}
                    className="relative w-full h-full sm:w-auto sm:h-[calc(100%-24px)] sm:aspect-[9/16] sm:rounded-3xl overflow-hidden bg-black sm:border sm:border-white/10 shadow-2xl"
                  >
                    {isActive ? (
                      <VideoPlayer
                        video={video}
                        startSeconds={startAt}
                        autoplay
                        muted={muted}
                        vertical
                        showCustomControls={false}
                        onProgress={(sec, dur) => recordProgress(video, sec, dur)}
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
                          alt={video.title}
                          className="w-full h-full object-cover opacity-80"
                        />
                        <div className="absolute inset-0 flex items-center justify-center">
                          <span className="w-14 h-14 rounded-full bg-black/55 border border-white/20 flex items-center justify-center text-white">
                            <Play className="w-6 h-6 fill-current ml-0.5" />
                          </span>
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
                      <div className="w-full h-full bg-[#0B0B0E]" />
                    )}

                    {/* Double-tap heart burst */}
                    {heartBurstId === video.id && (
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 flex items-center justify-center z-30"
                      >
                        <Heart className="w-24 h-24 text-[#FE2C55] fill-current heart-burst drop-shadow-2xl" />
                      </div>
                    )}

                    {/* Bottom gradient scrim for legible overlay typography */}
                    {!cleanMode && (
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-x-0 bottom-0 h-[50%] bg-gradient-to-t from-black/95 via-black/45 to-transparent z-10"
                      />
                    )}

                    {/* Right-side PineDrama/TikTok Interaction Rail */}
                    {!cleanMode && (
                      <div className="absolute right-2.5 sm:right-3 bottom-20 z-20 flex flex-col items-center gap-4">
                        {/* Creator Avatar + Follow '+' */}
                        <div className="relative mb-1">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onOpenDetails(video);
                            }}
                            aria-label={`View creator ${video.channelTitle}`}
                            className="w-11 h-11 rounded-full bg-gradient-to-br from-[#FE2C55] to-[#FF6B5B] p-[2px] shadow-xl cursor-pointer block"
                          >
                            <span className="w-full h-full rounded-full bg-[#141419] flex items-center justify-center text-sm font-extrabold text-white">
                              {initial}
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              void toggleFollowCreator(video.channelTitle, video);
                            }}
                            aria-pressed={followed}
                            aria-label={
                              followed
                                ? `Unfollow ${video.channelTitle}`
                                : `Follow ${video.channelTitle}`
                            }
                            className={`absolute -bottom-2 left-1/2 -translate-x-1/2 w-5 h-5 rounded-full flex items-center justify-center text-white shadow-md transition cursor-pointer ${
                              followed ? 'bg-emerald-500' : 'bg-[#FE2C55] hover:scale-110'
                            }`}
                          >
                            {followed ? (
                              <Check className="w-3 h-3 stroke-[3]" />
                            ) : (
                              <Plus className="w-3 h-3 stroke-[3]" />
                            )}
                          </button>
                        </div>

                        {/* Like */}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            void toggleLike(video);
                          }}
                          aria-pressed={liked}
                          aria-label={liked ? 'Unlike drama' : 'Like drama'}
                          className="flex flex-col items-center gap-0.5 text-white cursor-pointer group"
                        >
                          <span
                            className={`w-11 h-11 rounded-full flex items-center justify-center backdrop-blur-md transition ${
                              liked
                                ? 'bg-[#FE2C55]/25 text-[#FE2C55]'
                                : 'bg-black/45 hover:bg-black/70 text-white'
                            }`}
                          >
                            <Heart className={`w-6 h-6 ${liked ? 'fill-current' : ''}`} />
                          </span>
                          <span className="text-[10px] font-bold drop-shadow tabular-nums">
                            {video.likeCount !== null
                              ? formatCompactNumber(video.likeCount + (liked ? 1 : 0))
                              : liked
                                ? 'Liked'
                                : 'Like'}
                          </span>
                        </button>

                        {/* Comment */}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onOpenComments(video);
                          }}
                          aria-label="Open comments"
                          className="flex flex-col items-center gap-0.5 text-white cursor-pointer"
                        >
                          <span className="w-11 h-11 rounded-full bg-black/45 hover:bg-black/70 backdrop-blur-md flex items-center justify-center transition">
                            <MessageCircle className="w-6 h-6" />
                          </span>
                          <span className="text-[10px] font-bold drop-shadow">Chat</span>
                        </button>

                        {/* Favorite / Save */}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            void toggleFavorite(video);
                          }}
                          aria-pressed={saved}
                          aria-label={saved ? 'Remove from saved dramas' : 'Save drama'}
                          className="flex flex-col items-center gap-0.5 text-white cursor-pointer"
                        >
                          <span
                            className={`w-11 h-11 rounded-full flex items-center justify-center backdrop-blur-md transition ${
                              saved
                                ? 'bg-[#FFB800]/25 text-[#FFB800]'
                                : 'bg-black/45 hover:bg-black/70 text-white'
                            }`}
                          >
                            <Bookmark className={`w-6 h-6 ${saved ? 'fill-current' : ''}`} />
                          </span>
                          <span className="text-[10px] font-bold drop-shadow">
                            {saved ? 'Saved' : 'Save'}
                          </span>
                        </button>

                        {/* Share */}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            void handleShare(video);
                          }}
                          aria-label="Share drama"
                          className="flex flex-col items-center gap-0.5 text-white cursor-pointer"
                        >
                          <span className="w-11 h-11 rounded-full bg-black/45 hover:bg-black/70 backdrop-blur-md flex items-center justify-center transition">
                            <Share2 className="w-5 h-5" />
                          </span>
                          <span className="text-[10px] font-bold drop-shadow">Share</span>
                        </button>

                        {/* Mute */}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setMuted((prev) => !prev);
                          }}
                          aria-pressed={muted}
                          aria-label={muted ? 'Unmute video' : 'Mute video'}
                          className="w-10 h-10 rounded-full bg-black/45 hover:bg-black/70 backdrop-blur-md flex items-center justify-center text-white transition cursor-pointer"
                        >
                          {muted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
                        </button>
                      </div>
                    )}

                    {/* Bottom-left Drama Metadata & PineDrama Action Bar */}
                    {!cleanMode && (
                      <div className="absolute left-3.5 right-16 bottom-4 z-20 space-y-2.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="px-2 py-0.5 rounded-md brand-gradient text-[10px] font-extrabold text-white tracking-wide uppercase shadow">
                            {epBadge}
                          </span>
                          <span className="px-2 py-0.5 rounded-md bg-black/60 backdrop-blur-md border border-white/15 text-[10px] font-bold text-zinc-100">
                            {video.aiLabel || video.categoryName}
                          </span>
                          {video.aiVerified && (
                            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-[#FFB800]/20 border border-[#FFB800]/40 text-[9px] font-extrabold text-[#FFB800]">
                              <Sparkles className="w-2.5 h-2.5" /> AI
                            </span>
                          )}
                        </div>

                        <div>
                          <p className="text-xs font-extrabold text-white/95 drop-shadow flex items-center gap-1.5">
                            <span>@{video.channelTitle}</span>
                            {followed && (
                              <span className="text-[10px] px-1.5 py-0.5 rounded bg-white/15 font-semibold text-white">
                                Following
                              </span>
                            )}
                          </p>
                          <h2 className="font-display font-bold text-[15px] sm:text-base text-white leading-snug line-clamp-2 drop-shadow mt-0.5">
                            {video.title}
                          </h2>
                          {video.viewCount !== null && (
                            <p className="text-[11px] text-zinc-300 mt-0.5 drop-shadow">
                              {formatViewCount(video.viewCount)} · {video.providerName || video.source}
                            </p>
                          )}
                        </div>

                        {/* PineDrama Episode Bar + Full Player / Details Buttons */}
                        <div className="flex flex-wrap items-center gap-2 pt-0.5">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onOpenEpisodes(
                                video,
                                isActive && activeEpisodes.length > 0 ? activeEpisodes : [video]
                              );
                            }}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/16 hover:bg-white/25 backdrop-blur-md border border-white/15 text-[11px] font-bold text-white transition cursor-pointer"
                          >
                            <ListVideo className="w-3.5 h-3.5 text-[#FE2C55]" />
                            Episodes ({isActive && activeEpisodes.length > 0 ? activeEpisodes.length : 1})
                          </button>

                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onOpenPlayer(video, isActive && activeEpisodes.length > 0 ? activeEpisodes : feedItems);
                            }}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full brand-gradient text-[11px] font-bold text-white shadow hover:brightness-110 transition cursor-pointer"
                          >
                            <Maximize2 className="w-3.5 h-3.5" />
                            Full Player
                          </button>

                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onOpenDetails(video);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-black/55 hover:bg-black/80 border border-white/15 text-[11px] font-semibold text-zinc-100 transition cursor-pointer"
                          >
                            <Info className="w-3.5 h-3.5" />
                            Details
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </section>
              );
            })}
          </div>
        )}

        {/* Desktop Floating Up/Down Slide Buttons */}
        {feedItems.length > 1 && (
          <div className="hidden lg:flex flex-col gap-2 absolute right-5 top-1/2 -translate-y-1/2 z-30">
            <button
              type="button"
              disabled={clampedIndex === 0}
              onClick={() => scrollToSlide(clampedIndex - 1)}
              aria-label="Previous drama"
              className="w-11 h-11 rounded-full bg-[#141419]/90 hover:bg-[#FE2C55] border border-white/10 text-white flex items-center justify-center disabled:opacity-30 transition cursor-pointer shadow-xl"
            >
              <ChevronUp className="w-5 h-5" />
            </button>
            <button
              type="button"
              disabled={clampedIndex >= feedItems.length - 1}
              onClick={() => scrollToSlide(clampedIndex + 1)}
              aria-label="Next drama"
              className="w-11 h-11 rounded-full bg-[#141419]/90 hover:bg-[#FE2C55] border border-white/10 text-white flex items-center justify-center disabled:opacity-30 transition cursor-pointer shadow-xl"
            >
              <ChevronDown className="w-5 h-5" />
            </button>
          </div>
        )}
      </div>

      {/* Desktop XL Companion Panel */}
      {activeVideo && (
        <aside className="hidden xl:flex flex-col w-[360px] h-full bg-[#0B0B0E] border-l border-white/[0.08] shrink-0 overflow-hidden">
          <div
            role="tablist"
            aria-label="Drama companion panel"
            className="flex items-center border-b border-white/[0.08] px-4"
          >
            {(
              [
                { id: 'info', label: 'Story' },
                { id: 'episodes', label: `Episodes (${activeEpisodes.length || 1})` },
                { id: 'upnext', label: 'Up Next' },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={companionTab === t.id}
                onClick={() => setCompanionTab(t.id)}
                className={`flex-1 py-3.5 text-xs font-extrabold transition cursor-pointer ${
                  companionTab === t.id
                    ? 'pine-tab-active text-white'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {companionTab === 'info' ? (
              <>
                <div className="flex gap-3">
                  <img
                    src={activeVideo.thumbnailHigh || activeVideo.thumbnail}
                    alt={activeVideo.title}
                    className="w-20 aspect-[2/3] rounded-xl object-cover border border-white/10 shrink-0"
                  />
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <span className="inline-block px-2 py-0.5 rounded-md bg-[#FE2C55]/20 text-[#FF8DA1] text-[10px] font-bold">
                      {activeVideo.aiLabel || activeVideo.categoryName}
                    </span>
                    <h3 className="font-display font-bold text-sm text-white leading-snug line-clamp-3">
                      {activeVideo.title}
                    </h3>
                    <p className="text-xs text-zinc-400 truncate">@{activeVideo.channelTitle}</p>
                  </div>
                </div>

                {activeVideo.description && (
                  <p className="text-xs text-zinc-300 leading-relaxed line-clamp-6 whitespace-pre-line">
                    {activeVideo.description}
                  </p>
                )}

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => onOpenPlayer(activeVideo, activeEpisodes.length ? activeEpisodes : feedItems)}
                    className="py-2.5 rounded-full brand-gradient text-xs font-bold text-white cursor-pointer"
                  >
                    Open Player
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenDetails(activeVideo)}
                    className="py-2.5 rounded-full bg-[#1D1D24] border border-white/10 text-xs font-bold text-white hover:bg-[#262630] cursor-pointer"
                  >
                    Full Details
                  </button>
                </div>

                <div className="pt-3 border-t border-white/[0.06] space-y-2">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-500">
                    Quick Stats & Attribution
                  </p>
                  <p className="text-xs text-zinc-400">
                    Source: <strong className="text-zinc-200">{activeVideo.providerName || activeVideo.source}</strong>
                  </p>
                  {activeVideo.viewCount !== null && (
                    <p className="text-xs text-zinc-400">
                      Views: <strong className="text-zinc-200">{formatViewCount(activeVideo.viewCount)}</strong>
                    </p>
                  )}
                  <button
                    type="button"
                    onClick={() => onOpenComments(activeVideo)}
                    className="w-full py-2 rounded-xl bg-[#141419] border border-white/[0.08] text-xs font-semibold text-zinc-200 hover:border-[#FE2C55]/45 flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <MessageCircle className="w-4 h-4 text-[#FE2C55]" />
                    Join Episode Comments
                  </button>
                </div>
              </>
            ) : companionTab === 'episodes' ? (
              <div className="space-y-4">
                <div className="grid grid-cols-4 gap-2">
                  {(activeEpisodes.length > 0 ? activeEpisodes : [activeVideo]).map((ep, i) => {
                    const isCurrent = ep.id === activeVideo.id;
                    return (
                      <button
                        key={ep.id}
                        type="button"
                        onClick={() => onOpenPlayer(ep, activeEpisodes.length ? activeEpisodes : [ep])}
                        className={`h-11 rounded-xl font-display font-extrabold text-sm transition cursor-pointer border ${
                          isCurrent
                            ? 'brand-gradient border-[#FE2C55] text-white'
                            : 'bg-[#1D1D24] border-white/[0.07] text-zinc-200 hover:bg-[#262630]'
                        }`}
                      >
                        {ep.episodeNumber || i + 1}
                      </button>
                    );
                  })}
                </div>
                <div className="space-y-2">
                  {(activeEpisodes.length > 0 ? activeEpisodes : [activeVideo]).map((ep, i) => (
                    <button
                      key={`comp-${ep.id}`}
                      type="button"
                      onClick={() => onOpenPlayer(ep, activeEpisodes.length ? activeEpisodes : [ep])}
                      className="w-full flex items-center gap-2.5 p-2 rounded-xl bg-[#141419] border border-white/[0.06] hover:border-[#FE2C55]/40 text-left cursor-pointer"
                    >
                      <img
                        src={ep.thumbnail}
                        alt=""
                        className="w-16 aspect-video rounded-lg object-cover shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-[10px] font-bold text-[#FE2C55]">
                          Ep {ep.episodeNumber || i + 1}
                        </p>
                        <p className="text-xs font-semibold text-white line-clamp-2">{ep.title}</p>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="space-y-2">
                {feedItems.map((item, idx) => (
                  <button
                    key={`next-${item.id}`}
                    type="button"
                    onClick={() => scrollToSlide(idx)}
                    className={`w-full flex items-center gap-2.5 p-2 rounded-xl border text-left transition cursor-pointer ${
                      idx === clampedIndex
                        ? 'bg-[#FE2C55]/15 border-[#FE2C55]/50'
                        : 'bg-[#141419] border-white/[0.06] hover:bg-[#1D1D24]'
                    }`}
                  >
                    <img
                      src={item.thumbnail}
                      alt=""
                      loading="lazy"
                      className="w-14 aspect-[2/3] rounded-lg object-cover shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-[10px] font-bold text-[#FF8DA1]">
                        {item.aiLabel || item.categoryName}
                      </p>
                      <p className="text-xs font-bold text-white line-clamp-2">{item.title}</p>
                      <p className="text-[10px] text-zinc-400 truncate mt-0.5">{item.channelTitle}</p>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </aside>
      )}
    </div>
  );
}
