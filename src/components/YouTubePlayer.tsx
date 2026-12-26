import { useEffect, useRef, useState } from 'react';
import { AlertTriangle, ExternalLink, Loader2, Maximize2, SkipForward } from 'lucide-react';
import { useYouTubeIframeApi, type YTPlayerInstance } from '../hooks/useYouTubeIframeApi';
import type { VideoItem } from '../types';

interface YouTubePlayerProps {
  video: VideoItem;
  startSeconds?: number;
  autoplay?: boolean;
  muted?: boolean;
  vertical?: boolean;
  onProgress?: (seconds: number, duration: number) => void;
  onEnded?: () => void;
  onNext?: () => void;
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
  onProgress,
  onEnded,
  onNext,
  playerRefOut,
}: YouTubePlayerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const hostRef = useRef<HTMLDivElement>(null);
  const playerRef = useRef<YTPlayerInstance | null>(null);
  const progressCbRef = useRef(onProgress);
  const endedCbRef = useRef(onEnded);
  progressCbRef.current = onProgress;
  endedCbRef.current = onEnded;

  const { yt, failed: apiFailed } = useYouTubeIframeApi();
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [ready, setReady] = useState(false);

  const preRestrictedReason =
    video.privacyStatus && video.privacyStatus !== 'public'
      ? 'This video is not publicly available for embedding.'
      : video.ageRestricted
        ? 'This video is age-restricted by YouTube and must be watched directly on YouTube.'
        : !video.embeddable
          ? 'The creator has disabled embedded playback for this video.'
          : null;

  useEffect(() => {
    setErrorMsg(null);
    setReady(false);
    if (preRestrictedReason || !yt || !hostRef.current) return;

    const mountEl = document.createElement('div');
    mountEl.style.width = '100%';
    mountEl.style.height = '100%';
    hostRef.current.innerHTML = '';
    hostRef.current.appendChild(mountEl);

    let pollTimer = 0;
    let disposed = false;

    const saveTick = () => {
      const p = playerRef.current;
      if (!p) return;
      try {
        const cur = p.getCurrentTime();
        const dur = p.getDuration() || video.durationSeconds || 0;
        if (cur > 1) progressCbRef.current?.(cur, dur);
      } catch {
        // ignore transient player read errors
      }
    };

    const player = new yt.Player(mountEl, {
      width: '100%',
      height: '100%',
      videoId: video.id,
      playerVars: {
        autoplay: autoplay ? 1 : 0,
        mute: muted ? 1 : 0,
        playsinline: 1,
        rel: 0,
        modestbranding: 1,
        enablejsapi: 1,
        controls: vertical ? 1 : 1,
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
            // ignore attribute errors
          }
          if (muted) e.target.mute();
          if (autoplay) {
            try {
              e.target.playVideo();
            } catch {
              // autoplay may be blocked by browser policy
            }
          }
        },
        onStateChange: (e) => {
          if (disposed) return;
          if (e.data === yt.PlayerState.PLAYING) {
            window.clearInterval(pollTimer);
            pollTimer = window.setInterval(saveTick, 5000);
          } else {
            window.clearInterval(pollTimer);
            saveTick();
          }
          if (e.data === yt.PlayerState.ENDED) {
            endedCbRef.current?.();
          }
        },
        onError: (e) => {
          if (disposed) return;
          window.clearInterval(pollTimer);
          setErrorMsg(describePlayerError(e.data));
        },
      },
    });

    playerRef.current = player;
    playerRefOut?.(player);

    return () => {
      disposed = true;
      window.clearInterval(pollTimer);
      saveTick();
      playerRefOut?.(null);
      try {
        player.destroy();
      } catch {
        // ignore destroy error
      }
      playerRef.current = null;
    };
  }, [yt, video.id, video.title, video.durationSeconds, preRestrictedReason, autoplay, muted, vertical, startSeconds, playerRefOut]);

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
    (apiFailed ? 'Unable to load the YouTube embedded player right now.' : null);

  return (
    <div
      ref={containerRef}
      className={`relative w-full overflow-hidden bg-black ${
        vertical ? 'h-full' : 'aspect-video rounded-2xl'
      }`}
    >
      {finalError ? (
        <div className="relative w-full h-full flex flex-col items-center justify-center p-6 text-center bg-[#0D111A]">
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
              Watch directly on YouTube
            </h3>
            <p className="mt-2 text-xs sm:text-sm text-slate-300 leading-relaxed">{finalError}</p>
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
                  Play Next
                </button>
              )}
            </div>
          </div>
        </div>
      ) : (
        <>
          <div ref={hostRef} className="w-full h-full" />
          {!ready && (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#0D111A] pointer-events-none">
              <img
                src={video.thumbnailHigh || video.thumbnail}
                alt=""
                className="absolute inset-0 w-full h-full object-cover opacity-35"
              />
              <Loader2 className="relative w-9 h-9 text-[#A78BFA] animate-spin" aria-hidden="true" />
              <span className="relative mt-2 text-xs font-medium text-slate-300">
                Loading official YouTube player...
              </span>
            </div>
          )}
          {!vertical && ready && (
            <button
              type="button"
              onClick={requestFullscreen}
              aria-label="Toggle fullscreen player"
              className="absolute top-3 right-3 z-10 p-2 rounded-full bg-black/55 hover:bg-black/80 text-white/90 border border-white/15 backdrop-blur-md transition opacity-80 hover:opacity-100 cursor-pointer"
            >
              <Maximize2 className="w-4 h-4" />
            </button>
          )}
        </>
      )}
    </div>
  );
}
