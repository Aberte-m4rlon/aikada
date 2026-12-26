export interface VideoItem {
  id: string;
  title: string;
  description: string;
  thumbnail: string;
  thumbnailHigh: string;
  channelId: string;
  channelTitle: string;
  publishedAt: string;
  durationIso: string;
  duration: string;
  durationSeconds: number;
  viewCount: number | null;
  likeCount: number | null;
  categorySlug: string;
  categoryName: string;
  embeddable: boolean;
  privacyStatus: string;
  ageRestricted: boolean;
  isShort: boolean;
  source: 'YouTube';
  youtubeUrl: string;
  badgeText?: string;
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

export interface CachedSectionResult {
  videos: VideoItem[];
  cached: boolean;
  stale: boolean;
  fetchedAt: string | null;
  errorCode?: string;
  notice?: string;
}

export interface HomeFeedSection {
  category: CategoryConfig;
  videos: VideoItem[];
  cached: boolean;
  stale: boolean;
  fetchedAt: string | null;
  errorCode?: string;
  notice?: string;
}

export interface HomeFeedResponse {
  settings: AppSettings;
  categories: CategoryConfig[];
  featured: VideoItem[];
  sections: HomeFeedSection[];
  latest: VideoItem[];
  shorts: VideoItem[];
  notice?: string;
  quotaExceeded: boolean;
  youtubeConfigured: boolean;
  fetchedAt: string;
}

export interface DiscoveryResponse {
  videos: VideoItem[];
  query: string;
  category: CategoryConfig | null;
  cached: boolean;
  stale: boolean;
  fetchedAt: string | null;
  errorCode?: string;
  notice?: string;
  quotaExceeded: boolean;
  youtubeConfigured: boolean;
}

export interface VideoDetailResponse {
  video: VideoItem | null;
  related: VideoItem[];
  cached: boolean;
  stale: boolean;
  errorCode?: string;
  notice?: string;
}
