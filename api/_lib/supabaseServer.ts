import type { AppSettings, CategoryConfig, FeaturedRecord, VideoItem } from './types.js';

export const DEFAULT_SETTINGS: AppSettings = {
  site_name: 'AIKADA',
  tagline: 'AI Stories. Endless Entertainment.',
  cache_ttl_hours: 6,
  region_code: 'PH',
  safe_search: 'moderate',
  max_results_per_category: 12,
  featured_mode: 'auto_plus_pinned',
};

export const FALLBACK_CATEGORIES: CategoryConfig[] = [
  {
    slug: 'trending-dramas',
    name: 'Trending AI Dramas',
    search_query: '"AI generated drama" OR "AI Filipino drama" OR "Pinoy AI drama"',
    icon: 'flame',
    description: 'Most-watched verified AI-generated dramas and viral stories.',
    is_active: true,
    is_shorts: false,
    sort_order: 1,
  },
  {
    slug: 'pinoy-drama',
    name: 'Popular Pinoy Dramas',
    search_query: '"AI Filipino drama" OR "AI Pinoy story" OR "Tagalog AI drama"',
    icon: 'clapperboard',
    description: 'Heartfelt Tagalog and Filipino AI story dramas.',
    is_active: true,
    is_shorts: false,
    sort_order: 2,
  },
  {
    slug: 'ai-romance',
    name: 'AI Romance',
    search_query: '"AI love story" OR "AI romance drama" OR "Pinoy AI love story"',
    icon: 'heart',
    description: 'Emotional AI romance dramas and love stories.',
    is_active: true,
    is_shorts: false,
    sort_order: 3,
  },
  {
    slug: 'ai-revenge',
    name: 'AI Revenge',
    search_query: '"AI revenge story" OR "AI revenge drama" OR "Pinoy AI revenge"',
    icon: 'swords',
    description: 'High-stakes karma, betrayal, and comeback AI dramas.',
    is_active: true,
    is_shorts: false,
    sort_order: 4,
  },
  {
    slug: 'ai-horror',
    name: 'AI Horror Dramas',
    search_query: '"AI horror story" OR "AI horror drama" OR "Tagalog AI horror story"',
    icon: 'ghost',
    description: 'Chilling paranormal tales and AI horror dramas.',
    is_active: true,
    is_shorts: false,
    sort_order: 5,
  },
  {
    slug: 'ai-family',
    name: 'AI Family Stories',
    search_query: '"AI family drama" OR "AI Filipino family story" OR "Tagalog AI family drama"',
    icon: 'users',
    description: 'Touching family sacrifices, secrets, and moral AI stories.',
    is_active: true,
    is_shorts: false,
    sort_order: 6,
  },
  {
    slug: 'ai-school',
    name: 'AI School Dramas',
    search_query: '"AI school drama" OR "Pinoy AI school story" OR "AI high school drama"',
    icon: 'graduation-cap',
    description: 'Campus rivalries, friendships, and AI school dramas.',
    is_active: true,
    is_shorts: false,
    sort_order: 7,
  },
  {
    slug: 'roblox-drama',
    name: 'Roblox AI Stories',
    search_query: '"Roblox Tagalog story" OR "Roblox Pinoy drama" OR "Roblox AI story drama"',
    icon: 'gamepad-2',
    description: 'Roblox-styled Pinoy and Tagalog story dramas.',
    is_active: true,
    is_shorts: false,
    sort_order: 8,
  },
  {
    slug: 'ai-mini-movies',
    name: 'AI Mini Movies',
    search_query: '"AI short movie" OR "AI animated drama" OR "AI drama full movie"',
    icon: 'film',
    description: 'Full-length cinematic AI short films and mini movies.',
    is_active: true,
    is_shorts: false,
    sort_order: 9,
  },
  {
    slug: 'shorts',
    name: 'AI Reels & Shorts',
    search_query: 'Pinoy AI drama shorts OR AI story shorts',
    icon: 'zap',
    description: 'Vertical 9:16 AI drama reels built for swiping.',
    is_active: true,
    is_shorts: true,
    sort_order: 10,
  },
];

function getSupabaseEnv() {
  const url = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').replace(/\/+$/, '');
  const key =
    process.env.SUPABASE_PUBLISHABLE_KEY ||
    process.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
    process.env.SUPABASE_ANON_KEY ||
    '';
  const cacheSecret = process.env.CACHE_WRITE_SECRET || '';
  return { url, key, cacheSecret };
}

export function isSupabaseConfigured(): boolean {
  const { url, key } = getSupabaseEnv();
  return Boolean(url && key);
}

async function supabaseRest<T>(path: string, init: RequestInit = {}): Promise<T | null> {
  const { url, key } = getSupabaseEnv();
  if (!url || !key) return null;

  try {
    const res = await fetch(`${url}${path}`, {
      ...init,
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
        'Content-Type': 'application/json',
        ...(init.headers || {}),
      },
    });
    if (!res.ok) return null;
    if (res.status === 204) return null;
    const text = await res.text();
    return text ? (JSON.parse(text) as T) : null;
  } catch {
    return null;
  }
}

