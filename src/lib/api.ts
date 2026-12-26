import type {
  DiscoveryResponse,
  HealthResponse,
  HomeFeedResponse,
  VideoDetailResponse,
} from '../types';

async function fetchJson<T>(url: string, signal?: AbortSignal): Promise<T> {
  const res = await fetch(url, {
    headers: { Accept: 'application/json' },
    signal,
  });
  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const body = (await res.json()) as { error?: string; notice?: string };
      message = body.notice || body.error || message;
    } catch {
      // ignore json parse error
    }
    throw new Error(message);
  }
  return (await res.json()) as T;
}

export function getHomeFeed(refresh = false, signal?: AbortSignal): Promise<HomeFeedResponse> {
  const qs = refresh ? '?refresh=1' : '';
  return fetchJson<HomeFeedResponse>(`/api/videos/home${qs}`, signal);
}

export interface DiscoverParams {
  category?: string;
  q?: string;
  order?: 'relevance' | 'date' | 'viewCount';
  duration?: 'any' | 'short' | 'medium' | 'long';
  shorts?: boolean;
  refresh?: boolean;
}

export function discoverVideos(
  params: DiscoverParams,
  signal?: AbortSignal
): Promise<DiscoveryResponse> {
  const qs = new URLSearchParams();
  if (params.category) qs.set('category', params.category);
  if (params.q) qs.set('q', params.q);
  if (params.order) qs.set('order', params.order);
  if (params.duration) qs.set('duration', params.duration);
  if (params.shorts) qs.set('shorts', '1');
  if (params.refresh) qs.set('refresh', '1');
  return fetchJson<DiscoveryResponse>(`/api/videos/discover?${qs.toString()}`, signal);
}

export function getVideoDetail(
  videoId: string,
  category?: string,
  signal?: AbortSignal
): Promise<VideoDetailResponse> {
  const qs = new URLSearchParams({ id: videoId });
  if (category) qs.set('category', category);
  return fetchJson<VideoDetailResponse>(`/api/videos/detail?${qs.toString()}`, signal);
}

export function getApiHealth(signal?: AbortSignal): Promise<HealthResponse> {
  return fetchJson<HealthResponse>('/api/health', signal);
}
