import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Bookmark,
  Captions,
  Eye,
  EyeOff,
  Heart,
  ListVideo,
  MessageCircle,
  Pause,
  Play,
  RectangleHorizontal,
  RectangleVertical,
  Share2,
  SkipForward,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { YTPlayerInstance } from '../hooks/useYouTubeIframeApi';
import { getVideoDetail } from '../lib/api';
import { formatCleanTitle, formatDurationSeconds } from '../lib/format';
import type { VideoItem } from '../types';
import type { UnifiedPlayerControl } from './DailymotionPlayer';
import { VideoPlayer } from './VideoPlayer';
import { VideoRow } from './VideoRow';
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

function sortEpisodesStable(list: VideoItem[]): VideoItem[] {
  const seen = new Set<string>();
  const unique = list.filter((item) => {
    if (!item?.id || seen.has(item.id)) return false;
    seen.add(item.id);
    return true;
  });
  const hasEpisodeNumbers = unique.some((e) => e.episodeNumber !== null && e.episodeNumber !== undefined);
  if (!hasEpisodeNumbers) return unique;
  return unique.sort((a, b) => {
    const epA = a.episodeNumber ?? 9999;
    const epB = b.episodeNumber ?? 9999;
    if (epA !== epB) return epA - epB;
    const ta = a.publishedAt ? new Date(a.publishedAt).getTime() : 0;
    const tb = b.publishedAt ? new Date(b.publishedAt).getTime() : 0;
    return tb - ta;
  });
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
    getProgress,
    recordProgress,
    preferences,
    pushToast,
  } = useApp();

  const [liveVideo, setLiveVideo] = useState<VideoItem>(video);
  const [layoutMode, setLayoutMode] = useState<'vertical' | 'cinema'>(
    video.orientation === 'vertical' ? 'vertical' : 'cinema'
  );
  const [muted, setMuted] = useState(false);
  const [cleanMode, setCleanMode] = useState(false);
  const [chromeVisible, setChromeVisible] = useState(true);
  const [episodes, setEpisodes] = useState<VideoItem[]>(() =>
    sortEpisodesStable(queue.length > 0 ? queue : [video])
  );
  const [related, setRelated] = useState<VideoItem[]>([]);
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
  const playerCtrlRef = useRef<UnifiedPlayerControl | null>(null);
  const chromeTimerRef = useRef<number | null>(null);
  const userSetLayoutRef = useRef(false);
  const knownEpisodesRef = useRef<Set<string>>(
    new Set((queue.length > 0 ? queue : [video]).map((v) => v.id))
  );

  const setYtPlayerRef = useCallback((p: YTPlayerInstance | null) => {
    ytRef.current = p;
  }, []);

  const setHtmlVideoRef = useCallback((el: HTMLVideoElement | null) => {
    htmlRef.current = el;
  }, []);

  const setPlayerCtrl = useCallback((ctrl: UnifiedPlayerControl | null) => {
    playerCtrlRef.current = ctrl;
  }, []);

  useEffect(() => {
    setLiveVideo(video);
    const sameDrama = knownEpisodesRef.current.has(video.id);
    if (!sameDrama) {
      userSetLayoutRef.current = false;
      knownEpisodesRef.current = new Set((queue.length > 0 ? queue : [video]).map((v) => v.id));
      setEpisodes(sortEpisodesStable(queue.length > 0 ? queue : [video]));
    }
    if (!userSetLayoutRef.current) {
      setLayoutMode(video.orientation === 'vertical' ? 'vertical' : 'cinema');
    }
    setCleanMode(false);
    setChromeVisible(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [video.id, video.orientation]);

  const wakeChrome = useCallback(() => {
    if (cleanMode) return;
    if (chromeTimerRef.current !== null) window.clearTimeout(chromeTimerRef.current);
    setChromeVisible(true);
    if (layoutMode === 'vertical' && pb.playing) {
      chromeTimerRef.current = window.setTimeout(() => {
        setChromeVisible(false);
      }, 3000);
    }
  }, [cleanMode, layoutMode, pb.playing]);

  useEffect(() => {
    if (chromeTimerRef.current !== null) window.clearTimeout(chromeTimerRef.current);
    if (layoutMode !== 'vertical' || !pb.playing || cleanMode) {
      if (!cleanMode) setChromeVisible(true);
      return;
    }
    chromeTimerRef.current = window.setTimeout(() => {
      setChromeVisible(false);
    }, 3000);
    return () => {
      if (chromeTimerRef.current !== null) window.clearTimeout(chromeTimerRef.current);
    };
  }, [layoutMode, pb.playing, cleanMode]);

  useEffect(() => {
    const controller = new AbortController();
    getVideoDetail(video.id, video.categorySlug, video.provider, controller.signal)
      .then((res) => {
        if (res.video) {
          setLiveVideo((prev) => {
            if (prev.id !== res.video!.id) return prev;
            if (!prev.hlsUrl && res.video!.hlsUrl) return res.video!;
            if (!prev.videoUrl && res.video!.videoUrl) return res.video!;
            return prev;
          });
        }
        if (res.related?.length) {
          setRelated(res.related.filter((r) => r.id !== video.id));
        }
        const merged = sortEpisodesStable([
          ...(queue.length > 0 ? queue : []),
          res.video || video,
          ...(res.episodes || []),
        ]);
        knownEpisodesRef.current = new Set(merged.map((e) => e.id));
        setEpisodes(merged);
      })
      .catch(() => {
        setEpisodes((prev) =>
          prev.length > 0 ? prev : sortEpisodesStable(queue.length > 0 ? queue : [video])
        );
      });
    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [video.id, video.categorySlug, video.provider]);

  const activeList = episodes.length > 0 ? episodes : queue.length > 0 ? queue : [liveVideo];
  const currentIdx = Math.max(0, activeList.findIndex((e) => e.id === liveVideo.id));
  const nextEp = currentIdx < activeList.length - 1 ? activeList[currentIdx + 1] : null;

  const progress = getProgress(liveVideo.id);
  const startAt =
    progress &&
    progress.progressSeconds > 5 &&
    (progress.durationSeconds === 0 || progress.progressSeconds < progress.durationSeconds - 15)
      ? progress.progressSeconds
      : 0;

  const saved = isFavorite(liveVideo.id);
  const liked = isLiked(liveVideo.id);
  const sourceUrl = liveVideo.canonicalUrl || liveVideo.youtubeUrl;
  const cleanTitle = formatCleanTitle(liveVideo.title);
  const isEmbeddedThirdParty =
    liveVideo.provider === 'dailymotion' || liveVideo.provider === 'odysee';
  const showCustomScrubber = pb.ready;
  const showCaptionsBtn = liveVideo.provider === 'youtube';

  const togglePlay = () => {
    wakeChrome();
    if (playerCtrlRef.current) {
      if (pb.playing) playerCtrlRef.current.pause();
      else playerCtrlRef.current.play();
    } else if (ytRef.current) {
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
    wakeChrome();
    setPb((s) => ({ ...s, currentTime: val }));
    if (playerCtrlRef.current) {
      playerCtrlRef.current.seek(val);
    } else if (ytRef.current) {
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
    wakeChrome();
    const p = ytRef.current;
    if (!p) return;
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
      pushToast('Subtitles unavailable');
    }
  };

  const handleShare = async () => {
    wakeChrome();
    const shareUrl = window.location.href || sourceUrl;
    try {
      if (navigator.share) await navigator.share({ title: cleanTitle, url: shareUrl });
      else {
        await navigator.clipboard.writeText(shareUrl);
        pushToast('Link copied', 'success');
      }
    } catch {
      // cancelled
    }
  };

  const pct = pb.duration > 0 ? Math.min(100, (pb.currentTime / pb.duration) * 100) : 0;
  const showVerticalChrome = !cleanMode && (!pb.playing || chromeVisible || isEmbeddedThirdParty);

  if (layoutMode === 'vertical') {
    return (
      <div
        ref={stageRef}
        onPointerMove={wakeChrome}
        onPointerDown={wakeChrome}
        className="fixed inset-0 z-40 bg-black flex items-center justify-center overflow-hidden"
      >
        {/* Minimal Top Bar */}
        <header
          className={`pointer-events-none absolute top-0 inset-x-0 z-30 flex items-center justify-between gap-2 px-3 pt-safe-3 pb-6 bg-gradient-to-b from-black/80 to-transparent transition-opacity duration-200 ${
            showVerticalChrome ? 'opacity-100' : 'opacity-0'
          }`}
        >
          <div className="pointer-events-auto flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={onBack}
              aria-label="Back"
              className="w-10 h-10 rounded-full bg-black/45 hover:bg-white/15 text-white flex items-center justify-center cursor-pointer shrink-0"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <p className="font-display font-bold text-sm text-white truncate max-w-[165px] sm:max-w-sm">
              EP {liveVideo.episodeNumber || currentIdx + 1} · {cleanTitle}
            </p>
          </div>

          <div className="pointer-events-auto flex items-center gap-1.5 shrink-0">
            {showCaptionsBtn && (
              <button
                type="button"
                onClick={toggleCaptions}
                aria-pressed={pb.captionsOn}
                aria-label="Subtitles"
                className={`px-2.5 h-9 rounded-full text-[10px] font-bold flex items-center gap-1 cursor-pointer ${
                  pb.captionsOn ? 'bg-[#FE2C55] text-white' : 'bg-black/45 text-white/90'
                }`}
              >
                <Captions className="w-3.5 h-3.5" />
                CC
              </button>
            )}
            <button
              type="button"
              onClick={() => setCleanMode(true)}
              aria-label="Hide controls"
              title="Hide controls"
              className="w-9 h-9 rounded-full bg-black/45 hover:bg-white/15 text-white flex items-center justify-center cursor-pointer"
            >
              <EyeOff className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                userSetLayoutRef.current = true;
                setLayoutMode('cinema');
              }}
              aria-label="Switch to 16:9 cinema"
              className="w-9 h-9 rounded-full bg-black/45 hover:bg-white/15 text-white flex items-center justify-center cursor-pointer"
            >
              <RectangleHorizontal className="w-4 h-4" />
            </button>
          </div>
        </header>

        <div className="relative w-full h-full sm:w-auto sm:h-[96dvh] sm:aspect-[9/16] sm:rounded-2xl overflow-hidden bg-black shadow-2xl">
          <VideoPlayer
            video={liveVideo}
            startSeconds={startAt}
            autoplay
            muted={muted}
            vertical
            showCustomControls={false}
            hideVerticalBar
            onProgress={(sec, dur) => recordProgress(liveVideo, sec, dur)}
            onPlaybackState={setPb}
            onEnded={() => {
              if (preferences.autoplay_next && nextEp) onSelectVideo(nextEp, activeList);
            }}
            onNext={nextEp ? () => onSelectVideo(nextEp, activeList) : undefined}
            playerRefOut={setYtPlayerRef}
            htmlVideoRefOut={setHtmlVideoRef}
            playerControlOut={setPlayerCtrl}
          />

          {!isEmbeddedThirdParty && (
            <div
              aria-hidden="true"
              className={`pointer-events-none absolute inset-x-0 bottom-0 h-[36%] bg-gradient-to-t from-black/90 to-transparent z-10 transition-opacity duration-200 ${
                showVerticalChrome ? 'opacity-100' : 'opacity-0'
              }`}
            />
          )}

          {/* Compact Right Rail (44x44px touch targets) */}
          <div
            className={`absolute right-2.5 z-20 flex flex-col items-center gap-2.5 transition-opacity duration-200 ${
              isEmbeddedThirdParty ? 'bottom-32' : 'bottom-24'
            } ${showVerticalChrome ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}
          >
            <button
              type="button"
              onClick={() => void toggleLike(liveVideo)}
              aria-pressed={liked}
              aria-label="Like"
              className="w-11 h-11 rounded-full bg-black/35 hover:bg-black/60 backdrop-blur-sm text-white flex items-center justify-center cursor-pointer"
            >
              <Heart className={`w-6 h-6 drop-shadow ${liked ? 'text-[#FE2C55] fill-current' : ''}`} />
            </button>
            <button
              type="button"
              onClick={() => void toggleFavorite(liveVideo)}
              aria-pressed={saved}
              aria-label="Save"
              className="w-11 h-11 rounded-full bg-black/35 hover:bg-black/60 backdrop-blur-sm text-white flex items-center justify-center cursor-pointer"
            >
              <Bookmark className={`w-6 h-6 drop-shadow ${saved ? 'text-[#FFB800] fill-current' : ''}`} />
            </button>
            <button
              type="button"
              onClick={() => onOpenComments(liveVideo)}
              aria-label="Comments"
              className="w-11 h-11 rounded-full bg-black/35 hover:bg-black/60 backdrop-blur-sm text-white flex items-center justify-center cursor-pointer"
            >
              <MessageCircle className="w-6 h-6 drop-shadow" />
            </button>
            <button
              type="button"
              onClick={() => void handleShare()}
              aria-label="Share"
              className="w-11 h-11 rounded-full bg-black/35 hover:bg-black/60 backdrop-blur-sm text-white flex items-center justify-center cursor-pointer"
            >
              <Share2 className="w-5 h-5 drop-shadow" />
            </button>
            {showCustomScrubber && (
              <button
                type="button"
                onClick={() => setMuted((m) => !m)}
                aria-pressed={muted}
                aria-label={muted ? 'Unmute' : 'Mute'}
                className="w-11 h-11 rounded-full bg-black/45 flex items-center justify-center text-white cursor-pointer"
              >
                {muted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
              </button>
            )}
          </div>

          {/* Slim Scrubber + 3-Button Row */}
          <div
            className={`absolute inset-x-0 z-20 px-4 space-y-2 transition-opacity duration-200 ${
              isEmbeddedThirdParty && !pb.ready ? 'bottom-16 pointer-events-none' : 'bottom-0 pb-safe-4'
            } ${showVerticalChrome ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}
          >
            {showCustomScrubber && (
              <>
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-semibold text-zinc-200 tabular-nums w-8">
                    {formatDurationSeconds(pb.currentTime)}
                  </span>
                  <input
                    type="range"
                    min={0}
                    max={Math.max(1, pb.duration)}
                    step={1}
                    value={Math.min(pb.currentTime, Math.max(1, pb.duration))}
                    onChange={(e) => handleSeek(Number(e.target.value))}
                    aria-label="Seek"
                    className="flex-1 h-1 accent-[#FE2C55] cursor-pointer"
                  />
                  <span className="text-[10px] font-semibold text-zinc-400 tabular-nums w-8 text-right">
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
              </>
            )}

            <div className="pointer-events-auto flex items-center justify-between gap-2">
              {showCustomScrubber ? (
                <button
                  type="button"
                  onClick={togglePlay}
                  aria-label={pb.playing ? 'Pause' : 'Play'}
                  className="w-11 h-11 rounded-full bg-[#FE2C55] text-white flex items-center justify-center cursor-pointer"
                >
                  {pb.playing ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 fill-current ml-0.5" />}
                </button>
              ) : (
                <div className="w-11" />
              )}

              <button
                type="button"
                onClick={() => onOpenEpisodes(liveVideo, activeList)}
                className="inline-flex items-center gap-1.5 px-4 h-10 rounded-full bg-white/15 hover:bg-white/25 backdrop-blur-md text-xs font-bold text-white cursor-pointer"
              >
                <ListVideo className="w-3.5 h-3.5 text-[#FE2C55]" />
                Episodes ({activeList.length})
              </button>

              <button
                type="button"
                disabled={!nextEp}
                onClick={() => nextEp && onSelectVideo(nextEp, activeList)}
                aria-label="Next episode"
                className="w-11 h-11 rounded-full bg-white/12 hover:bg-white/25 backdrop-blur-md text-white flex items-center justify-center disabled:opacity-30 cursor-pointer"
              >
                <SkipForward className="w-4 h-4" />
              </button>
            </div>
          </div>

          {!showVerticalChrome && (
            <button
              type="button"
              onClick={() => {
                setCleanMode(false);
                setChromeVisible(true);
              }}
              aria-label="Show controls"
              title="Show controls"
              className="absolute right-4 bottom-5 pb-safe z-30 w-11 h-11 rounded-full bg-black/45 text-white/75 hover:text-white opacity-45 hover:opacity-100 flex items-center justify-center backdrop-blur-sm transition cursor-pointer"
            >
              <Eye className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    );
  }

  /* Clean 16:9 Cinema Mode */
  return (
    <div ref={stageRef} className="min-h-dvh bg-[#0B0B0E] text-white">
      <header className="sticky top-0 z-30 h-14 px-4 lg:px-6 flex items-center justify-between gap-3 bg-[#0B0B0E]/92 backdrop-blur-xl border-b border-white/[0.06]">
        <button
          type="button"
          onClick={onBack}
          aria-label="Back"
          className="w-10 h-10 rounded-full bg-white/[0.07] hover:bg-white/[0.15] text-white flex items-center justify-center cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={() => {
            userSetLayoutRef.current = true;
            setLayoutMode('vertical');
          }}
          className="inline-flex items-center gap-1.5 min-h-[36px] px-3.5 py-1.5 rounded-full bg-[#141419] border border-white/10 text-xs font-bold text-zinc-200 hover:bg-[#1D1D24] cursor-pointer"
        >
          <RectangleVertical className="w-3.5 h-3.5 text-[#FE2C55]" />
          9:16
        </button>
      </header>

      <div className="max-w-5xl mx-auto px-4 lg:px-6 py-5 pb-12 space-y-6">
        <div className="rounded-2xl overflow-hidden bg-black">
          <VideoPlayer
            video={liveVideo}
            startSeconds={startAt}
            autoplay
            muted={muted}
            vertical={false}
            showCustomControls
            onProgress={(sec, dur) => recordProgress(liveVideo, sec, dur)}
            onPlaybackState={setPb}
            onEnded={() => {
              if (preferences.autoplay_next && nextEp) onSelectVideo(nextEp, activeList);
            }}
            onNext={nextEp ? () => onSelectVideo(nextEp, activeList) : undefined}
            playerRefOut={setYtPlayerRef}
            htmlVideoRefOut={setHtmlVideoRef}
            playerControlOut={setPlayerCtrl}
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="font-display font-extrabold text-lg sm:text-xl text-white flex-1 min-w-0">
            {cleanTitle}
          </h1>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void toggleLike(liveVideo)}
              aria-pressed={liked}
              aria-label="Like"
              className={`w-11 h-11 rounded-full border flex items-center justify-center cursor-pointer transition ${
                liked ? 'bg-[#FE2C55]/20 border-[#FE2C55]/50 text-[#FE2C55]' : 'bg-[#141419] border-white/10 text-white hover:bg-[#1D1D24]'
              }`}
            >
              <Heart className={`w-4 h-4 ${liked ? 'fill-current' : ''}`} />
            </button>
            <button
              type="button"
              onClick={() => void toggleFavorite(liveVideo)}
              aria-pressed={saved}
              aria-label="Save"
              className={`w-11 h-11 rounded-full border flex items-center justify-center cursor-pointer transition ${
                saved ? 'bg-[#FFB800]/20 border-[#FFB800]/50 text-[#FFB800]' : 'bg-[#141419] border-white/10 text-white hover:bg-[#1D1D24]'
              }`}
            >
              <Bookmark className={`w-4 h-4 ${saved ? 'fill-current' : ''}`} />
            </button>
            <button
              type="button"
              onClick={() => onOpenComments(liveVideo)}
              aria-label="Comments"
              className="w-11 h-11 rounded-full bg-[#141419] border border-white/10 text-white hover:bg-[#1D1D24] flex items-center justify-center cursor-pointer transition"
            >
              <MessageCircle className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => void handleShare()}
              aria-label="Share"
              className="w-11 h-11 rounded-full bg-[#141419] border border-white/10 text-white hover:bg-[#1D1D24] flex items-center justify-center cursor-pointer transition"
            >
              <Share2 className="w-4 h-4" />
            </button>
          </div>
        </div>

        {liveVideo.provider && liveVideo.provider !== 'youtube' && (
          <a
            href={sourceUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-xs text-zinc-400 hover:text-white transition"
          >
            {liveVideo.attribution?.text || `Video by ${liveVideo.channelTitle} on ${liveVideo.providerName || liveVideo.source}`}
          </a>
        )}

        {activeList.length > 0 && (
          <div className="space-y-2.5 pt-2">
            <h2 className="font-display font-bold text-sm text-zinc-300">
              Episodes ({activeList.length})
            </h2>
            <div className="grid grid-cols-5 sm:grid-cols-8 md:grid-cols-10 gap-2">
              {activeList.map((ep, idx) => (
                <button
                  key={ep.id}
                  type="button"
                  onClick={() => onSelectVideo(ep, activeList)}
                  className={`h-11 rounded-xl text-xs font-bold border cursor-pointer transition ${
                    ep.id === liveVideo.id
                      ? 'bg-[#FE2C55] border-[#FE2C55] text-white'
                      : 'bg-[#141419] border-white/[0.07] text-zinc-200 hover:bg-[#1D1D24]'
                  }`}
                >
                  {ep.episodeNumber || idx + 1}
                </button>
              ))}
            </div>
          </div>
        )}

        {related.length > 0 && (
          <div className="pt-4 border-t border-white/[0.06]">
            <VideoRow
              title="Up Next"
              videos={related}
              onPlay={(v) => onSelectVideo(v, related)}
              onOpenDetails={onOpenDetails}
              limit={8}
            />
          </div>
        )}
      </div>
    </div>
  );
}
