import { useEffect, useRef } from 'react';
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

  useEffect(() => {
    const el = htmlVideoRef.current;
    if (!el || provider === 'youtube') return;
    if (startSeconds > 3) {
      const seekOnMeta = () => {
        try {
          el.currentTime = startSeconds;
        } catch {
          // ignore seek errors before buffered
        }
      };
      el.addEventListener('loadedmetadata', seekOnMeta, { once: true });
      return () => el.removeEventListener('loadedmetadata', seekOnMeta);
    }
  }, [provider, startSeconds, video.id]);

  // YouTube MUST exclusively use the official YouTube IFrame Player API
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

  // Direct HTML5 MP4 player for Pexels / Pixabay with fullscreen & attribution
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
        controls
        playsInline
        autoPlay={autoplay}
        muted={muted}
        onTimeUpdate={(e) => {
          const el = e.currentTarget;
          if (el.currentTime > 1 && Math.floor(el.currentTime) % 4 === 0) {
            onProgress?.(el.currentTime, el.duration || video.durationSeconds || 0);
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
          className="absolute top-3 right-3 z-10 p-2 rounded-full bg-black/55 hover:bg-black/80 text-white border border-white/15 backdrop-blur-md transition cursor-pointer"
        >
          <Maximize2 className="w-4 h-4" />
        </button>
      )}
    </div>
  );
}