export async function getActiveCategories(): Promise<CategoryConfig[]> {
  const rows = await supabaseRest<CategoryConfig[]>(
    '/rest/v1/categories?is_active=eq.true&order=sort_order.asc,name.asc&select=id,slug,name,search_query,icon,description,is_active,is_shorts,sort_order'
  );
  if (!rows || rows.length === 0) return FALLBACK_CATEGORIES;
  return rows;
}

export async function getFeaturedVideos(): Promise<FeaturedRecord[]> {
  const rows = await supabaseRest<FeaturedRecord[]>(
    '/rest/v1/featured_videos?is_active=eq.true&order=sort_order.asc,created_at.desc&select=id,video_id,video_data,badge_text,sort_order,is_active'
  );
  return rows || [];
}

export async function getAppSettings(): Promise<AppSettings> {
  const rows = await supabaseRest<Array<{ key: string; value: unknown }>>(
    '/rest/v1/app_settings?select=key,value'
  );
  if (!rows || rows.length === 0) return DEFAULT_SETTINGS;

  const map = new Map<string, unknown>();
  for (const row of rows) map.set(row.key, row.value);

  const safeSearchRaw = map.get('safe_search');
  const safeSearch =
    safeSearchRaw === 'none' || safeSearchRaw === 'strict' || safeSearchRaw === 'moderate'
      ? safeSearchRaw
      : DEFAULT_SETTINGS.safe_search;

  const featuredModeRaw = map.get('featured_mode');
  const featuredMode =
    featuredModeRaw === 'pinned_only' ||
    featuredModeRaw === 'auto_only' ||
    featuredModeRaw === 'auto_plus_pinned'
      ? featuredModeRaw
      : DEFAULT_SETTINGS.featured_mode;

  return {
    site_name:
      typeof map.get('site_name') === 'string'
        ? (map.get('site_name') as string)
        : DEFAULT_SETTINGS.site_name,
    tagline:
      typeof map.get('tagline') === 'string'
        ? (map.get('tagline') as string)
        : DEFAULT_SETTINGS.tagline,
    cache_ttl_hours: Math.max(
      1,
      Math.min(72, Number(map.get('cache_ttl_hours')) || DEFAULT_SETTINGS.cache_ttl_hours)
    ),
    region_code:
      typeof map.get('region_code') === 'string' && map.get('region_code') !== ''
        ? (map.get('region_code') as string).toUpperCase().slice(0, 2)
        : DEFAULT_SETTINGS.region_code,
    safe_search: safeSearch,
    max_results_per_category: Math.max(
      4,
      Math.min(
        24,
        Number(map.get('max_results_per_category')) || DEFAULT_SETTINGS.max_results_per_category
      )
    ),
    featured_mode: featuredMode,
  };
}

export interface CacheEntry {
  payload: VideoItem[];
  fetchedAt: string;
  expiresAt: string;
  isExpired: boolean;
}

export async function readSupabaseCache(cacheKey: string): Promise<CacheEntry | null> {
  const encoded = encodeURIComponent(cacheKey);
  const rows = await supabaseRest<
    Array<{ payload: VideoItem[]; fetched_at: string; expires_at: string }>
  >(`/rest/v1/youtube_cache?cache_key=eq.${encoded}&select=payload,fetched_at,expires_at&limit=1`);

  if (!rows || rows.length === 0) return null;
  const row = rows[0];
  if (!Array.isArray(row.payload)) return null;
  const isExpired = new Date(row.expires_at).getTime() <= Date.now();
  return {
    payload: row.payload,
    fetchedAt: row.fetched_at,
    expiresAt: row.expires_at,
    isExpired,
  };
}

export async function writeSupabaseCache(
  cacheKey: string,
  payload: VideoItem[],
  ttlSeconds: number
): Promise<boolean> {
  const { url, key, cacheSecret } = getSupabaseEnv();
  if (!url || !key || !cacheSecret) return false;

  try {
    const res = await fetch(`${url}/rest/v1/rpc/upsert_youtube_cache`, {
      method: 'POST',
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        p_cache_key: cacheKey,
        p_payload: payload,
        p_ttl_seconds: ttlSeconds,
        p_secret: cacheSecret,
      }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function readRecentCachedVideos(limit = 40): Promise<VideoItem[]> {
  const rows = await supabaseRest<Array<{ payload: VideoItem[] }>>(
    '/rest/v1/youtube_cache?cache_key=like.v2:*&order=fetched_at.desc&select=payload&limit=12'
  );
  if (!rows) return [];
  const seen = new Set<string>();
  const items: VideoItem[] = [];
  for (const row of rows) {
    if (!Array.isArray(row.payload)) continue;
    for (const v of row.payload) {
      if (v?.id && !seen.has(v.id)) {
        seen.add(v.id);
        items.push(v);
        if (items.length >= limit) return items;
      }
    }
  }
  return items;
}
