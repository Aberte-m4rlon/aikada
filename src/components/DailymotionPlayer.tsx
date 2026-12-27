import { useEffect, useId, useRef, useState } from 'react';
import { AlertTriangle, ExternalLink } from 'lucide-react';
import type { VideoItem } from '../types';
import type { PlaybackStateSnapshot } from './YouTubePlayer';

export interface UnifiedPlayerControl {
  play: () => void;
  pause: () => void;
  seek: (seconds: number) => void;
  setMute: (muted: boolean) => void;
  toggleCaptions?: () => boolean;
}

interface DailymotionSdkPlayer {
  play: () => void;
  pause: () => void;
  seek: (time: number) => void;
  setMute: (muted: boolean) => void;
  on: (event: string, cb: (state?: DailymotionEventState) => void) => void;
  destroy?: () => void;
}

interface DailymotionEventState {
  videoTime?: number;
  videoDuration?: number;
  playerIsMuted?: boolean;
  playerIsPlaying?: boolean;
  error?: { message?: string };
}

interface DailymotionGlobal {
  events: {
    PLAY: string;
    PAUSE: string;
    VIDEO_TIMECHANGE: string;
    VIDEO_END: string;
    ERROR: string;
  };
  createPlayer: (
    elementId: string,
    config: {
      video: string;
      params?: {
        startTime?: number;
        mute?: boolean;
      };
    }
  ) => Promise<DailymotionSdkPlayer>;
}

declare global {
  interface Window {
    dailymotion?: DailymotionGlobal;
  }
}

const dmSdkPromises = new Map<string, Promise<DailymotionGlobal | null>>();

function extractPlayerId(embedUrl?: string | null): string | null {
  if (!embedUrl) return null;
  const m = embedUrl.match(/\/player\/([a-z0-9_-]+)\.html/i);
  return m ? m[1] : null;
}

function loadDailymotionSdk(playerId: string): Promise<DailymotionGlobal | null> {
  if (typeof window === 'undefined') return Promise.resolve(null);
  if (window.dailymotion) return Promise.resolve(window.dailymotion);
  const existingPromise = dmSdkPromises.get(playerId);
  if (existingPromise) return existingPromise;

  const src = `https://geo.dailymotion.com/libs/player/${encodeURIComponent(playerId)}.js`;
  const promise = new Promise<DailymotionGlobal | null>((resolve) => {
    const timeout = window.setTimeout(() => resolve(window.dailymotion || null), 4500);
    const existing = document.querySelector<HTMLScriptElement>(`script[src="${src}"]`);
    if (existing) {
      existing.addEventListener('load', () => {
        window.clearTimeout(timeout);
        resolve(window.dailymotion || null);
      });
      existing.addEventListener('error', () => {
        window.clearTimeout(timeout);
        resolve(null);
      });
      return;
    }

    const script = document.createElement('script');
    script.src = src;
    script.async = true;
    script.onload = () => {
      window.clearTimeout(timeout);
      resolve(window.dailymotion || null);
    };
    script.onerror = () => {
      window.clearTimeout(timeout);
      resolve(null);
    };
    document.head.appendChild(script);
  });

  dmSdkPromises.set(playerId, promise);
  return promise;
}

interface DailymotionPlayerProps {
  video: VideoItem;
  startSeconds?: number;
  autoplay?: boolean;
  muted?: boolean;
  vertical?: boolean;
  onProgress?: (seconds: number, duration: number) => void;
  onEnded?: () => void;
  onPlaybackState?: (state: PlaybackStateSnapshot) => void;
  onErrorState?: (hasError: boolean) => void;
  playerControlOut?: (ctrl: UnifiedPlayerControl | null) => void;
}

