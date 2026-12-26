import { useEffect, useRef, useState } from 'react';
import { Maximize2 } from 'lucide-react';
import type { VideoItem } from '../types';
import { YouTubePlayer } from './YouTubePlayer';

interface VideoPlayerProps {
  video: VideoItem;
  startSeconds?: number;
  autoplay?: boolean;
  muted?: boolean;
  vertical?: boolean;
  onProgress?: (seconds: number, duration: number) => void;
  onEnded?: () => void;
  onNext?: () => void;
}

export function VideoPlayer({
  video,
  startSeconds = 0,
  autoplay = true,
  muted = false,
  vertical = false,
  onProgress,
  onEnded,
  onNext,
}: VideoPlayerProps) {
  const provider = video.provider || 'youtube';
  const htmlVideoRef = useRef<HTMLVideoElement>(null);
  const [pct, setPct] = useState(0);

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
        onProgress={onProgress}
        onEnded={onEnded}
        onNext={onNext}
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
        onTimeUpdate={(e) => {
          const el = e.currentTarget;
          const dur = el.duration || video.durationSeconds || 0;
          if (dur > 0) setPct(Math.min(100, (el.currentTime / dur) * 100));
          if (el.currentTime > 1 && Math.floor(el.currentTime) % 4 === 0) {
            onProgress?.(el.currentTime, dur);
          }
        }}
        onPause={(e) => {
          const el = e.currentTarget;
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
          className="absolute top-3 right-3 z-10 p-2 rounded-full bg-black/60 hover:bg-[#E50914] text-white border border-white/15 backdrop-blur-md transition cursor-pointer"
        >
          <Maximize2 className="w-4 h-4" />
        </button>
      )}
      {vertical && (
        <div
          role="progressbar"
          aria-label="Short playback progress"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(pct)}
          className="pointer-events-none absolute inset-x-0 bottom-0 h-1.5 bg-white/25 z-20"
        >
          <div className="h-full brand-gradient" style={{ width: `${pct}%` }} />
        </div>
      )}
    </div>
  );
}
