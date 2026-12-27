import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Bookmark,
  Captions,
  Check,
  ExternalLink,
  Eye,
  EyeOff,
  Heart,
  Info,
  ListVideo,
  Maximize2,
  MessageCircle,
  Pause,
  Play,
  Plus,
  RectangleHorizontal,
  RectangleVertical,
  Share2,
  SkipBack,
  SkipForward,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { YTPlayerInstance } from '../hooks/useYouTubeIframeApi';
import { getVideoDetail } from '../lib/api';
import { formatDurationSeconds, formatViewCount } from '../lib/format';
import type { VideoItem } from '../types';
import { VideoPlayer } from './VideoPlayer';
import type { PlaybackStateSnapshot } from './YouTubePlayer';

interface VideoPlayerPageProps {
  video: VideoItem;
  queue: VideoItem[];
  onSelectVideo: (video: VideoItem, nextQueue?: VideoItem[]) => void;
  onBack: () => void;
  onOpenDetails: (video: VideoItem) => void;
  onOpenComments: (video: VideoItem) => void;
  onOpenEpisodes: (video: VideoItem, episodes: VideoItem[]) => void;
}

export function VideoPlayerPage({
  video,
  queue,
  onSelectVideo,
  onBack,
  onOpenDetails,
  onOpenComments,
  onOpenEpisodes,
}: VideoPlayerPageProps) {
  const {
    isFavorite,
    toggleFavorite,
    isLiked,
    toggleLike,
    isFollowingCreator,
    toggleFollowCreator,
    getProgress,
    recordProgress,
    preferences,
    updatePreferences,
    pushToast,
  } = useApp();

  const defaultVertical =
    video.orientation === 'vertical' || video.isShort || video.durationSeconds <= 180;
  const [layoutMode, setLayoutMode] = useState<'vertical' | 'cinema'>(
    defaultVertical ? 'vertical' : 'cinema'
  );
  const [cleanMode, setCleanMode] = useState(false);
  const [muted, setMuted] = useState(false);
  const [episodes, setEpisodes] = useState<VideoItem[]>([]);
  const [related, setRelated] = useState<VideoItem[]>([]);
  const [sideTab, setSideTab] = useState<'episodes' | 'recommended'>('episodes');
  const [pb, setPb] = useState<PlaybackStateSnapshot>({
    ready: false,
    playing: false,
    currentTime: 0,
    duration: video.durationSeconds || 0,
    captionsOn: false,
    muted: false,
  });

  const stageRef = useRef<HTMLDivElement>(null);
  const ytRef = useRef<YTPlayerInstance | null>(null);
  const htmlRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    const isVert =
      video.orientation === 'vertical' || video.isShort || video.durationSeconds <= 180;
    setLayoutMode(isVert ? 'vertical' : 'cinema');
    setCleanMode(false);
  }, [video.id, video.orientation, video.isShort, video.durationSeconds]);

  useEffect(() => {
    const controller = new AbortController();
    getVideoDetail(video.id, video.categorySlug, video.provider, controller.signal)
      .then((res) => {
        if (res.episodes?.length) {
          setEpisodes([res.video || video, ...res.episodes.filter((e) => e.id !== video.id)]);
        } else {
          setEpisodes(queue.length > 0 ? queue : [video]);
        }
        if (res.related?.length) {
          setRelated(res.related.filter((r) => r.id !== video.id));
        }
      })
      .catch(() => {
        setEpisodes(queue.length > 0 ? queue : [video]);
      });
    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [video.id, video.categorySlug, video.provider]);

  const activeList = episodes.length > 0 ? episodes : queue.length > 0 ? queue : [video];
  const currentIdx = Math.max(0, activeList.findIndex((e) => e.id === video.id));
  const prevEp = currentIdx > 0 ? activeList[currentIdx - 1] : null;
  const nextEp = currentIdx < activeList.length - 1 ? activeList[currentIdx + 1] : null;

  const progress = getProgress(video.id);
  const startAt =
    progress &&
    progress.progressSeconds > 5 &&
    (progress.durationSeconds === 0 || progress.progressSeconds < progress.durationSeconds - 15)
      ? progress.progressSeconds
      : 0;

  const saved = isFavorite(video.id);
  const liked = isLiked(video.id);
  const followed = isFollowingCreator(video.channelTitle);
  const providerName = video.providerName || video.source || 'YouTube';
  const sourceUrl = video.canonicalUrl || video.youtubeUrl;

  const togglePlay = () => {
    if (ytRef.current) {
      try {
        if (pb.playing) ytRef.current.pauseVideo();
        else ytRef.current.playVideo();
      } catch {
        // ignore
      }
    } else if (htmlRef.current) {
      if (htmlRef.current.paused) void htmlRef.current.play();
      else htmlRef.current.pause();
    }
  };

  const handleSeek = (val: number) => {
    setPb((s) => ({ ...s, currentTime: val }));
    if (ytRef.current) {
      try {
        ytRef.current.seekTo(val, true);
      } catch {
        // ignore
      }
    } else if (htmlRef.current) {
      htmlRef.current.currentTime = val;
    }
  };

  const toggleCaptions = () => {
    const p = ytRef.current;
    if (!p) {
      pushToast('Subtitles are controlled by the source video when supported.');
      return;
    }
    const next = !pb.captionsOn;
    try {
      if (next) {
        p.loadModule?.('captions');
        p.setOption?.('captions', 'track', { languageCode: 'en' });
      } else {
        p.unloadModule?.('captions');
      }
      setPb((s) => ({ ...s, captionsOn: next }));
    } catch {
      pushToast('Subtitles not available for this video.');
    }
  };

  const toggleFullscreen = () => {
    const el = stageRef.current;
    if (!el) return;
    if (document.fullscreenElement) {
      void document.exitFullscreen().catch(() => {});
    } else {
      void el.requestFullscreen?.().catch(() => {});
    }
  };

  const handleShare = async () => {
    try {
      if (navigator.share) {
        await navigator.share({ title: video.title, text: `Watch "${video.title}" on AIKADA`, url: sourceUrl });
      } else {
        await navigator.clipboard.writeText(sourceUrl);
        pushToast('Video link copied!', 'success');
      }
    } catch {
      // cancelled
    }
  };

  const pct = pb.duration > 0 ? Math.min(100, (pb.currentTime / pb.duration) * 100) : 0;

  if (layoutMode === 'vertical') {
    return (
      <div
        ref={stageRef}
        className="fixed inset-0 z-40 bg-black flex items-center justify-center overflow-hidden"
      >
        <img
          src={video.thumbnailHigh || video.thumbnail}
          alt=""
          aria-hidden="true"
          className="hidden sm:block absolute inset-0 w-full h-full object-cover opacity-20 blur-3xl scale-110 pointer-events-none"
        />

        {/* Top Floating Controls */}
        <header className="absolute top-0 inset-x-0 z-30 flex items-center justify-between gap-2 px-3 sm:px-5 pt-3 pb-6 pt-safe bg-gradient-to-b from-black/85 via-black/40 to-transparent">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={onBack}
              aria-label="Go back"
              className="w-10 h-10 rounded-full bg-black/55 hover:bg-white/20 border border-white/15 text-white flex items-center justify-center backdrop-blur-md cursor-pointer shrink-0"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <p className="font-display font-bold text-sm text-white truncate max-w-[180px] sm:max-w-md">
                {video.title}
              </p>
              <p className="text-[11px] text-zinc-300 truncate">
                Ep {video.episodeNumber || currentIdx + 1} of {activeList.length} · {providerName}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setLayoutMode('cinema')}
              aria-label="Switch to horizontal 16:9 cinema layout"
              title="16:9 Cinema Mode"
              className="w-9 h-9 rounded-full bg-black/55 hover:bg-white/20 border border-white/15 text-white flex items-center justify-center backdrop-blur-md cursor-pointer"
            >
              <RectangleHorizontal className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={toggleCaptions}
              aria-pressed={pb.captionsOn}
              aria-label="Toggle subtitles"
              className={`px-2.5 h-9 rounded-full border text-[11px] font-bold flex items-center gap-1 cursor-pointer ${
                pb.captionsOn
                  ? 'bg-[#FE2C55] border-[#FE2C55] text-white'
                  : 'bg-black/55 border-white/15 text-white hover:bg-white/20'
              }`}
            >
              <Captions className="w-4 h-4" />
              CC
            </button>
            <button
              type="button"
              onClick={() => setCleanMode((v) => !v)}
              aria-pressed={cleanMode}
              aria-label={cleanMode ? 'Show controls' : 'Clean mode'}
              className="w-9 h-9 rounded-full bg-black/55 hover:bg-white/20 border border-white/15 text-white flex items-center justify-center cursor-pointer"
            >
              {cleanMode ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
            </button>
          </div>
        </header>

        {/* 9:16 Immersive Player Frame */}
        <div className="relative w-full h-full sm:w-auto sm:h-[96dvh] sm:aspect-[9/16] sm:rounded-3xl overflow-hidden bg-black sm:border sm:border-white/10 shadow-2xl">
          <VideoPlayer
            video={video}
            startSeconds={startAt}
            autoplay
            muted={muted}
            vertical
            showCustomControls={false}
            hideVerticalBar
            onProgress={(sec, dur) => recordProgress(video, sec, dur)}
            onPlaybackState={setPb}
            onEnded={() => {
              if (preferences.autoplay_next && nextEp) {
                onSelectVideo(nextEp, activeList);
              }
            }}
            onNext={nextEp ? () => onSelectVideo(nextEp, activeList) : undefined}
            playerRefOut={(p) => {
              ytRef.current = p;
            }}
            htmlVideoRefOut={(el) => {
              htmlRef.current = el;
            }}
          />

          {!cleanMode && (
            <>
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 bottom-0 h-[48%] bg-gradient-to-t from-black/95 via-black/45 to-transparent z-10"
              />

              {/* Right-Side Interaction Stack */}
              <div className="absolute right-2.5 sm:right-3 bottom-28 z-20 flex flex-col items-center gap-3.5">
                <div className="relative mb-1">
                  <button
                    type="button"
                    onClick={() => onOpenDetails(video)}
                    aria-label={`View creator ${video.channelTitle}`}
                    className="w-11 h-11 rounded-full bg-gradient-to-br from-[#FE2C55] to-[#FF6B5B] p-[2px] cursor-pointer block"
                  >
                    <span className="w-full h-full rounded-full bg-[#141419] flex items-center justify-center text-sm font-extrabold text-white">
                      {(video.channelTitle || 'A').charAt(0).toUpperCase()}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void toggleFollowCreator(video.channelTitle, video)}
                    aria-pressed={followed}
                    aria-label={followed ? `Unfollow ${video.channelTitle}` : `Follow ${video.channelTitle}`}
                    className={`absolute -bottom-2 left-1/2 -translate-x-1/2 w-5 h-5 rounded-full flex items-center justify-center text-white cursor-pointer ${
                      followed ? 'bg-emerald-500' : 'bg-[#FE2C55]'
                    }`}
                  >
                    {followed ? <Check className="w-3 h-3 stroke-[3]" /> : <Plus className="w-3 h-3 stroke-[3]" />}
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => void toggleLike(video)}
                  aria-pressed={liked}
                  aria-label={liked ? 'Unlike' : 'Like'}
                  className="flex flex-col items-center gap-0.5 text-white cursor-pointer"
                >
                  <span
                    className={`w-11 h-11 rounded-full flex items-center justify-center backdrop-blur-md ${
                      liked ? 'bg-[#FE2C55]/25 text-[#FE2C55]' : 'bg-black/45 text-white'
                    }`}
                  >
                    <Heart className={`w-6 h-6 ${liked ? 'fill-current' : ''}`} />
                  </span>
                  <span className="text-[10px] font-bold">{liked ? 'Liked' : 'Like'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => onOpenComments(video)}
                  aria-label="Open comments"
                  className="flex flex-col items-center gap-0.5 text-white cursor-pointer"
                >
                  <span className="w-11 h-11 rounded-full bg-black/45 backdrop-blur-md flex items-center justify-center">
                    <MessageCircle className="w-6 h-6" />
                  </span>
                  <span className="text-[10px] font-bold">Chat</span>
                </button>

                <button
                  type="button"
                  onClick={() => void toggleFavorite(video)}
                  aria-pressed={saved}
                  aria-label={saved ? 'Unsave' : 'Save'}
                  className="flex flex-col items-center gap-0.5 text-white cursor-pointer"
                >
                  <span
                    className={`w-11 h-11 rounded-full flex items-center justify-center backdrop-blur-md ${
                      saved ? 'bg-[#FFB800]/25 text-[#FFB800]' : 'bg-black/45 text-white'
                    }`}
                  >
                    <Bookmark className={`w-6 h-6 ${saved ? 'fill-current' : ''}`} />
                  </span>
                  <span className="text-[10px] font-bold">{saved ? 'Saved' : 'Save'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => void handleShare()}
                  aria-label="Share"
                  className="w-10 h-10 rounded-full bg-black/45 backdrop-blur-md flex items-center justify-center text-white cursor-pointer"
                >
                  <Share2 className="w-5 h-5" />
                </button>

                <button
                  type="button"
                  onClick={() => setMuted((m) => !m)}
                  aria-pressed={muted}
                  aria-label={muted ? 'Unmute' : 'Mute'}
                  className="w-10 h-10 rounded-full bg-black/45 backdrop-blur-md flex items-center justify-center text-white cursor-pointer"
                >
                  {muted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
                </button>
              </div>

              {/* Bottom Info + Seekable Scrubber + Controls */}
              <div className="absolute inset-x-0 bottom-0 z-20 px-3.5 pb-4 pb-safe space-y-2.5">
                <div className="pr-14 space-y-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="px-2 py-0.5 rounded bg-[#FE2C55] text-[10px] font-extrabold text-white">
                      {video.aiLabel || video.categoryName}
                    </span>
                    {video.aiVerified && (
                      <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-[#FFB800]/20 text-[9px] font-bold text-[#FFB800]">
                        <Sparkles className="w-2.5 h-2.5" /> Verified AI
                      </span>
                    )}
                  </div>
                  <h1 className="font-display font-bold text-sm text-white line-clamp-2">
                    {video.title}
                  </h1>
                  <p className="text-[11px] text-zinc-300">@{video.channelTitle}</p>
                </div>

                {/* Seekable Progress Scrubber */}
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-bold text-zinc-200 tabular-nums w-9">
                      {formatDurationSeconds(pb.currentTime)}
                    </span>
                    <input
                      type="range"
                      min={0}
                      max={Math.max(1, pb.duration)}
                      step={1}
                      value={Math.min(pb.currentTime, Math.max(1, pb.duration))}
                      onChange={(e) => handleSeek(Number(e.target.value))}
                      aria-label="Seek playback position"
                      className="flex-1 h-1 accent-[#FE2C55] cursor-pointer"
                    />
                    <span className="text-[10px] font-bold text-zinc-400 tabular-nums w-9 text-right">
                      {pb.duration > 0 ? formatDurationSeconds(pb.duration) : '--:--'}
                    </span>
                  </div>
                  <div
                    role="progressbar"
                    aria-label="Playback progress"
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={Math.round(pct)}
                    className="sr-only"
                  />
                </div>

                {/* Playback Transport + Episodes */}
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={!prevEp}
                      onClick={() => prevEp && onSelectVideo(prevEp, activeList)}
                      aria-label="Previous episode"
                      className="w-9 h-9 rounded-full bg-white/12 hover:bg-white/25 text-white flex items-center justify-center disabled:opacity-30 cursor-pointer"
                    >
                      <SkipBack className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={togglePlay}
                      aria-label={pb.playing ? 'Pause' : 'Play'}
                      className="w-10 h-10 rounded-full brand-gradient text-white flex items-center justify-center cursor-pointer"
                    >
                      {pb.playing ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 fill-current ml-0.5" />}
                    </button>
                    <button
                      type="button"
                      disabled={!nextEp}
                      onClick={() => nextEp && onSelectVideo(nextEp, activeList)}
                      aria-label="Next episode"
                      className="w-9 h-9 rounded-full bg-white/12 hover:bg-white/25 text-white flex items-center justify-center disabled:opacity-30 cursor-pointer"
                    >
                      <SkipForward className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onOpenEpisodes(video, activeList)}
                      className="inline-flex items-center gap-1.5 px-3 h-9 rounded-full bg-white/15 hover:bg-white/25 text-xs font-bold text-white cursor-pointer"
                    >
                      <ListVideo className="w-3.5 h-3.5 text-[#FE2C55]" />
                      Ep {currentIdx + 1}/{activeList.length}
                    </button>
                    <button
                      type="button"
                      onClick={toggleFullscreen}
                      aria-label="Toggle fullscreen"
                      className="w-9 h-9 rounded-full bg-white/12 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer"
                    >
                      <Maximize2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    );
  }

  /* HORIZONTAL 16:9 CINEMA MODE */
  return (
    <div ref={stageRef} className="min-h-dvh bg-[#0B0B0E] text-white">
      <header className="sticky top-0 z-30 h-14 px-4 lg:px-6 flex items-center justify-between gap-3 bg-[#0B0B0E]/92 backdrop-blur-xl border-b border-white/[0.08]">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#1D1D24] hover:bg-[#262630] border border-white/10 text-xs font-bold text-white cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-4 h-4" /> Back
          </button>
          <span className="text-xs sm:text-sm font-bold text-white truncate">{video.title}</span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setLayoutMode('vertical')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#1D1D24] hover:bg-[#262630] border border-white/10 text-xs font-semibold text-zinc-200 cursor-pointer"
          >
            <RectangleVertical className="w-3.5 h-3.5 text-[#FE2C55]" />
            <span className="hidden sm:inline">9:16 Feed</span>
          </button>
          <button
            type="button"
            onClick={() => void updatePreferences({ autoplay_next: !preferences.autoplay_next })}
            aria-pressed={preferences.autoplay_next}
            className={`hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold border cursor-pointer ${
              preferences.autoplay_next
                ? 'bg-[#FE2C55]/20 border-[#FE2C55]/50 text-[#FF8DA1]'
                : 'bg-[#1D1D24] border-white/10 text-zinc-400'
            }`}
          >
            Autoplay: {preferences.autoplay_next ? 'On' : 'Off'}
          </button>
        </div>
      </header>

      <div className="max-w-[1440px] mx-auto px-4 lg:px-6 py-5 grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-8 space-y-4">
          <div className="rounded-3xl overflow-hidden bg-black border border-white/10 shadow-2xl">
            <VideoPlayer
              video={video}
              startSeconds={startAt}
              autoplay
              muted={muted}
              vertical={false}
              showCustomControls
              onProgress={(sec, dur) => recordProgress(video, sec, dur)}
              onPlaybackState={setPb}
              onEnded={() => {
                if (preferences.autoplay_next && nextEp) onSelectVideo(nextEp, activeList);
              }}
              onNext={nextEp ? () => onSelectVideo(nextEp, activeList) : undefined}
              playerRefOut={(p) => {
                ytRef.current = p;
              }}
              htmlVideoRefOut={(el) => {
                htmlRef.current = el;
              }}
            />
          </div>

          <div className="rounded-3xl bg-[#141419] border border-white/[0.08] p-5 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-1.5 min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-2.5 py-0.5 rounded-full brand-gradient text-[10px] font-extrabold uppercase text-white">
                    {video.aiLabel || video.categoryName}
                  </span>
                  <span className="text-xs text-zinc-400">
                    Ep {currentIdx + 1} of {activeList.length}
                    {video.viewCount !== null ? ` · ${formatViewCount(video.viewCount)}` : ''}
                  </span>
                </div>
                <h1 className="font-display font-extrabold text-xl sm:text-2xl text-white">
                  {video.title}
                </h1>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={!prevEp}
                  onClick={() => prevEp && onSelectVideo(prevEp, activeList)}
                  className="inline-flex items-center gap-1 px-3 py-2 rounded-full bg-[#1D1D24] border border-white/10 text-xs font-bold disabled:opacity-35 cursor-pointer"
                >
                  <SkipBack className="w-3.5 h-3.5" /> Prev
                </button>
                <button
                  type="button"
                  disabled={!nextEp}
                  onClick={() => nextEp && onSelectVideo(nextEp, activeList)}
                  className="inline-flex items-center gap-1 px-3.5 py-2 rounded-full brand-gradient text-xs font-bold text-white disabled:opacity-35 cursor-pointer"
                >
                  Next <SkipForward className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-white/[0.06]">
              <button
                type="button"
                onClick={() => void toggleFollowCreator(video.channelTitle, video)}
                aria-pressed={followed}
                className={`px-4 py-2 rounded-full text-xs font-bold cursor-pointer ${
                  followed ? 'bg-white/12 text-white' : 'bg-[#FE2C55] text-white'
                }`}
              >
                {followed ? `Following @${video.channelTitle}` : `+ Follow @${video.channelTitle}`}
              </button>
              <button
                type="button"
                onClick={() => void toggleLike(video)}
                aria-pressed={liked}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-bold border cursor-pointer ${
                  liked
                    ? 'bg-[#FE2C55]/20 border-[#FE2C55]/50 text-[#FF8DA1]'
                    : 'bg-[#1D1D24] border-white/10 text-white'
                }`}
              >
                <Heart className={`w-3.5 h-3.5 ${liked ? 'fill-current' : ''}`} />
                {liked ? 'Liked' : 'Like'}
              </button>
              <button
                type="button"
                onClick={() => void toggleFavorite(video)}
                aria-pressed={saved}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-bold border cursor-pointer ${
                  saved
                    ? 'bg-[#FFB800]/20 border-[#FFB800]/50 text-[#FFB800]'
                    : 'bg-[#1D1D24] border-white/10 text-white'
                }`}
              >
                <Bookmark className={`w-3.5 h-3.5 ${saved ? 'fill-current' : ''}`} />
                {saved ? 'Saved' : 'Save'}
              </button>
              <button
                type="button"
                onClick={() => onOpenComments(video)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#1D1D24] border border-white/10 text-xs font-bold text-white cursor-pointer"
              >
                <MessageCircle className="w-3.5 h-3.5 text-[#FE2C55]" /> Comments
              </button>
              <button
                type="button"
                onClick={() => onOpenDetails(video)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#1D1D24] border border-white/10 text-xs font-bold text-white cursor-pointer"
              >
                <Info className="w-3.5 h-3.5" /> Details
              </button>
              <button
                type="button"
                onClick={() => void handleShare()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#1D1D24] border border-white/10 text-xs font-bold text-white cursor-pointer"
              >
                <Share2 className="w-3.5 h-3.5" /> Share
              </button>
              <a
                href={sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-black/50 border border-white/10 text-xs font-semibold text-zinc-300 hover:text-white"
              >
                <ExternalLink className="w-3.5 h-3.5" /> {providerName}
              </a>
            </div>
          </div>
        </div>

        {/* Right Companion Sidebar */}
        <aside className="xl:col-span-4 rounded-3xl bg-[#141419] border border-white/[0.08] overflow-hidden flex flex-col max-h-[76dvh]">
          <div role="tablist" aria-label="Player queue" className="flex border-b border-white/[0.08] px-3">
            <button
              type="button"
              role="tab"
              aria-selected={sideTab === 'episodes'}
              onClick={() => setSideTab('episodes')}
              className={`flex-1 py-3.5 text-xs font-extrabold cursor-pointer ${
                sideTab === 'episodes' ? 'pine-tab-active text-white' : 'text-zinc-400'
              }`}
            >
              Episodes ({activeList.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={sideTab === 'recommended'}
              onClick={() => setSideTab('recommended')}
              className={`flex-1 py-3.5 text-xs font-extrabold cursor-pointer ${
                sideTab === 'recommended' ? 'pine-tab-active text-white' : 'text-zinc-400'
              }`}
            >
              Recommended ({related.length})
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-3.5 space-y-2.5">
            {sideTab === 'episodes' ? (
              <>
                <div className="grid grid-cols-5 gap-1.5 pb-2">
                  {activeList.map((ep, idx) => (
                    <button
                      key={`qtile-${ep.id}`}
                      type="button"
                      onClick={() => onSelectVideo(ep, activeList)}
                      className={`h-10 rounded-xl text-xs font-extrabold border cursor-pointer ${
                        ep.id === video.id
                          ? 'brand-gradient border-[#FE2C55] text-white'
                          : 'bg-[#1D1D24] border-white/[0.07] text-zinc-200 hover:bg-[#262630]'
                      }`}
                    >
                      {ep.episodeNumber || idx + 1}
                    </button>
                  ))}
                </div>
                {activeList.map((ep, idx) => (
                  <button
                    key={`qrow-${ep.id}`}
                    type="button"
                    onClick={() => onSelectVideo(ep, activeList)}
                    className={`w-full flex items-center gap-2.5 p-2 rounded-2xl border text-left cursor-pointer ${
                      ep.id === video.id
                        ? 'bg-[#FE2C55]/15 border-[#FE2C55]/50'
                        : 'bg-[#1D1D24]/60 border-white/[0.05] hover:bg-[#262630]'
                    }`}
                  >
                    <img
                      src={ep.thumbnail}
                      alt=""
                      className="w-20 aspect-video rounded-lg object-cover shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-[10px] font-bold text-[#FE2C55]">
                        Episode {ep.episodeNumber || idx + 1}
                      </p>
                      <p className="text-xs font-semibold text-white line-clamp-2">{ep.title}</p>
                    </div>
                  </button>
                ))}
              </>
            ) : related.length === 0 ? (
              <p className="text-xs text-zinc-400 text-center py-8">No related dramas yet.</p>
            ) : (
              related.map((item) => (
                <button
                  key={`rel-${item.id}`}
                  type="button"
                  onClick={() => onSelectVideo(item, related)}
                  className="w-full flex items-center gap-2.5 p-2 rounded-2xl bg-[#1D1D24]/60 border border-white/[0.05] hover:bg-[#262630] text-left cursor-pointer"
                >
                  <img
                    src={item.thumbnail}
                    alt=""
                    className="w-16 aspect-[2/3] rounded-lg object-cover shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-[10px] font-bold text-[#FF8DA1]">
                      {item.aiLabel || item.categoryName}
                    </p>
                    <p className="text-xs font-bold text-white line-clamp-2">{item.title}</p>
                    <p className="text-[10px] text-zinc-400 truncate mt-0.5">{item.channelTitle}</p>
                  </div>
                </button>
              ))
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
