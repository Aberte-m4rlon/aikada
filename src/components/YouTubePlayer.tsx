import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Captions,
  ExternalLink,
  Loader2,
  Maximize2,
  Pause,
  Play,
  SkipForward,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useYouTubeIframeApi, type YTPlayerInstance } from '../hooks/useYouTubeIframeApi';
import { formatDurationSeconds } from '../lib/format';
import type { VideoItem } from '../types';

export interface PlaybackStateSnapshot {
  ready: boolean;
  playing: boolean;
  currentTime: number;
  duration: number;
  captionsOn: boolean;
  muted: boolean;
}

interface YouTubePlayerProps {
  video: VideoItem;
  startSeconds?: number;
  autoplay?: boolean;
  muted?: boolean;
  vertical?: boolean;
  showCustomControls?: boolean;
  hideVerticalBar?: boolean;
  onProgress?: (seconds: number, duration: number) => void;
  onEnded?: () => void;
  onNext?: () => void;
  onPlaybackState?: (state: PlaybackStateSnapshot) => void;
  onErrorState?: (hasError: boolean) => void;
  playerRefOut?: (player: YTPlayerInstance | null) => void;
}

function describePlayerError(code: number): string {
  switch (code) {
    case 101:
    case 150:
      return 'The video owner has disabled embedded playback on external apps.';
    case 100:
      return 'This video was removed or marked private on YouTube.';
    case 2:
      return 'Invalid YouTube video identifier.';
    case 5:
      return 'This video cannot be played in the embedded HTML5 player on this device.';
    default:
      return 'Playback is currently unavailable in the embedded player.';
  }
}

