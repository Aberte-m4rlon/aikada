export type VideoProvider = 'peertube' | 'odysee' | 'dailymotion' | 'pixabay' | 'pexels' | 'youtube';
export type VideoProviderName = 'PeerTube' | 'Odysee' | 'Dailymotion' | 'Pixabay' | 'Pexels' | 'YouTube';
export type VideoOrientation = 'vertical' | 'horizontal' | 'square';

export interface VideoAttribution {
  text: string;
  url: string;
  creatorName: string;
  creatorUrl?: string;
  providerName: VideoProviderName;
  providerUrl: string;
}

export interface VideoItem {
  id: string;
  provider?: VideoProvider;
  providerName?: VideoProviderName;
  providerId?: string;
  title: string;
  description: string;
  thumbnail: string;
  thumbnailHigh: string;
  videoUrl?: string;
  playerUrl?: string;
  hlsUrl?: string | null;
  embedUrl?: string | null;
  canonicalUrl?: string;
  channelId: string;
  channelTitle: string;
  creatorUrl?: string;
  publishedAt: string | null;
  durationIso: string;
  duration: string;
  durationSeconds: number;
  viewCount: number | null;
  likeCount: number | null;
  categorySlug: string;
  categoryName: string;
  orientation?: VideoOrientation;
  width?: number | null;
  height?: number | null;
  embeddable: boolean;
  privacyStatus: string;
  ageRestricted: boolean;
  isShort: boolean;
  aiVerified?: boolean;
  aiLabel?: string;
  relevanceScore?: number;
  episodeNumber?: number | null;
  episodeCount?: number | null;
  seriesKey?: string | null;
  attribution?: VideoAttribution;
  source: VideoProviderName | string;
  youtubeUrl: string;
  badgeText?: string;
}

export interface ProviderStatusEntry {
  provider: VideoProvider;
  name: VideoProviderName;
  configured: boolean;
  state: 'ok' | 'cached' | 'unconfigured' | 'rate_limited' | 'error';
  message?: string;
  returnedCount: number;
  rejectedCount: number;
}

export interface ProviderStatusMap {
  peertube: ProviderStatusEntry;
  odysee: ProviderStatusEntry;
  pixabay: ProviderStatusEntry;
  dailymotion: ProviderStatusEntry;
  pexels: ProviderStatusEntry;
}

export interface CategoryConfig {
  id?: string;
  slug: string;
  name: string;
  search_query: string;
  icon: string;
  description: string;
  is_active: boolean;
  is_shorts: boolean;
  sort_order: number;
}

export interface FeaturedRecord {
  id: string;
  video_id: string;
  video_data: VideoItem;
  badge_text: string;
  sort_order: number;
  is_active: boolean;
}

export interface AppSettings {
  site_name: string;
  tagline: string;
  cache_ttl_hours: number;
  region_code: string;
  safe_search: 'none' | 'moderate' | 'strict';
  max_results_per_category: number;
  featured_mode: 'auto_plus_pinned' | 'pinned_only' | 'auto_only';
}

export interface HomeFeedSection {
  category: CategoryConfig;
  videos: VideoItem[];
  cached: boolean;
  stale: boolean;
  fetchedAt: string | null;
  filteredOutCount?: number;
  errorCode?: string;
  notice?: string;
}

export interface HomeFeedResponse {
  settings: AppSettings;
  categories: CategoryConfig[];
  featured: VideoItem[];
  trending?: VideoItem[];
  popularThisWeek?: VideoItem[];
  newReleases?: VideoItem[];
  recentlyAdded?: VideoItem[];
  sections: HomeFeedSection[];
  latestEpisodes: VideoItem[];
  miniMovies: VideoItem[];
  shorts: VideoItem[];
  latest: VideoItem[];
  providerStatus: ProviderStatusMap;
  filteredOutTotal?: number;
  notice?: string;
  quotaExceeded: boolean;
  youtubeConfigured?: boolean;
  fetchedAt: string;
}

export interface DiscoveryResponse {
  videos: VideoItem[];
  query: string;
  category: CategoryConfig | null;
  cached: boolean;
  stale: boolean;
  fetchedAt: string | null;
  page: number;
  hasMore: boolean;
  nextPageToken?: string | null;
  totalFilteredOut: number;
  providerStatus: ProviderStatusMap;
  emptyReason?: string;
  errorCode?: string;
  notice?: string;
  quotaExceeded: boolean;
  youtubeConfigured?: boolean;
}

export interface VideoVerificationInfo {
  accepted: boolean;
  score: number;
  aiVerified: boolean;
  aiLabel: string;
  reason: string;
  embeddable: boolean;
  ageRestricted: boolean;
  privacyStatus: string;
}

export interface VideoDetailResponse {
  video: VideoItem | null;
  episodes: VideoItem[];
  related: VideoItem[];
  verification?: VideoVerificationInfo;
  cached: boolean;
  stale: boolean;
  errorCode?: string;
  notice?: string;
}

export interface HealthResponse {
  ok: boolean;
  service: string;
  youtubeConfigured?: boolean;
  supabaseConfigured: boolean;
  relevanceEngine?: string;
  providers?: {
    peertube: boolean;
    odysee: boolean;
    pixabay: boolean;
    dailymotion: boolean;
    pexels: boolean;
  };
  timestamp: string;
}

export interface UserProfile {
  id: string;
  username: string | null;
  display_name: string | null;
  avatar_url: string | null;
  role: 'user' | 'admin';
  created_at: string;
  updated_at?: string;
}

export interface UserPreferences {
  preferred_categories: string[];
  autoplay_next: boolean;
  prefer_shorts_muted: boolean;
  region_code: string;
}

export interface HistoryEntry {
  videoId: string;
  video: VideoItem;
  progressSeconds: number;
  durationSeconds: number;
  lastWatchedAt: string;
}

export interface FavoriteEntry {
  videoId: string;
  video: VideoItem;
  createdAt: string;
}

export interface LikeEntry {
  videoId: string;
  video: VideoItem;
  createdAt: string;
}

export interface FollowEntry {
  creatorKey: string;
  creatorName: string;
  sampleVideo?: VideoItem | null;
  createdAt: string;
}

export interface CommentEntry {
  id: string;
  videoId: string;
  userId?: string | null;
  authorName: string;
  body: string;
  likesCount: number;
  createdAt: string;
  localOnly?: boolean;
}

export type NotificationCategory = 'system' | 'episode' | 'follow' | 'activity';

export interface NotificationEntry {
  id: string;
  category: NotificationCategory;
  title: string;
  body: string;
  videoData?: VideoItem | null;
  isRead: boolean;
  createdAt: string;
  dedupeKey?: string;
}

export type AuthMode = 'signin' | 'signup' | 'forgot';

export type AppView =
  | 'home'
  | 'discover'
  | 'details'
  | 'player'
  | 'inbox'
  | 'profile'
  | 'library'
  | 'auth'
  | 'admin';