export function DailymotionPlayer({
  video,
  startSeconds = 0,
  autoplay = true,
  muted = false,
  vertical = false,
  onProgress,
  onEnded,
  onPlaybackState,
  onErrorState,
  playerControlOut,
}: DailymotionPlayerProps) {
  const reactId = useId();
  const containerId = `dm-player-${reactId.replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const videoId = video.providerId || video.id.replace(/^dailymotion:/i, '');

  const [useIframeFallback, setUseIframeFallback] = useState(false);
  const [hasError, setHasError] = useState(false);

  const playerRef = useRef<DailymotionSdkPlayer | null>(null);
  const mutedRef = useRef(muted);
  const lastProgressSentRef = useRef(0);
  const onProgressRef = useRef(onProgress);
  const onEndedRef = useRef(onEnded);
  const onPlaybackStateRef = useRef(onPlaybackState);
  const onErrorStateRef = useRef(onErrorState);
  const playerControlOutRef = useRef(playerControlOut);

  mutedRef.current = muted;
  onProgressRef.current = onProgress;
  onEndedRef.current = onEnded;
  onPlaybackStateRef.current = onPlaybackState;
  onErrorStateRef.current = onErrorState;
  playerControlOutRef.current = playerControlOut;

  const playerId = extractPlayerId(video.embedUrl || video.playerUrl);

  useEffect(() => {
    setUseIframeFallback(false);
    setHasError(!playerId);
    lastProgressSentRef.current = 0;

    if (!playerId) {
      onErrorStateRef.current?.(true);
      onPlaybackStateRef.current?.({
        ready: false,
        playing: false,
        currentTime: 0,
        duration: video.durationSeconds || 0,
        captionsOn: false,
        muted: mutedRef.current,
      });
      playerControlOutRef.current?.(null);
      return;
    }

    let cancelled = false;
    let readyTimeout: number | null = null;
    let created: DailymotionSdkPlayer | null = null;

    const emitFallbackState = () => {
      onPlaybackStateRef.current?.({
        ready: false,
        playing: false,
        currentTime: 0,
        duration: video.durationSeconds || 0,
        captionsOn: false,
        muted: mutedRef.current,
      });
      playerControlOutRef.current?.(null);
    };

    loadDailymotionSdk(playerId).then((dm) => {
      if (cancelled) return;
      if (!dm || !document.getElementById(containerId)) {
        setUseIframeFallback(true);
        emitFallbackState();
        return;
      }

      readyTimeout = window.setTimeout(() => {
        if (!cancelled && !created) {
          setUseIframeFallback(true);
          emitFallbackState();
        }
      }, 4500);

      dm.createPlayer(containerId, {
        video: videoId,
        params: {
          startTime: startSeconds > 3 ? Math.floor(startSeconds) : 0,
          mute: mutedRef.current,
        },
      })
        .then((player) => {
          if (readyTimeout !== null) window.clearTimeout(readyTimeout);
          if (cancelled) {
            try {
              player.destroy?.();
            } catch {
              // ignore
            }
            return;
          }

          created = player;
          playerRef.current = player;

          const control: UnifiedPlayerControl = {
            play: () => {
              try {
                player.play();
              } catch {
                // ignore
              }
            },
            pause: () => {
              try {
                player.pause();
              } catch {
                // ignore
              }
            },
            seek: (sec: number) => {
              try {
                player.seek(Math.max(0, sec));
              } catch {
                // ignore
              }
            },
            setMute: (m: boolean) => {
              try {
                player.setMute(m);
              } catch {
                // ignore
              }
            },
          };
          playerControlOutRef.current?.(control);

          const syncState = (playing: boolean, time = 0, dur = video.durationSeconds || 0, isMuted = mutedRef.current) => {
            onPlaybackStateRef.current?.({
              ready: true,
              playing,
              currentTime: time,
              duration: dur,
              captionsOn: false,
              muted: isMuted,
            });
          };

          syncState(autoplay, startSeconds > 3 ? startSeconds : 0, video.durationSeconds || 0, mutedRef.current);
          if (!autoplay) {
            try {
              player.pause();
            } catch {
              // ignore
            }
          }

          player.on(dm.events.PLAY, (st) => {
            syncState(
              true,
              st?.videoTime ?? 0,
              st?.videoDuration ?? video.durationSeconds ?? 0,
              st?.playerIsMuted ?? mutedRef.current
            );
          });
          player.on(dm.events.PAUSE, (st) => {
            syncState(
              false,
              st?.videoTime ?? 0,
              st?.videoDuration ?? video.durationSeconds ?? 0,
              st?.playerIsMuted ?? mutedRef.current
            );
          });
          player.on(dm.events.VIDEO_TIMECHANGE, (st) => {
            const cur = st?.videoTime ?? 0;
            const dur = st?.videoDuration ?? video.durationSeconds ?? 0;
            syncState(
              st?.playerIsPlaying ?? true,
              cur,
              dur,
              st?.playerIsMuted ?? mutedRef.current
            );
            if (cur > 1 && Math.abs(cur - lastProgressSentRef.current) >= 4) {
              lastProgressSentRef.current = cur;
              onProgressRef.current?.(cur, dur);
            }
          });
          player.on(dm.events.VIDEO_END, () => {
            onEndedRef.current?.();
          });
          player.on(dm.events.ERROR, () => {
            setHasError(true);
            onErrorStateRef.current?.(true);
          });
        })
        .catch(() => {
          if (readyTimeout !== null) window.clearTimeout(readyTimeout);
          if (!cancelled) {
            setUseIframeFallback(true);
            emitFallbackState();
          }
        });
    });

    return () => {
      cancelled = true;
      if (readyTimeout !== null) window.clearTimeout(readyTimeout);
      playerControlOutRef.current?.(null);
      if (playerRef.current) {
        try {
          playerRef.current.destroy?.();
        } catch {
          // ignore
        }
        playerRef.current = null;
      }
    };
  }, [autoplay, containerId, playerId, startSeconds, video.durationSeconds, videoId]);

  useEffect(() => {
    if (!playerRef.current) return;
    try {
      playerRef.current.setMute(muted);
    } catch {
      // ignore
    }
  }, [muted]);

  const canonicalUrl =
    video.canonicalUrl || `https://www.dailymotion.com/video/${encodeURIComponent(videoId)}`;

  if (hasError || !playerId) {
    return (
      <div
        key="dm-error"
        className={`relative w-full overflow-hidden bg-zinc-950 flex flex-col items-center justify-center p-6 text-center gap-3 ${
          vertical ? 'h-full' : 'aspect-video rounded-2xl'
        }`}
      >
        <AlertTriangle className="w-8 h-8 text-amber-400" />
        <p className="font-display font-bold text-sm text-white">
          {!playerId ? 'Dailymotion Player ID required' : 'Playback unavailable'}
        </p>
        <a
          href={canonicalUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white/10 hover:bg-white/20 text-xs font-bold text-white transition"
        >
          Watch on Dailymotion <ExternalLink className="w-3.5 h-3.5" />
        </a>
      </div>
    );
  }

  if (useIframeFallback) {
    const startParam = startSeconds > 3 ? `&startTime=${Math.floor(startSeconds)}` : '';
    const iframeSrc = `https://geo.dailymotion.com/player/${encodeURIComponent(playerId)}.html?video=${encodeURIComponent(videoId)}${startParam}`;
    return (
      <div
        key="dm-iframe"
        className={`relative w-full overflow-hidden bg-black ${
          vertical ? 'h-full' : 'aspect-video rounded-2xl'
        }`}
      >
        <iframe
          src={iframeSrc}
          title={video.title}
          allow="autoplay; fullscreen; picture-in-picture; web-share"
          allowFullScreen
          className="w-full h-full border-0"
        />
      </div>
    );
  }

  return (
    <div
      key="dm-sdk"
      className={`relative w-full overflow-hidden bg-black ${
        vertical ? 'h-full' : 'aspect-video rounded-2xl'
      }`}
    >
      <div id={containerId} className="w-full h-full" />
    </div>
  );
}