export function YouTubePlayer({
  video,
  startSeconds = 0,
  autoplay = true,
  muted = false,
  vertical = false,
  showCustomControls = true,
  hideVerticalBar = false,
  onProgress,
  onEnded,
  onNext,
  onPlaybackState,
  onErrorState,
  playerRefOut,
}: YouTubePlayerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const hostRef = useRef<HTMLDivElement>(null);
  const playerRef = useRef<YTPlayerInstance | null>(null);
  const progressCbRef = useRef(onProgress);
  const endedCbRef = useRef(onEnded);
  const stateCbRef = useRef(onPlaybackState);
  const errorStateCbRef = useRef(onErrorState);
  const playerRefOutRef = useRef(playerRefOut);
  const initialMutedRef = useRef(muted);
  const hideTimerRef = useRef<number | null>(null);
  progressCbRef.current = onProgress;
  endedCbRef.current = onEnded;
  stateCbRef.current = onPlaybackState;
  errorStateCbRef.current = onErrorState;
  playerRefOutRef.current = playerRefOut;

  const { yt, failed: apiFailed } = useYouTubeIframeApi();
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(muted);
  const [volume, setVolume] = useState(muted ? 0 : 85);
  const [currentTime, setCurrentTime] = useState(startSeconds || 0);
  const [duration, setDuration] = useState(video.durationSeconds || 0);
  const [captionsOn, setCaptionsOn] = useState(false);
  const [controlsVisible, setControlsVisible] = useState(true);

  const preRestrictedReason =
    video.privacyStatus && video.privacyStatus !== 'public'
      ? 'This video is not publicly available for embedding.'
      : video.ageRestricted
        ? 'This video is age-restricted by YouTube and must be watched directly on YouTube.'
        : !video.embeddable
          ? 'The creator has disabled embedded playback for this video.'
          : null;

  useEffect(() => {
    initialMutedRef.current = muted;
  }, [video.id]);

  useEffect(() => {
    setErrorMsg(null);
    setReady(false);
    setPlaying(false);
    setCurrentTime(startSeconds || 0);
    setDuration(video.durationSeconds || 0);
    if (preRestrictedReason || !yt || !hostRef.current) return;

    const mountEl = document.createElement('div');
    mountEl.style.width = '100%';
    mountEl.style.height = '100%';
    hostRef.current.innerHTML = '';
    hostRef.current.appendChild(mountEl);

    let uiTimer = 0;
    let lastSavedAt = 0;
    let disposed = false;

    const tick = (forceSave = false) => {
      const p = playerRef.current;
      if (!p) return;
      try {
        const cur = p.getCurrentTime() || 0;
        const dur = p.getDuration() || video.durationSeconds || 0;
        setCurrentTime(cur);
        if (dur > 0) setDuration(dur);
        const now = Date.now();
        if (cur > 1 && (forceSave || now - lastSavedAt >= 4000)) {
          lastSavedAt = now;
          progressCbRef.current?.(cur, dur);
        }
      } catch {
        // ignore transient read errors
      }
    };

    const player = new yt.Player(mountEl, {
      width: '100%',
      height: '100%',
      videoId: video.id,
      playerVars: {
        autoplay: autoplay ? 1 : 0,
        mute: initialMutedRef.current ? 1 : 0,
        playsinline: 1,
        rel: 0,
        controls: 0,
        fs: 0,
        disablekb: 1,
        iv_load_policy: 3,
        cc_load_policy: 0,
        modestbranding: 1,
        enablejsapi: 1,
        start: startSeconds > 5 ? Math.floor(startSeconds) : undefined,
        origin: window.location.origin,
      },
      events: {
        onReady: (e) => {
          if (disposed) return;
          setReady(true);
          try {
            const iframe = e.target.getIframe();
            iframe.setAttribute('title', `YouTube player: ${video.title}`);
            iframe.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
            iframe.setAttribute(
              'allow',
              'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen; web-share'
            );
            iframe.setAttribute('allowfullscreen', 'true');
          } catch {
            // ignore
          }
          if (initialMutedRef.current) {
            e.target.mute();
            setIsMuted(true);
          } else {
            e.target.setVolume?.(85);
            setIsMuted(false);
          }
          if (autoplay) {
            try {
              e.target.playVideo();
            } catch {
              // autoplay may require gesture on some devices
            }
          }
        },
        onStateChange: (e) => {
          if (disposed) return;
          if (e.data === yt.PlayerState.PLAYING) {
            setPlaying(true);
            window.clearInterval(uiTimer);
            uiTimer = window.setInterval(() => tick(false), 500);
          } else {
            setPlaying(false);
            window.clearInterval(uiTimer);
            tick(true);
          }
          if (e.data === yt.PlayerState.ENDED) {
            endedCbRef.current?.();
          }
        },
        onError: (e) => {
          if (disposed) return;
          window.clearInterval(uiTimer);
          setErrorMsg(describePlayerError(e.data));
        },
      },
    });

    playerRef.current = player;
    playerRefOutRef.current?.(player);

    return () => {
      disposed = true;
      window.clearInterval(uiTimer);
      tick(true);
      playerRefOutRef.current?.(null);
      try {
        player.destroy();
      } catch {
        // ignore
      }
      playerRef.current = null;
    };
  }, [yt, video.id, video.title, video.durationSeconds, preRestrictedReason, autoplay, startSeconds]);

  useEffect(() => {
    const p = playerRef.current;
    if (!p || !ready) return;
    if (muted) {
      p.mute();
      setIsMuted(true);
    } else {
      p.unMute();
      setIsMuted(false);
    }
  }, [muted, ready]);

  useEffect(() => {
    stateCbRef.current?.({
      ready,
      playing,
      currentTime,
      duration,
      captionsOn,
      muted: isMuted,
    });
  }, [ready, playing, currentTime, duration, captionsOn, isMuted]);

  const scheduleControlsHide = () => {
    if (hideTimerRef.current !== null) window.clearTimeout(hideTimerRef.current);
    setControlsVisible(true);
    if (playing && !vertical) {
      hideTimerRef.current = window.setTimeout(() => {
        setControlsVisible(false);
      }, 2500);
    }
  };

  useEffect(() => {
    if (hideTimerRef.current !== null) window.clearTimeout(hideTimerRef.current);
    if (!playing || vertical) {
      setControlsVisible(true);
      return;
    }
    hideTimerRef.current = window.setTimeout(() => {
      setControlsVisible(false);
    }, 2500);
    return () => {
      if (hideTimerRef.current !== null) window.clearTimeout(hideTimerRef.current);
    };
  }, [playing, vertical]);

  const togglePlay = () => {
    const p = playerRef.current;
    if (!p) return;
    try {
      if (playing) p.pauseVideo();
      else p.playVideo();
    } catch {
      // ignore
    }
  };

  const toggleMute = () => {
    const p = playerRef.current;
    if (!p) return;
    try {
      if (isMuted) {
        p.unMute();
        const nextVol = volume > 0 ? volume : 85;
        p.setVolume?.(nextVol);
        setVolume(nextVol);
        setIsMuted(false);
      } else {
        p.mute();
        setIsMuted(true);
      }
    } catch {
      // ignore
    }
  };

  const handleVolumeChange = (val: number) => {
    const p = playerRef.current;
    setVolume(val);
    if (!p) return;
    try {
      p.setVolume?.(val);
      if (val === 0) {
        p.mute();
        setIsMuted(true);
      } else if (isMuted) {
        p.unMute();
        setIsMuted(false);
      }
    } catch {
      // ignore
    }
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const nextSec = Number(e.target.value);
    setCurrentTime(nextSec);
    try {
      playerRef.current?.seekTo(nextSec, true);
    } catch {
      // ignore
    }
  };

  const toggleCaptions = () => {
    const next = !captionsOn;
    setCaptionsOn(next);
    const p = playerRef.current;
    if (!p) return;
    try {
      if (next) {
        p.loadModule?.('captions');
        p.setOption?.('captions', 'track', { languageCode: 'en' });
      } else {
        p.unloadModule?.('captions');
      }
    } catch {
      // ignore when captions unavailable
    }
  };

  const requestFullscreen = () => {
    const el = containerRef.current;
    if (!el) return;
    if (document.fullscreenElement) {
      void document.exitFullscreen().catch(() => {});
    } else {
      void el.requestFullscreen?.().catch(() => {});
    }
  };

  const finalError =
    preRestrictedReason ||
    errorMsg ||
    (apiFailed ? 'Unable to load the embedded player right now.' : null);

  useEffect(() => {
    errorStateCbRef.current?.(Boolean(finalError));
  }, [finalError]);

  const progressPct = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  return (
    <div
      ref={containerRef}
      onPointerMove={scheduleControlsHide}
      onPointerDown={scheduleControlsHide}
      onFocusCapture={scheduleControlsHide}
      className={`relative w-full overflow-hidden bg-black group/player ${
        vertical ? 'h-full' : 'aspect-video rounded-2xl'
      }`}
    >
      {finalError ? (
        <div
          key="error"
          className="relative w-full h-full flex flex-col items-center justify-center p-6 text-center bg-[#0C0D12]"
        >
          <img
            src={video.thumbnailHigh || video.thumbnail}
            alt=""
            className="absolute inset-0 w-full h-full object-cover opacity-20 blur-sm"
          />
          <div className="relative z-10 max-w-md flex flex-col items-center">
            <div className="w-12 h-12 rounded-2xl bg-amber-500/20 border border-amber-400/35 flex items-center justify-center text-amber-300 mb-3">
              <AlertTriangle className="w-6 h-6" aria-hidden="true" />
            </div>
            <h3 className="font-display font-bold text-base sm:text-lg text-white">
              Playback unavailable
            </h3>
            <p className="mt-2 text-xs sm:text-sm text-zinc-300 leading-relaxed">{finalError}</p>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
              <a
                href={video.youtubeUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full brand-gradient text-white text-sm font-bold brand-glow hover:brightness-110 transition"
              >
                <ExternalLink className="w-4 h-4" aria-hidden="true" />
                Open on YouTube
              </a>
              {onNext && (
                <button
                  type="button"
                  onClick={onNext}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-white/10 border border-white/15 text-sm font-semibold text-white hover:bg-white/20 transition cursor-pointer"
                >
                  <SkipForward className="w-4 h-4" aria-hidden="true" />
                  Next Episode
                </button>
              )}
            </div>
          </div>
        </div>
      ) : (
        <div key="player" className="relative w-full h-full">
          <div ref={hostRef} className="w-full h-full" />

          {!ready && (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#0B0B0E] pointer-events-none">
              <img
                src={video.thumbnailHigh || video.thumbnail}
                alt=""
                className="absolute inset-0 w-full h-full object-cover opacity-35"
              />
              <Loader2 className="relative w-9 h-9 text-[#FE2C55] animate-spin" aria-hidden="true" />
            </div>
          )}

          {/* Custom unified controls bar for horizontal player */}
          {ready && showCustomControls && !vertical && (
            <div
              className={`absolute inset-x-0 bottom-0 z-10 bg-gradient-to-t from-black/95 via-black/70 to-transparent px-3.5 pt-8 pb-3 transition-opacity duration-200 ${
                controlsVisible || !playing ? 'opacity-100' : 'opacity-0 pointer-events-none'
              }`}
            >
              <div className="flex items-center gap-2 mb-2">
                <span className="text-[11px] font-semibold text-zinc-200 tabular-nums w-10">
                  {formatDurationSeconds(currentTime)}
                </span>
                <input
                  type="range"
                  min={0}
                  max={Math.max(1, duration)}
                  step={1}
                  value={Math.min(currentTime, Math.max(1, duration))}
                  onChange={handleSeek}
                  aria-label="Seek video progress"
                  className="flex-1 h-1 accent-[#FE2C55] cursor-pointer"
                />
                <span className="text-[11px] font-semibold text-zinc-400 tabular-nums w-10 text-right">
                  {duration > 0 ? formatDurationSeconds(duration) : '--:--'}
                </span>
              </div>

              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={togglePlay}
                    aria-label={playing ? 'Pause' : 'Play'}
                    className="p-2 rounded-full bg-white/10 hover:bg-[#FE2C55] text-white transition cursor-pointer"
                  >
                    {playing ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 fill-current" />}
                  </button>

                  {onNext && (
                    <button
                      type="button"
                      onClick={onNext}
                      aria-label="Next episode"
                      className="p-2 rounded-full bg-white/10 hover:bg-white/20 text-white transition cursor-pointer"
                    >
                      <SkipForward className="w-4 h-4" />
                    </button>
                  )}

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={toggleMute}
                      aria-label={isMuted ? 'Unmute' : 'Mute'}
                      className="p-2 rounded-full hover:bg-white/15 text-white transition cursor-pointer"
                    >
                      {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                    </button>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={isMuted ? 0 : volume}
                      onChange={(e) => handleVolumeChange(Number(e.target.value))}
                      aria-label="Volume"
                      className="hidden sm:block w-16 h-1 accent-[#FE2C55] cursor-pointer"
                    />
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={toggleCaptions}
                    aria-pressed={captionsOn}
                    aria-label="Toggle subtitles"
                    title="Subtitles (when supported by video)"
                    className={`px-2 py-1.5 rounded-lg text-[11px] font-bold flex items-center gap-1 transition cursor-pointer ${
                      captionsOn
                        ? 'bg-[#FE2C55] text-white'
                        : 'bg-white/10 hover:bg-white/20 text-zinc-200'
                    }`}
                  >
                    <Captions className="w-4 h-4" />
                    CC
                  </button>

                  <button
                    type="button"
                    onClick={requestFullscreen}
                    aria-label="Toggle fullscreen"
                    className="p-2 rounded-full bg-white/10 hover:bg-white/20 text-white transition cursor-pointer"
                  >
                    <Maximize2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Slim rose-crimson progress bar at bottom edge for vertical Shorts */}
          {vertical && !hideVerticalBar && (
            <div
              role="progressbar"
              aria-label="Short playback progress"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(progressPct)}
              className="pointer-events-none absolute inset-x-0 bottom-0 h-1 bg-white/25 z-20"
            >
              <div
                className="h-full brand-gradient transition-[width] duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
