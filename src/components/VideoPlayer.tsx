import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { Maximize2 } from 'lucide-react';
import type { YTPlayerInstance } from '../hooks/useYouTubeIframeApi';
import type { VideoItem } from '../types';
import type { UnifiedPlayerControl } from './DailymotionPlayer';
import type { PlaybackStateSnapshot } from './YouTubePlayer';

const DailymotionPlayer = lazy(() =>
  import('./DailymotionPlayer').then((m) => ({ default: m.DailymotionPlayer }))
);
const YouTubePlayer = lazy(() =>
  import('./YouTubePlayer').then((m) => ({ default: m.YouTubePlayer }))
);

interface VideoPlayerProps {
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
  htmlVideoRefOut?: (el: HTMLVideoElement | null) => void;
  playerControlOut?: (ctrl: UnifiedPlayerControl | null) => void;
}

export function VideoPlayer({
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
  htmlVideoRefOut,
  playerControlOut,
}: VideoPlayerProps) {
  const provider = video.provider || 'peertube';
  const htmlVideoRef = useRef<HTMLVideoElement>(null);
  const triedMp4Ref = useRef(false);
  const fallbackMp4FnRef = useRef<(() => boolean) | null>(null);
  const [pct, setPct] = useState(0);
  const [mediaFailed, setMediaFailed] = useState(false);

  const isPeerTube = provider === 'peertube';
  const isOdysee = provider === 'odysee';
  const hasNativeMedia = Boolean(video.hlsUrl || video.videoUrl);
  const usePeerTubeIframe = isPeerTube && (!hasNativeMedia || mediaFailed);
  const isNativeVideo =
    provider === 'pixabay' || provider === 'pexels' || (isPeerTube && !usePeerTubeIframe);

  useEffect(() => {
    setMediaFailed(false);
    setPct(0);
    triedMp4Ref.current = false;
  }, [video.id, video.hlsUrl, video.videoUrl]);

  // Emit non-interactive playback state for embedded Odysee / PeerTube iframe players
  useEffect(() => {
    if (!isOdysee && !usePeerTubeIframe) return;
    playerControlOut?.(null);
    onPlaybackState?.({
      ready: false,
      playing: false,
      currentTime: 0,
      duration: video.durationSeconds || 0,
      captionsOn: false,
      muted,
    });
  }, [isOdysee, muted, onPlaybackState, playerControlOut, usePeerTubeIframe, video.durationSeconds, video.id]);

  // Attach HLS (via hls.js or native Safari HLS) or progressive MP4 for PeerTube/Pixabay/Pexels
  useEffect(() => {
    if (!isNativeVideo) {
      htmlVideoRefOut?.(null);
      return;
    }
    const el = htmlVideoRef.current;
    if (!el) return;

    htmlVideoRefOut?.(el);
    const control: UnifiedPlayerControl = {
      play: () => {
        void el.play().catch(() => {});
      },
      pause: () => el.pause(),
      seek: (sec: number) => {
        try {
          el.currentTime = Math.max(0, sec);
        } catch {
          // ignore
        }
      },
      setMute: (m: boolean) => {
        el.muted = m;
      },
    };
    playerControlOut?.(control);

    let destroyed = false;
    let hlsInstance: { destroy: () => void } | null = null;

    const applyStartSeek = () => {
      if (startSeconds > 3) {
        try {
          el.currentTime = startSeconds;
        } catch {
          // ignore
        }
      }
    };

    const hlsSrc = isPeerTube ? video.hlsUrl : null;
    const directSrc = video.videoUrl || (isPeerTube ? '' : video.playerUrl || '');

    const playDirectMp4 = () => {
      if (!directSrc || destroyed) return false;
      triedMp4Ref.current = true;
      el.src = directSrc;
      el.addEventListener('loadedmetadata', applyStartSeek, { once: true });
      if (autoplay) void el.play().catch(() => {});
      return true;
    };
    fallbackMp4FnRef.current = playDirectMp4;

    const loadMedia = async () => {
      if (hlsSrc) {
        if (el.canPlayType('application/vnd.apple.mpegurl')) {
          el.src = hlsSrc;
          el.addEventListener('loadedmetadata', applyStartSeek, { once: true });
          if (autoplay) void el.play().catch(() => {});
          return;
        }
        try {
          const { default: Hls } = await import('hls.js');
          if (destroyed) return;
          if (Hls.isSupported()) {
            const hls = new Hls({
              enableWorker: false,
              lowLatencyMode: false,
            });
            hlsInstance = hls;
            hls.on(Hls.Events.ERROR, (_evt, data) => {
              if (data.fatal && !destroyed) {
                try {
                  hls.destroy();
                } catch {
                  // ignore
                }
                hlsInstance = null;
                if (!triedMp4Ref.current && directSrc) {
                  playDirectMp4();
                } else {
                  setMediaFailed(true);
                }
              }
            });
            hls.loadSource(hlsSrc);
            hls.attachMedia(el);
            hls.on(Hls.Events.MANIFEST_PARSED, () => {
              applyStartSeek();
              if (autoplay) void el.play().catch(() => {});
            });
            return;
          }
        } catch {
          // fall through to progressive MP4 or iframe fallback
        }
      }

      if (!playDirectMp4() && isPeerTube) {
        setMediaFailed(true);
      }
    };

    void loadMedia();

    return () => {
      destroyed = true;
      htmlVideoRefOut?.(null);
      playerControlOut?.(null);
      el.removeEventListener('loadedmetadata', applyStartSeek);
      if (hlsInstance) {
        try {
          hlsInstance.destroy();
        } catch {
          // ignore
        }
      }
    };
  }, [
    autoplay,
    htmlVideoRefOut,
    isNativeVideo,
    isPeerTube,
    playerControlOut,
    startSeconds,
    video.hlsUrl,
    video.id,
    video.playerUrl,
    video.videoUrl,
  ]);

  // Keep muted state in sync for native <video>
  useEffect(() => {
    if (isNativeVideo && htmlVideoRef.current) {
      htmlVideoRef.current.muted = muted;
    }
  }, [isNativeVideo, muted]);

  if (isOdysee) {
    const rawEmbed = video.embedUrl || video.playerUrl || '';
    const sep = rawEmbed.includes('?') ? '&' : '?';
    const startPart = startSeconds > 3 ? `${sep}t=${Math.floor(startSeconds)}` : '';
    const odyseeSrc = `${rawEmbed}${startPart}`;
    return (
      <div
        className={`relative w-full overflow-hidden bg-black ${
          vertical ? 'h-full' : 'aspect-video rounded-2xl'
        }`}
      >
        <iframe
          src={odyseeSrc}
          title={video.title}
          allow="autoplay; fullscreen; picture-in-picture"
          allowFullScreen
          className="w-full h-full border-0"
        />
      </div>
    );
  }

  if (provider === 'dailymotion') {
    return (
      <Suspense fallback={<div className="w-full h-full bg-black" />}>
        <DailymotionPlayer
          video={video}
          startSeconds={startSeconds}
          autoplay={autoplay}
          muted={muted}
          vertical={vertical}
          onProgress={onProgress}
          onEnded={onEnded}
          onPlaybackState={onPlaybackState}
          onErrorState={onErrorState}
          playerControlOut={playerControlOut}
        />
      </Suspense>
    );
  }

  if (provider === 'youtube') {
    return (
      <Suspense fallback={<div className="w-full h-full bg-black" />}>
        <YouTubePlayer
          video={video}
          startSeconds={startSeconds}
          autoplay={autoplay}
          muted={muted}
          vertical={vertical}
          showCustomControls={showCustomControls}
          hideVerticalBar={hideVerticalBar}
          onProgress={onProgress}
          onEnded={onEnded}
          onNext={onNext}
          onPlaybackState={onPlaybackState}
          onErrorState={onErrorState}
          playerRefOut={playerRefOut}
        />
      </Suspense>
    );
  }

  if (usePeerTubeIframe) {
    const rawEmbed = video.embedUrl || video.playerUrl || '';
    const sep = rawEmbed.includes('?') ? '&' : '?';
    const startPart = startSeconds > 3 ? `&start=${Math.floor(startSeconds)}` : '';
    const ptEmbed = `${rawEmbed}${sep}autoplay=${autoplay ? 1 : 0}&muted=${muted ? 1 : 0}&title=0&warningTitle=0&peertubeLink=0&controlBar=${vertical ? 0 : 1}&p2p=0${startPart}`;

    return (
      <div
        className={`relative w-full overflow-hidden bg-black ${
          vertical ? 'h-full' : 'aspect-video rounded-2xl'
        }`}
      >
        <iframe
          src={ptEmbed}
          title={video.title}
          allow="autoplay; fullscreen; picture-in-picture"
          allowFullScreen
          sandbox="allow-same-origin allow-scripts allow-popups allow-forms"
          className="w-full h-full border-0"
        />
      </div>
    );
  }

  const requestFs = () => {
    const el = htmlVideoRef.current;
    if (!el) return;
    if (document.fullscreenElement) {
      void document.exitFullscreen().catch(() => {});
    } else {
      void el.requestFullscreen?.().catch(() => {});
    }
  };

  const emitHtmlState = (el: HTMLVideoElement) => {
    const dur = el.duration || video.durationSeconds || 0;
    onPlaybackState?.({
      ready: true,
      playing: !el.paused && !el.ended,
      currentTime: el.currentTime || 0,
      duration: dur,
      captionsOn: false,
      muted: el.muted,
    });
  };

  return (
    <div
      className={`relative w-full overflow-hidden bg-black ${
        vertical ? 'h-full' : 'aspect-video rounded-2xl'
      }`}
    >
      <video
        ref={htmlVideoRef}
        poster={video.thumbnailHigh || video.thumbnail}
        controls={!vertical}
        playsInline
        autoPlay={autoplay}
        muted={muted}
        onPlay={(e) => emitHtmlState(e.currentTarget)}
        onTimeUpdate={(e) => {
          const el = e.currentTarget;
          const dur = el.duration || video.durationSeconds || 0;
          if (dur > 0) setPct(Math.min(100, (el.currentTime / dur) * 100));
          emitHtmlState(el);
          if (el.currentTime > 1 && Math.floor(el.currentTime) % 4 === 0) {
            onProgress?.(el.currentTime, dur);
          }
        }}
        onPause={(e) => {
          const el = e.currentTarget;
          emitHtmlState(el);
          if (el.currentTime > 1) {
            onProgress?.(el.currentTime, el.duration || video.durationSeconds || 0);
          }
        }}
        onEnded={() => onEnded?.()}
        onError={() => {
          if (isPeerTube) {
            if (!triedMp4Ref.current && fallbackMp4FnRef.current?.()) {
              return;
            }
            setMediaFailed(true);
          } else {
            onErrorState?.(true);
          }
        }}
        className="w-full h-full object-contain bg-black"
      />
      {!vertical && (
        <button
          type="button"
          onClick={requestFs}
          aria-label="Toggle fullscreen video"
          className="absolute top-3 right-3 z-10 p-2 rounded-full bg-black/60 hover:bg-[#FE2C55] text-white border border-white/15 backdrop-blur-md transition cursor-pointer"
        >
          <Maximize2 className="w-4 h-4" />
        </button>
      )}
      {vertical && !hideVerticalBar && (
        <div
          role="progressbar"
          aria-label="Short playback progress"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(pct)}
          className="pointer-events-none absolute inset-x-0 bottom-0 h-1 bg-white/25 z-20"
        >
          <div className="h-full brand-gradient" style={{ width: `${pct}%` }} />
        </div>
      )}
    </div>
  );
}
