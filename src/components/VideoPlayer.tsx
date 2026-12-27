import { useEffect, useRef, useState } from 'react';
import { Maximize2 } from 'lucide-react';
import type { YTPlayerInstance } from '../hooks/useYouTubeIframeApi';
import type { VideoItem } from '../types';
import { YouTubePlayer, type PlaybackStateSnapshot } from './YouTubePlayer';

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
}: VideoPlayerProps) {
  const provider = video.provider || 'youtube';
  const htmlVideoRef = useRef<HTMLVideoElement>(null);
  const [pct, setPct] = useState(0);

  useEffect(() => {
    htmlVideoRefOut?.(provider === 'youtube' ? null : htmlVideoRef.current);
    return () => htmlVideoRefOut?.(null);
  }, [htmlVideoRefOut, provider, video.id]);

  useEffect(() => {
    const el = htmlVideoRef.current;
    if (!el || provider === 'youtube') return;
    if (startSeconds > 3) {
      const seekOnMeta = () => {
        try {
          el.currentTime = startSeconds;
        } catch {
          // ignore
        }
      };
      el.addEventListener('loadedmetadata', seekOnMeta, { once: true });
      return () => el.removeEventListener('loadedmetadata', seekOnMeta);
    }
  }, [provider, startSeconds, video.id]);

  if (provider === 'youtube') {
    return (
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
    );
  }

  const mediaSrc = video.videoUrl || video.playerUrl || '';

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
        src={mediaSrc}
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
