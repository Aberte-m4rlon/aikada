import type {
  DiscoveryResponse,
  HealthResponse,
  HomeFeedResponse,
  VideoDetailResponse,
  VideoProvider,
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
      // ignore parse failure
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
  provider?: 'all' | VideoProvider;
  orientation?: 'all' | 'vertical' | 'horizontal';
  order?: 'relevance' | 'date' | 'viewCount';
  duration?: 'any' | 'short' | 'medium' | 'long';
  shorts?: boolean;
  page?: number;
  pageToken?: string;
  refresh?: boolean;
}

export function discoverVideos(
  params: DiscoverParams,
  signal?: AbortSignal
): Promise<DiscoveryResponse> {
  const qs = new URLSearchParams();
  if (params.category) qs.set('category', params.category);
  if (params.q) qs.set('q', params.q);
  if (params.provider && params.provider !== 'all') qs.set('provider', params.provider);
  if (params.orientation && params.orientation !== 'all') qs.set('orientation', params.orientation);
  if (params.order) qs.set('order', params.order);
  if (params.duration) qs.set('duration', params.duration);
  if (params.shorts) qs.set('shorts', '1');
  if (params.page && params.page > 1) qs.set('page', String(params.page));
  if (params.pageToken) qs.set('pageToken', params.pageToken);
  if (params.refresh) qs.set('refresh', '1');
  return fetchJson<DiscoveryResponse>(`/api/videos/discover?${qs.toString()}`, signal);
}

export function getVideoDetail(
  videoId: string,
  category?: string,
  provider?: VideoProvider,
  signal?: AbortSignal,
  verify?: boolean
): Promise<VideoDetailResponse> {
  const qs = new URLSearchParams({ id: videoId });
  if (category) qs.set('category', category);
  if (provider) qs.set('provider', provider);
  if (verify) qs.set('verify', '1');
  return fetchJson<VideoDetailResponse>(`/api/videos/detail?${qs.toString()}`, signal);
}

export function getApiHealth(signal?: AbortSignal): Promise<HealthResponse> {
  return fetchJson<HealthResponse>('/api/health', signal);
}
