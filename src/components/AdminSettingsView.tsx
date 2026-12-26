import { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  CheckCircle2,
  Database,
  Loader2,
  Lock,
  Plus,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Trash2,
  Youtube,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { getApiHealth, getVideoDetail } from '../lib/api';
import { extractYouTubeVideoId } from '../lib/format';
import { supabase } from '../lib/supabase';
import type {
  AppSettings,
  CategoryConfig,
  FeaturedRecord,
  HealthResponse,
  VideoItem,
} from '../types';

interface AdminSettingsViewProps {
  onConfigChanged: () => void;
  discoveredPool: VideoItem[];
}

interface CacheStats {
  total_entries: number;
  fresh_entries: number;
  expired_entries: number;
  latest_fetch: string | null;
}

export function AdminSettingsView({ onConfigChanged, discoveredPool }: AdminSettingsViewProps) {
  const { user, isAdmin, hasAnyAdmin, claimInitialAdmin, setAuthDialogOpen, pushToast } = useApp();

  const [tab, setTab] = useState<'categories' | 'featured' | 'settings' | 'health'>('categories');
  const [categories, setCategories] = useState<CategoryConfig[]>([]);
  const [featured, setFeatured] = useState<FeaturedRecord[]>([]);
  const [settings, setSettings] = useState<AppSettings>({
    site_name: 'AIKADA',
    tagline: 'AI Stories. Endless Entertainment.',
    cache_ttl_hours: 6,
    region_code: 'PH',
    safe_search: 'moderate',
    max_results_per_category: 12,
    featured_mode: 'auto_plus_pinned',
  });
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [cacheStats, setCacheStats] = useState<CacheStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  // Add category form
  const [newCatName, setNewCatName] = useState('');
  const [newCatSlug, setNewCatSlug] = useState('');
  const [newCatQuery, setNewCatQuery] = useState('');
  const [newCatIcon, setNewCatIcon] = useState('sparkles');
  const [newCatShorts, setNewCatShorts] = useState(false);

  // Add featured video by YouTube URL/ID
  const [featInput, setFeatInput] = useState('');
  const [featBadge, setFeatBadge] = useState('Featured AI Story');

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [h] = await Promise.all([getApiHealth().catch(() => null)]);
      if (h) setHealth(h);

      if (supabase) {
        const [{ data: cats }, { data: feats }, { data: sets }, { data: stats }] =
          await Promise.all([
            supabase
              .from('categories')
              .select('id,slug,name,search_query,icon,description,is_active,is_shorts,sort_order')
              .order('sort_order', { ascending: true }),
            supabase
              .from('featured_videos')
              .select('id,video_id,video_data,badge_text,sort_order,is_active')
              .order('sort_order', { ascending: true }),
            supabase.from('app_settings').select('key,value'),
            supabase.rpc('get_cache_stats'),
          ]);

        if (cats) setCategories(cats as CategoryConfig[]);
        if (feats) setFeatured(feats as FeaturedRecord[]);
        if (stats) setCacheStats(stats as CacheStats);
        if (sets) {
          const map = new Map<string, unknown>();
          for (const row of sets as Array<{ key: string; value: unknown }>) {
            map.set(row.key, row.value);
          }
          setSettings({
            site_name: String(map.get('site_name') || 'AIKADA'),
            tagline: String(map.get('tagline') || 'AI Stories. Endless Entertainment.'),
            cache_ttl_hours: Number(map.get('cache_ttl_hours')) || 6,
            region_code: String(map.get('region_code') || 'PH'),
            safe_search: (map.get('safe_search') as AppSettings['safe_search']) || 'moderate',
            max_results_per_category: Number(map.get('max_results_per_category')) || 12,
            featured_mode:
              (map.get('featured_mode') as AppSettings['featured_mode']) || 'auto_plus_pinned',
          });
        }
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleClaimAdmin = async () => {
    setBusy(true);
    const res = await claimInitialAdmin();
    setBusy(false);
    if (!res.ok && res.error) pushToast(res.error, 'error');
  };

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase || !isAdmin) return;
    const slug = (newCatSlug || newCatName)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    if (!slug || !newCatName.trim() || !newCatQuery.trim()) return;

    setBusy(true);
    const { error } = await supabase.from('categories').insert({
      slug,
      name: newCatName.trim(),
      search_query: newCatQuery.trim(),
      icon: newCatIcon,
      is_shorts: newCatShorts,
      is_active: true,
      sort_order: categories.length + 1,
    });
    setBusy(false);

    if (error) {
      pushToast(error.message, 'error');
      return;
    }
    setNewCatName('');
    setNewCatSlug('');
    setNewCatQuery('');
    setNewCatShorts(false);
    pushToast('Category added!', 'success');
    await loadAll();
    onConfigChanged();
  };

  const handleUpdateCategoryQuery = async (cat: CategoryConfig, query: string) => {
    if (!supabase || !isAdmin || !cat.id) return;
    const { error } = await supabase
      .from('categories')
      .update({ search_query: query, updated_at: new Date().toISOString() })
      .eq('id', cat.id);
    if (error) pushToast(error.message, 'error');
    else {
      pushToast(`Updated "${cat.name}" search keyword`, 'success');
      onConfigChanged();
    }
  };

  const handleToggleCategory = async (cat: CategoryConfig) => {
    if (!supabase || !isAdmin || !cat.id) return;
    const { error } = await supabase
      .from('categories')
      .update({ is_active: !cat.is_active })
      .eq('id', cat.id);
    if (error) pushToast(error.message, 'error');
    else {
      await loadAll();
      onConfigChanged();
    }
  };

  const handleDeleteCategory = async (cat: CategoryConfig) => {
    if (!supabase || !isAdmin || !cat.id) return;
    const { error } = await supabase.from('categories').delete().eq('id', cat.id);
    if (error) pushToast(error.message, 'error');
    else {
      pushToast('Category deleted');
      await loadAll();
      onConfigChanged();
    }
  };

  const handlePinFeaturedById = async (videoIdRaw: string, badge: string) => {
    if (!supabase || !isAdmin) return;
    const id = extractYouTubeVideoId(videoIdRaw);
    if (!id) {
      pushToast('Please enter a valid YouTube URL or 11-character video ID.', 'error');
      return;
    }
    setBusy(true);
    try {
      const detail = await getVideoDetail(id);
      if (!detail.video) {
        pushToast('Video not found or unavailable via YouTube Data API.', 'error');
        return;
      }
      const { error } = await supabase.from('featured_videos').upsert(
        {
          video_id: detail.video.id,
          video_data: detail.video,
          badge_text: badge.trim() || 'Featured AI Story',
          sort_order: featured.length + 1,
          is_active: true,
        },
        { onConflict: 'video_id' }
      );
      if (error) pushToast(error.message, 'error');
      else {
        setFeatInput('');
        pushToast('Pinned to Hero Carousel!', 'success');
        await loadAll();
        onConfigChanged();
      }
    } catch (err) {
      pushToast((err as Error)?.message || 'Failed to look up video', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handlePinVideoObj = async (video: VideoItem) => {
    if (!supabase || !isAdmin) return;
    const { error } = await supabase.from('featured_videos').upsert(
      {
        video_id: video.id,
        video_data: video,
        badge_text: featBadge.trim() || video.categoryName || 'Featured AI Story',
        sort_order: featured.length + 1,
        is_active: true,
      },
      { onConflict: 'video_id' }
    );
    if (error) pushToast(error.message, 'error');
    else {
      pushToast(`Pinned "${video.title.slice(0, 32)}..."`, 'success');
      await loadAll();
      onConfigChanged();
    }
  };

  const handleRemoveFeatured = async (rec: FeaturedRecord) => {
    if (!supabase || !isAdmin) return;
    const { error } = await supabase.from('featured_videos').delete().eq('id', rec.id);
    if (error) pushToast(error.message, 'error');
    else {
      pushToast('Removed from featured hero');
      await loadAll();
      onConfigChanged();
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase || !isAdmin) return;
    setBusy(true);
    const entries = Object.entries(settings).map(([key, value]) => ({
      key,
      value,
      updated_at: new Date().toISOString(),
    }));
    const { error } = await supabase.from('app_settings').upsert(entries, { onConflict: 'key' });
    setBusy(false);
    if (error) pushToast(error.message, 'error');
    else {
      pushToast('Application settings saved!', 'success');
      onConfigChanged();
    }
  };

  const handleClearCache = async () => {
    if (!supabase || !isAdmin) return;
    setBusy(true);
    const { data, error } = await supabase.rpc('admin_clear_youtube_cache');
    setBusy(false);
    if (error) pushToast(error.message, 'error');
    else {
      pushToast(`Cleared ${data ?? 0} cached entries.`, 'success');
      await loadAll();
      onConfigChanged();
    }
  };

  return (
    <div className="space-y-6 max-w-5xl">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2.5 font-display font-extrabold text-2xl sm:text-3xl text-white">
            <ShieldCheck className="w-7 h-7 text-[#EC4899]" aria-hidden="true" />
            Admin Discovery Settings
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-slate-400">
            Manage YouTube search keywords, categories, featured hero videos, and cache settings.{' '}
            <strong className="text-slate-200">No video hosting or uploads.</strong>
          </p>
        </div>
        <span className="w-fit inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-500/15 border border-emerald-400/30 text-[11px] font-bold text-emerald-300">
          <Youtube className="w-3.5 h-3.5" /> API Discovery Only
        </span>
      </div>

      {/* Role / Auth Banner */}
      {!user ? (
        <div className="rounded-3xl bg-[#171D28] border border-[#8B5CF6]/30 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <Lock className="w-5 h-5 text-[#A78BFA] shrink-0 mt-0.5" />
            <div>
              <p className="font-display font-bold text-sm text-white">Sign in to edit configuration</p>
              <p className="text-xs text-slate-400 mt-0.5">
                Viewing current discovery keywords and API health in read-only mode.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setAuthDialogOpen(true)}
            className="px-5 py-2 rounded-full brand-gradient text-xs font-bold text-white cursor-pointer shrink-0"
          >
            Sign In
          </button>
        </div>
      ) : !isAdmin && !hasAnyAdmin ? (
        <div className="rounded-3xl bg-gradient-to-r from-[#8B5CF6]/20 to-[#EC4899]/15 border border-[#8B5CF6]/40 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="font-display font-bold text-sm text-white">No administrator assigned yet</p>
            <p className="text-xs text-slate-300 mt-0.5">
              Claim initial admin access for your account to manage categories, featured hero stories, and settings.
            </p>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleClaimAdmin()}
            className="px-5 py-2.5 rounded-full brand-gradient text-xs font-bold text-white brand-glow cursor-pointer shrink-0"
          >
            Claim Admin Access
          </button>
        </div>
      ) : !isAdmin ? (
        <div className="rounded-2xl bg-amber-500/12 border border-amber-400/30 p-4 text-xs text-amber-100">
          Your account has viewer permissions. Configuration changes require an administrator role.
        </div>
      ) : null}

      {/* Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
        {(
          [
            { id: 'categories', label: 'Categories & Keywords' },
            { id: 'featured', label: 'Featured Hero' },
            { id: 'settings', label: 'App Settings' },
            { id: 'health', label: 'API & Cache Health' },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`shrink-0 px-4 py-2 rounded-full text-xs sm:text-sm font-semibold transition cursor-pointer ${
              tab === t.id
                ? 'brand-gradient text-white brand-glow'
                : 'bg-[#171D28] text-slate-300 border border-white/[0.08] hover:text-white'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-16 text-slate-400 gap-2">
          <Loader2 className="w-5 h-5 animate-spin text-[#A78BFA]" /> Loading settings...
        </div>
      ) : tab === 'categories' ? (
        <div className="space-y-5">
          {isAdmin && (
            <form
              onSubmit={handleAddCategory}
              className="rounded-3xl bg-[#111622] border border-white/[0.08] p-5 space-y-3"
            >
              <h2 className="font-display font-bold text-base text-white flex items-center gap-2">
                <Plus className="w-4 h-4 text-[#A78BFA]" /> Add Discovery Category
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <input
                  type="text"
                  required
                  value={newCatName}
                  onChange={(e) => setNewCatName(e.target.value)}
                  placeholder="Category Name (e.g. Sci-Fi)"
                  className="h-10 px-3 rounded-xl bg-[#171D28] border border-white/10 text-xs sm:text-sm text-white"
                />
                <input
                  type="text"
                  value={newCatSlug}
                  onChange={(e) => setNewCatSlug(e.target.value)}
                  placeholder="Slug (optional)"
                  className="h-10 px-3 rounded-xl bg-[#171D28] border border-white/10 text-xs sm:text-sm text-white"
                />
                <input
                  type="text"
                  required
                  value={newCatQuery}
                  onChange={(e) => setNewCatQuery(e.target.value)}
                  placeholder="YouTube search query"
                  className="h-10 px-3 rounded-xl bg-[#171D28] border border-white/10 text-xs sm:text-sm text-white"
                />
                <select
                  value={newCatIcon}
                  onChange={(e) => setNewCatIcon(e.target.value)}
                  aria-label="Category icon"
                  className="h-10 px-3 rounded-xl bg-[#171D28] border border-white/10 text-xs sm:text-sm text-white"
                >
                  <option value="sparkles">Sparkles</option>
                  <option value="flame">Flame</option>
                  <option value="clapperboard">Clapperboard</option>
                  <option value="laugh">Comedy</option>
                  <option value="swords">Drama / Action</option>
                  <option value="ghost">Horror</option>
                  <option value="gamepad-2">Roblox / Gaming</option>
                  <option value="film">Movies</option>
                  <option value="zap">Shorts</option>
                </select>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={newCatShorts}
                    onChange={(e) => setNewCatShorts(e.target.checked)}
                    className="accent-[#8B5CF6]"
                  />
                  Treat as vertical Shorts feed category
                </label>
                <button
                  type="submit"
                  disabled={busy}
                  className="px-5 py-2 rounded-full brand-gradient text-xs font-bold text-white cursor-pointer"
                >
                  Add Category
                </button>
              </div>
            </form>
          )}

          <div className="space-y-2.5">
            {categories.map((cat) => (
              <CategoryRowEditor
                key={cat.slug}
                category={cat}
                canEdit={isAdmin}
                onSaveQuery={(q) => void handleUpdateCategoryQuery(cat, q)}
                onToggle={() => void handleToggleCategory(cat)}
                onDelete={() => void handleDeleteCategory(cat)}
              />
            ))}
          </div>
        </div>
      ) : tab === 'featured' ? (
        <div className="space-y-6">
          {isAdmin && (
            <div className="rounded-3xl bg-[#111622] border border-white/[0.08] p-5 space-y-4">
              <h2 className="font-display font-bold text-base text-white flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#EC4899]" /> Pin Featured YouTube Video to Hero
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                <input
                  type="text"
                  value={featInput}
                  onChange={(e) => setFeatInput(e.target.value)}
                  placeholder="Paste YouTube video URL or 11-char ID"
                  className="sm:col-span-6 h-10 px-3.5 rounded-xl bg-[#171D28] border border-white/10 text-xs sm:text-sm text-white"
                />
                <input
                  type="text"
                  value={featBadge}
                  onChange={(e) => setFeatBadge(e.target.value)}
                  placeholder="Hero badge label"
                  className="sm:col-span-4 h-10 px-3.5 rounded-xl bg-[#171D28] border border-white/10 text-xs sm:text-sm text-white"
                />
                <button
                  type="button"
                  disabled={busy || !featInput.trim()}
                  onClick={() => void handlePinFeaturedById(featInput, featBadge)}
                  className="sm:col-span-2 h-10 rounded-full brand-gradient text-xs font-bold text-white disabled:opacity-50 cursor-pointer"
                >
                  Verify & Pin
                </button>
              </div>
              <p className="text-[11px] text-slate-400">
                Verifies live public metadata directly via YouTube Data API v3 before pinning. Never uploads or copies video files.
              </p>
            </div>
          )}

          <div className="space-y-3">
            <h3 className="font-display font-bold text-sm text-slate-300">
              Currently Pinned Hero Videos ({featured.length})
            </h3>
            {featured.length === 0 ? (
              <p className="rounded-2xl bg-[#111622] border border-white/[0.06] p-6 text-xs text-slate-400 text-center">
                No videos pinned yet — Hero Carousel automatically showcases top discovered AI stories.
              </p>
            ) : (
              <ul className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {featured.map((rec) => (
                  <li
                    key={rec.id}
                    className="flex items-center gap-3 p-3 rounded-2xl bg-[#171D28] border border-white/[0.07]"
                  >
                    <img
                      src={rec.video_data.thumbnail}
                      alt=""
                      className="w-24 aspect-video rounded-lg object-cover shrink-0 bg-[#111622]"
                    />
                    <div className="min-w-0 flex-1">
                      <span className="inline-block text-[10px] font-bold px-2 py-0.5 rounded bg-[#8B5CF6]/20 text-[#C4B5FD]">
                        {rec.badge_text}
                      </span>
                      <p className="mt-1 text-xs font-bold text-white line-clamp-2">
                        {rec.video_data.title}
                      </p>
                      <p className="text-[11px] text-slate-400 truncate">
                        {rec.video_data.channelTitle}
                      </p>
                    </div>
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() => void handleRemoveFeatured(rec)}
                        aria-label="Remove pinned featured video"
                        className="p-2 rounded-full text-slate-400 hover:text-rose-300 hover:bg-rose-500/10 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>

          {isAdmin && discoveredPool.length > 0 && (
            <div className="space-y-3">
              <h3 className="font-display font-bold text-sm text-slate-300">
                Quick-Pin From Live Discoveries
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {discoveredPool.slice(0, 6).map((v) => (
                  <div
                    key={v.id}
                    className="flex items-center gap-2.5 p-2.5 rounded-2xl bg-[#111622] border border-white/[0.06]"
                  >
                    <img
                      src={v.thumbnail}
                      alt=""
                      className="w-16 h-10 rounded-lg object-cover shrink-0"
                    />
                    <p className="flex-1 min-w-0 text-xs font-semibold text-white line-clamp-2">
                      {v.title}
                    </p>
                    <button
                      type="button"
                      onClick={() => void handlePinVideoObj(v)}
                      className="px-2.5 py-1 rounded-full bg-[#8B5CF6]/25 hover:bg-[#8B5CF6] text-[11px] font-bold text-white cursor-pointer shrink-0"
                    >
                      Pin
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      ) : tab === 'settings' ? (
        <form
          onSubmit={handleSaveSettings}
          className="rounded-3xl bg-[#111622] border border-white/[0.08] p-6 space-y-4"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">Site Name</label>
              <input
                type="text"
                disabled={!isAdmin}
                value={settings.site_name}
                onChange={(e) => setSettings((s) => ({ ...s, site_name: e.target.value }))}
                className="w-full h-10 px-3 rounded-xl bg-[#171D28] border border-white/10 text-sm text-white disabled:opacity-60"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">Tagline</label>
              <input
                type="text"
                disabled={!isAdmin}
                value={settings.tagline}
                onChange={(e) => setSettings((s) => ({ ...s, tagline: e.target.value }))}
                className="w-full h-10 px-3 rounded-xl bg-[#171D28] border border-white/10 text-sm text-white disabled:opacity-60"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                YouTube Cache TTL (hours)
              </label>
              <input
                type="number"
                min={1}
                max={72}
                disabled={!isAdmin}
                value={settings.cache_ttl_hours}
                onChange={(e) =>
                  setSettings((s) => ({ ...s, cache_ttl_hours: Number(e.target.value) || 6 }))
                }
                className="w-full h-10 px-3 rounded-xl bg-[#171D28] border border-white/10 text-sm text-white disabled:opacity-60"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Region Code (ISO-2)
              </label>
              <input
                type="text"
                maxLength={2}
                disabled={!isAdmin}
                value={settings.region_code}
                onChange={(e) =>
                  setSettings((s) => ({ ...s, region_code: e.target.value.toUpperCase() }))
                }
                className="w-full h-10 px-3 rounded-xl bg-[#171D28] border border-white/10 text-sm text-white disabled:opacity-60"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                SafeSearch Level
              </label>
              <select
                disabled={!isAdmin}
                value={settings.safe_search}
                onChange={(e) =>
                  setSettings((s) => ({
                    ...s,
                    safe_search: e.target.value as AppSettings['safe_search'],
                  }))
                }
                className="w-full h-10 px-3 rounded-xl bg-[#171D28] border border-white/10 text-sm text-white disabled:opacity-60"
              >
                <option value="none">None</option>
                <option value="moderate">Moderate (Recommended)</option>
                <option value="strict">Strict</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Max Results per Category
              </label>
              <input
                type="number"
                min={4}
                max={24}
                disabled={!isAdmin}
                value={settings.max_results_per_category}
                onChange={(e) =>
                  setSettings((s) => ({
                    ...s,
                    max_results_per_category: Number(e.target.value) || 12,
                  }))
                }
                className="w-full h-10 px-3 rounded-xl bg-[#171D28] border border-white/10 text-sm text-white disabled:opacity-60"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              Hero Carousel Mode
            </label>
            <select
              disabled={!isAdmin}
              value={settings.featured_mode}
              onChange={(e) =>
                setSettings((s) => ({
                  ...s,
                  featured_mode: e.target.value as AppSettings['featured_mode'],
                }))
              }
              className="w-full sm:w-80 h-10 px-3 rounded-xl bg-[#171D28] border border-white/10 text-sm text-white disabled:opacity-60"
            >
              <option value="auto_plus_pinned">Pinned + Auto-Discovered Trending</option>
              <option value="pinned_only">Pinned Only</option>
              <option value="auto_only">Auto-Discovered Trending Only</option>
            </select>
          </div>

          {isAdmin && (
            <div className="pt-3 flex flex-wrap items-center gap-3">
              <button
                type="submit"
                disabled={busy}
                className="px-6 py-2.5 rounded-full brand-gradient text-xs sm:text-sm font-bold text-white cursor-pointer"
              >
                Save App Settings
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleClearCache()}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-rose-500/15 border border-rose-400/30 text-xs sm:text-sm font-bold text-rose-200 hover:bg-rose-500/25 cursor-pointer"
              >
                <RefreshCw className="w-4 h-4" /> Clear Discovery Cache
              </button>
            </div>
          )}
        </form>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="rounded-3xl bg-[#111622] border border-white/[0.08] p-5 space-y-3">
            <h2 className="flex items-center gap-2 font-display font-bold text-base text-white">
              <Activity className="w-4 h-4 text-[#A78BFA]" /> Three-Provider API Status
            </h2>
            <div className="space-y-2 text-xs sm:text-sm">
              <p className="flex items-center justify-between">
                <span className="text-slate-400">YouTube Data API v3</span>
                <span className={`font-bold ${health?.providers?.youtube ?? health?.youtubeConfigured ? 'text-emerald-300' : 'text-rose-300'}`}>
                  {health?.providers?.youtube ?? health?.youtubeConfigured ? 'Active (Server-side)' : 'Missing Key'}
                </span>
              </p>
              <p className="flex items-center justify-between">
                <span className="text-slate-400">Pexels Video API</span>
                <span className={`font-bold ${health?.providers?.pexels ? 'text-emerald-300' : 'text-amber-300'}`}>
                  {health?.providers?.pexels ? 'Active (Server-side)' : 'Add PEXELS_API_KEY in Vercel'}
                </span>
              </p>
              <p className="flex items-center justify-between">
                <span className="text-slate-400">Pixabay Video API</span>
                <span className={`font-bold ${health?.providers?.pixabay ? 'text-emerald-300' : 'text-amber-300'}`}>
                  {health?.providers?.pixabay ? 'Active (Server-side)' : 'Add PIXABAY_API_KEY in Vercel'}
                </span>
              </p>
              <p className="flex items-center justify-between">
                <span className="text-slate-400">Supabase Connection</span>
                <span className={`font-bold ${health?.supabaseConfigured ? 'text-emerald-300' : 'text-rose-300'}`}>
                  {health?.supabaseConfigured ? 'Connected' : 'Missing'}
                </span>
              </p>
              <p className="flex items-center justify-between">
                <span className="text-slate-400">Relevance Engine</span>
                <span className="font-semibold text-[#DDD6FE]">
                  {health?.relevanceEngine || 'strict-ai-drama-v2'}
                </span>
              </p>
            </div>
          </div>

          <div className="rounded-3xl bg-[#111622] border border-white/[0.08] p-5 space-y-3">
            <h2 className="flex items-center gap-2 font-display font-bold text-base text-white">
              <Database className="w-4 h-4 text-[#EC4899]" /> Quota-Protection Cache
            </h2>
            <div className="space-y-2 text-xs sm:text-sm">
              <p className="flex items-center justify-between">
                <span className="text-slate-400">Total Cached Queries</span>
                <span className="font-bold text-white">{cacheStats?.total_entries ?? 0}</span>
              </p>
              <p className="flex items-center justify-between">
                <span className="text-slate-400">Fresh Entries</span>
                <span className="font-bold text-emerald-300">{cacheStats?.fresh_entries ?? 0}</span>
              </p>
              <p className="flex items-center justify-between">
                <span className="text-slate-400">Expired (Fallback Ready)</span>
                <span className="font-bold text-amber-300">{cacheStats?.expired_entries ?? 0}</span>
              </p>
            </div>
          </div>

          <div className="md:col-span-2 rounded-3xl bg-[#171D28] border border-emerald-400/20 p-5 flex items-start gap-3">
            <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
            <div className="text-xs sm:text-sm text-slate-300 space-y-1">
              <p className="font-bold text-white">Platform Policy Compliance Active</p>
              <p>
                No video upload endpoint exists. All video metadata is fetched via official YouTube Data API v3 on the server and cached in Supabase to minimize daily quota usage. Videos stream exclusively via the official YouTube embedded player with full source attribution and external YouTube fallback links.
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function CategoryRowEditor({
  category,
  canEdit,
  onSaveQuery,
  onToggle,
  onDelete,
}: {
  category: CategoryConfig;
  canEdit: boolean;
  onSaveQuery: (q: string) => void;
  onToggle: () => void;
  onDelete: () => void;
}) {
  const [query, setQuery] = useState(category.search_query);
  const dirty = query !== category.search_query;

  return (
    <div className="rounded-2xl bg-[#171D28] border border-white/[0.06] p-4 flex flex-col md:flex-row md:items-center gap-3">
      <div className="md:w-44 shrink-0">
        <p className="font-display font-bold text-sm text-white flex items-center gap-2">
          {category.name}
          {category.is_shorts && (
            <span className="text-[9px] uppercase px-1.5 py-0.5 rounded bg-[#EC4899]/20 text-pink-200 font-bold">
              Shorts
            </span>
          )}
        </p>
        <p className="text-[11px] text-slate-400">/{category.slug}</p>
      </div>

      <input
        type="text"
        disabled={!canEdit}
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        aria-label={`Search keyword for ${category.name}`}
        className="flex-1 h-9 px-3 rounded-xl bg-[#111622] border border-white/10 text-xs sm:text-sm text-white disabled:opacity-65"
      />

      {canEdit && (
        <div className="flex items-center gap-2 shrink-0">
          {dirty && (
            <button
              type="button"
              onClick={() => onSaveQuery(query)}
              className="px-3 py-1.5 rounded-full brand-gradient text-[11px] font-bold text-white cursor-pointer"
            >
              Save
            </button>
          )}
          <button
            type="button"
            onClick={onToggle}
            className={`px-3 py-1.5 rounded-full text-[11px] font-bold border cursor-pointer ${
              category.is_active
                ? 'bg-emerald-500/15 border-emerald-400/30 text-emerald-300'
                : 'bg-white/[0.05] border-white/10 text-slate-400'
            }`}
          >
            {category.is_active ? 'Active' : 'Hidden'}
          </button>
          <button
            type="button"
            onClick={onDelete}
            aria-label={`Delete ${category.name}`}
            className="p-1.5 rounded-full text-slate-400 hover:text-rose-300 hover:bg-rose-500/10 cursor-pointer"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}
