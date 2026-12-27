import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  CheckCircle2,
  Database,
  Film,
  LayoutDashboard,
  ListVideo,
  Loader2,
  Lock,
  Play,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
  Users,
  XCircle,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { getApiHealth, getVideoDetail } from '../lib/api';
import { extractVideoLookupTarget, formatViewCount } from '../lib/format';
import { supabase } from '../lib/supabase';
import type {
  AppSettings,
  CategoryConfig,
  FeaturedRecord,
  HealthResponse,
  VideoItem,
  VideoVerificationInfo,
} from '../types';

interface AdminSettingsViewProps {
  onConfigChanged: () => void;
  discoveredPool: VideoItem[];
  onPlay?: (video: VideoItem) => void;
  onOpenDetails?: (video: VideoItem) => void;
}

interface CacheStats {
  total_entries: number;
  fresh_entries: number;
  expired_entries: number;
  latest_fetch: string | null;
}

interface AdminProfileRow {
  id: string;
  username: string | null;
  display_name: string | null;
  avatar_url: string | null;
  role: 'user' | 'admin';
  created_at: string;
}

type AdminTab =
  | 'overview'
  | 'videos'
  | 'dramas'
  | 'categories'
  | 'users'
  | 'verification'
  | 'settings';

export function AdminSettingsView({
  onConfigChanged,
  discoveredPool,
  onPlay,
  onOpenDetails,
}: AdminSettingsViewProps) {
  const { user, isAdmin, hasAnyAdmin, claimInitialAdmin, setAuthDialogOpen, pushToast } = useApp();

  const [tab, setTab] = useState<AdminTab>('overview');
  const [categories, setCategories] = useState<CategoryConfig[]>([]);
  const [featured, setFeatured] = useState<FeaturedRecord[]>([]);
  const [settings, setSettings] = useState<AppSettings>({
    site_name: 'AIKADA',
    tagline: 'AI Short Dramas',
    cache_ttl_hours: 6,
    region_code: 'US',
    safe_search: 'moderate',
    max_results_per_category: 12,
    featured_mode: 'auto_plus_pinned',
  });
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [cacheStats, setCacheStats] = useState<CacheStats | null>(null);
  const [users, setUsers] = useState<AdminProfileRow[]>([]);
  const [usersError, setUsersError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  // Videos search filter
  const [videoSearch, setVideoSearch] = useState('');

  // Add category form
  const [newCatName, setNewCatName] = useState('');
  const [newCatSlug, setNewCatSlug] = useState('');
  const [newCatQuery, setNewCatQuery] = useState('');
  const [newCatIcon, setNewCatIcon] = useState('sparkles');
  const [newCatShorts, setNewCatShorts] = useState(false);

  // Add featured drama
  const [featInput, setFeatInput] = useState('');
  const [featBadge, setFeatBadge] = useState('Featured AI Drama');

  // Content verification audit
  const [verifyInput, setVerifyInput] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [verifyResult, setVerifyResult] = useState<{
    video: VideoItem | null;
    verification?: VideoVerificationInfo;
    error?: string;
  } | null>(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const h = await getApiHealth().catch(() => null);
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

  const loadUsers = useCallback(async () => {
    if (!supabase || !isAdmin) return;
    setUsersError(null);
    const { data, error } = await supabase.rpc('admin_list_profiles');
    if (error) {
      setUsersError(error.message);
      setUsers([]);
    } else {
      setUsers((data as AdminProfileRow[]) || []);
    }
  }, [isAdmin]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  useEffect(() => {
    if (tab === 'users' && isAdmin) void loadUsers();
  }, [isAdmin, loadUsers, tab]);

  const filteredVideos = useMemo(() => {
    const q = videoSearch.trim().toLowerCase();
    if (!q) return discoveredPool;
    return discoveredPool.filter(
      (v) =>
        v.title.toLowerCase().includes(q) ||
        v.channelTitle.toLowerCase().includes(q) ||
        v.categoryName.toLowerCase().includes(q)
    );
  }, [discoveredPool, videoSearch]);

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
    const target = extractVideoLookupTarget(videoIdRaw);
    if (!target) {
      pushToast('Enter a PeerTube URL/ID, Odysee URL/ID, Dailymotion ID, or pixabay:id.', 'error');
      return;
    }
    setBusy(true);
    try {
      const detail = await getVideoDetail(target.id, undefined, target.provider);
      if (!detail.video) {
        pushToast('Video not found from provider.', 'error');
        return;
      }
      const { error } = await supabase.from('featured_videos').upsert(
        {
          video_id: detail.video.id,
          video_data: detail.video,
          badge_text: badge.trim() || 'Featured AI Drama',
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
        badge_text: featBadge.trim() || video.categoryName || 'Featured AI Drama',
        sort_order: featured.length + 1,
        is_active: true,
      },
      { onConflict: 'video_id' }
    );
    if (error) pushToast(error.message, 'error');
    else {
      pushToast(`Pinned "${video.title.slice(0, 30)}..."`, 'success');
      await loadAll();
      onConfigChanged();
    }
  };

  const handleRemoveFeatured = async (rec: FeaturedRecord) => {
    if (!supabase || !isAdmin) return;
    const { error } = await supabase.from('featured_videos').delete().eq('id', rec.id);
    if (error) pushToast(error.message, 'error');
    else {
      pushToast('Removed from featured dramas');
      await loadAll();
      onConfigChanged();
    }
  };

  const handleUpdateUserRole = async (row: AdminProfileRow, nextRole: 'user' | 'admin') => {
    if (!supabase || !isAdmin) return;
    const { error } = await supabase.rpc('admin_update_user_role', {
      target_user_id: row.id,
      new_role: nextRole,
    });
    if (error) pushToast(error.message, 'error');
    else {
      pushToast(`Updated ${row.display_name || row.username || 'user'} to ${nextRole}`, 'success');
      await loadUsers();
    }
  };

  const handleVerifyVideo = async (rawId?: string) => {
    const raw = (rawId ?? verifyInput).trim();
    const target = extractVideoLookupTarget(raw);
    const id = target?.id || raw;
    if (!id) {
      pushToast('Enter a PeerTube URL/ID, Odysee URL/ID, Dailymotion ID, or pixabay:id.', 'error');
      return;
    }
    setVerifyInput(id);
    setVerifying(true);
    setVerifyResult(null);
    try {
      const res = await getVideoDetail(id, undefined, target?.provider, undefined, true);
      setVerifyResult({ video: res.video, verification: res.verification });
    } catch (err) {
      setVerifyResult({
        video: null,
        error: (err as Error)?.message || 'Verification failed.',
      });
    } finally {
      setVerifying(false);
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

  const tabs: { id: AdminTab; label: string; icon: typeof LayoutDashboard }[] = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'videos', label: 'Videos', icon: Film },
    { id: 'dramas', label: 'Dramas', icon: Sparkles },
    { id: 'categories', label: 'Categories', icon: ListVideo },
    { id: 'users', label: 'Users', icon: Users },
    { id: 'verification', label: 'Verification', icon: ShieldCheck },
    { id: 'settings', label: 'API & Settings', icon: Activity },
  ];

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      <div className="flex items-center justify-between gap-4">
        <h1 className="font-display font-extrabold text-2xl text-white">Admin</h1>
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/15 text-[11px] font-bold text-emerald-300">
          <Sparkles className="w-3.5 h-3.5" /> API Discovery Only
        </span>
      </div>

      {/* Role / Auth Banner */}
      {!user ? (
        <div className="rounded-3xl bg-[#141419] border border-[#FE2C55]/30 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <Lock className="w-5 h-5 text-[#FE2C55] shrink-0 mt-0.5" />
            <div>
              <p className="font-display font-bold text-sm text-white">Sign in for admin controls</p>
              <p className="text-xs text-zinc-400 mt-0.5">
                Viewing discovery metrics, categories, verification tools, and API health in read-only mode.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setAuthDialogOpen(true, 'signin')}
            className="px-5 py-2 rounded-full brand-gradient text-xs font-bold text-white cursor-pointer shrink-0"
          >
            Sign In
          </button>
        </div>
      ) : !isAdmin && !hasAnyAdmin ? (
        <div className="rounded-3xl bg-gradient-to-r from-[#FE2C55]/20 to-[#FF6B5B]/15 border border-[#FE2C55]/40 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="font-display font-bold text-sm text-white">No administrator assigned yet</p>
            <p className="text-xs text-zinc-300 mt-0.5">
              Claim initial admin access to manage categories, featured hero dramas, roles, and settings.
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
          Your account has viewer permissions. Edits and user management require an administrator role.
        </div>
      ) : null}

      {/* 7 PineDrama Tabs */}
      <div
        role="tablist"
        aria-label="Admin sections"
        className="flex items-center gap-1.5 overflow-x-auto no-scrollbar border-b border-white/[0.08]"
      >
        {tabs.map(({ id, label, icon: Icon }) => {
          const active = tab === id;
          return (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTab(id)}
              className={`shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs sm:text-sm font-bold whitespace-nowrap transition cursor-pointer ${
                active ? 'pine-tab-active text-white' : 'text-zinc-400 hover:text-white'
              }`}
            >
              <Icon className={`w-4 h-4 ${active ? 'text-[#FE2C55]' : ''}`} />
              {label}
            </button>
          );
        })}
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-16 text-zinc-400 gap-2">
          <Loader2 className="w-5 h-5 animate-spin text-[#FE2C55]" /> Loading dashboard...
        </div>
      ) : tab === 'overview' ? (
        <div className="space-y-5">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
            <KpiCard label="Discovered Videos" value={String(discoveredPool.length)} accent="#FE2C55" />
            <KpiCard label="Active Categories" value={String(categories.filter((c) => c.is_active).length)} accent="#FF6B5B" />
            <KpiCard label="Pinned Hero Dramas" value={String(featured.length)} accent="#FFB800" />
            <KpiCard label="Cached Queries" value={String(cacheStats?.fresh_entries ?? 0)} accent="#34D399" />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="rounded-3xl bg-[#141419] border border-white/[0.08] p-5 space-y-3">
              <h2 className="flex items-center gap-2 font-display font-bold text-base text-white">
                <Activity className="w-4 h-4 text-[#FE2C55]" /> Provider Status
              </h2>
              <div className="space-y-2 text-xs sm:text-sm">
                <StatusRow label="PeerTube Federation" ok={Boolean(health?.providers?.peertube)} okText="Active" offText="Offline" />
                <StatusRow label="Odysee Video API" ok={Boolean(health?.providers?.odysee)} okText="Active" offText="Offline" />
                <StatusRow label="Pixabay Video API" ok={Boolean(health?.providers?.pixabay)} okText="Active" offText="Key Needed" />
                <StatusRow label="Dailymotion Embeds" ok={Boolean(health?.providers?.dailymotion)} okText="Active" offText="Player ID Needed" />
                <StatusRow label="Pexels Video API" ok={Boolean(health?.providers?.pexels)} okText="Active" offText="Key Needed" />
                <StatusRow label="Supabase Database" ok={Boolean(health?.supabaseConfigured)} okText="Connected" offText="Missing" />
              </div>
            </div>

            <div className="rounded-3xl bg-[#141419] border border-emerald-400/20 p-5 flex items-start gap-3">
              <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
              <div className="space-y-1.5 text-xs sm:text-sm text-zinc-300">
                <p className="font-bold text-white">Strict AI Drama Policy Active</p>
                <p>
                  Engine: <strong className="text-[#FF8DA1]">{health?.relevanceEngine || 'strict-ai-drama-v4'}</strong>.
                  Zero upload endpoints exist. Only official API metadata is cached in Supabase, using PeerTube native HLS/embed AI films and Odysee short dramas.
                </p>
                <button
                  type="button"
                  onClick={() => setTab('verification')}
                  className="inline-flex items-center gap-1 pt-1 text-xs font-bold text-[#FE2C55] hover:underline cursor-pointer"
                >
                  Open Live Verification Tool →
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : tab === 'videos' ? (
        <div className="space-y-4">
          <div className="relative max-w-md">
            <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={videoSearch}
              onChange={(e) => setVideoSearch(e.target.value)}
              placeholder="Filter discovered videos by title, channel, or genre..."
              className="w-full h-10 pl-10 pr-4 rounded-full bg-[#141419] border border-white/10 text-xs sm:text-sm text-white"
            />
          </div>
          {filteredVideos.length === 0 ? (
            <p className="text-sm text-zinc-400 py-10 text-center">No matching discovered videos.</p>
          ) : (
            <div className="space-y-2">
              {filteredVideos.slice(0, 40).map((v) => (
                <div
                  key={v.id}
                  className="flex flex-col sm:flex-row sm:items-center gap-3 p-3 rounded-2xl bg-[#141419] border border-white/[0.06]"
                >
                  <img src={v.thumbnail} alt="" className="w-24 aspect-video rounded-lg object-cover shrink-0 bg-black" />
                  <div className="min-w-0 flex-1">
                    <p className="font-display font-bold text-sm text-white line-clamp-1">{v.title}</p>
                    <p className="text-[11px] text-zinc-400 truncate mt-0.5">
                      {v.channelTitle} · {v.categoryName} · {v.providerName || v.source}
                      {v.viewCount !== null ? ` · ${formatViewCount(v.viewCount)}` : ''}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {onPlay && (
                      <button
                        type="button"
                        onClick={() => onPlay(v)}
                        className="px-3 py-1.5 rounded-full bg-[#1D1D24] hover:bg-[#262630] border border-white/10 text-[11px] font-bold text-white inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Play className="w-3 h-3 fill-current" /> Watch
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setTab('verification');
                        void handleVerifyVideo(v.id);
                      }}
                      className="px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/20 text-[11px] font-bold text-zinc-100 cursor-pointer"
                    >
                      Verify
                    </button>
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() => void handlePinVideoObj(v)}
                        className="px-3 py-1.5 rounded-full brand-gradient text-[11px] font-bold text-white cursor-pointer"
                      >
                        Pin Hero
                      </button>
                    )}
                    {onOpenDetails && (
                      <button
                        type="button"
                        onClick={() => onOpenDetails(v)}
                        className="px-2.5 py-1.5 rounded-full text-[11px] font-semibold text-zinc-400 hover:text-white cursor-pointer"
                      >
                        Details
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : tab === 'dramas' ? (
        <div className="space-y-6">
          {isAdmin && (
            <div className="rounded-3xl bg-[#141419] border border-white/[0.08] p-5 space-y-4">
              <h2 className="font-display font-bold text-base text-white flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#FE2C55]" /> Pin Featured AI Drama to Hero
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                <input
                  type="text"
                  value={featInput}
                  onChange={(e) => setFeatInput(e.target.value)}
                  placeholder="Paste PeerTube URL/ID, Odysee URL/ID, or pixabay:id"
                  className="sm:col-span-6 h-10 px-3.5 rounded-xl bg-[#1D1D24] border border-white/10 text-xs sm:text-sm text-white"
                />
                <input
                  type="text"
                  value={featBadge}
                  onChange={(e) => setFeatBadge(e.target.value)}
                  placeholder="Badge text"
                  className="sm:col-span-4 h-10 px-3.5 rounded-xl bg-[#1D1D24] border border-white/10 text-xs sm:text-sm text-white"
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
              <p className="text-[11px] text-zinc-400">
                Verifies live metadata via PeerTube, Odysee, Dailymotion, or Pixabay APIs before pinning. Never uploads or copies video files.
              </p>
            </div>
          )}

          <div className="space-y-3">
            <h3 className="font-display font-bold text-sm text-zinc-300">
              Pinned Hero Dramas ({featured.length})
            </h3>
            {featured.length === 0 ? (
              <p className="rounded-2xl bg-[#141419] border border-white/[0.06] p-6 text-xs text-zinc-400 text-center">
                No dramas pinned yet — Hero Carousel showcases top discovered AI dramas automatically.
              </p>
            ) : (
              <ul className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {featured.map((rec) => (
                  <li
                    key={rec.id}
                    className="flex items-center gap-3 p-3 rounded-2xl bg-[#141419] border border-white/[0.07]"
                  >
                    <img
                      src={rec.video_data.thumbnail}
                      alt=""
                      className="w-24 aspect-video rounded-lg object-cover shrink-0 bg-black"
                    />
                    <div className="min-w-0 flex-1">
                      <span className="inline-block text-[10px] font-bold px-2 py-0.5 rounded bg-[#FE2C55]/20 text-[#FF8DA1]">
                        {rec.badge_text}
                      </span>
                      <p className="mt-1 text-xs font-bold text-white line-clamp-2">
                        {rec.video_data.title}
                      </p>
                      <p className="text-[11px] text-zinc-400 truncate">
                        {rec.video_data.channelTitle}
                      </p>
                    </div>
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() => void handleRemoveFeatured(rec)}
                        aria-label="Remove pinned featured drama"
                        className="p-2 rounded-full text-zinc-400 hover:text-[#FE2C55] hover:bg-[#FE2C55]/10 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      ) : tab === 'categories' ? (
        <div className="space-y-5">
          {isAdmin && (
            <form
              onSubmit={handleAddCategory}
              className="rounded-3xl bg-[#141419] border border-white/[0.08] p-5 space-y-3"
            >
              <h2 className="font-display font-bold text-base text-white flex items-center gap-2">
                <Plus className="w-4 h-4 text-[#FE2C55]" /> Add Discovery Category
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <input
                  type="text"
                  required
                  value={newCatName}
                  onChange={(e) => setNewCatName(e.target.value)}
                  placeholder="Category Name"
                  className="h-10 px-3 rounded-xl bg-[#1D1D24] border border-white/10 text-xs sm:text-sm text-white"
                />
                <input
                  type="text"
                  value={newCatSlug}
                  onChange={(e) => setNewCatSlug(e.target.value)}
                  placeholder="Slug (optional)"
                  className="h-10 px-3 rounded-xl bg-[#1D1D24] border border-white/10 text-xs sm:text-sm text-white"
                />
                <input
                  type="text"
                  required
                  value={newCatQuery}
                  onChange={(e) => setNewCatQuery(e.target.value)}
                  placeholder="Search keyword query"
                  className="h-10 px-3 rounded-xl bg-[#1D1D24] border border-white/10 text-xs sm:text-sm text-white"
                />
                <select
                  value={newCatIcon}
                  onChange={(e) => setNewCatIcon(e.target.value)}
                  aria-label="Category icon"
                  className="h-10 px-3 rounded-xl bg-[#1D1D24] border border-white/10 text-xs sm:text-sm text-white"
                >
                  <option value="sparkles">Sparkles</option>
                  <option value="flame">Flame</option>
                  <option value="clapperboard">Clapperboard</option>
                  <option value="laugh">Comedy</option>
                  <option value="swords">Revenge / Action</option>
                  <option value="ghost">Horror</option>
                  <option value="gamepad-2">Roblox</option>
                  <option value="film">Movies</option>
                  <option value="heart">Romance</option>
                  <option value="search">Mystery</option>
                  <option value="zap">Shorts</option>
                </select>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <label className="inline-flex items-center gap-2 text-xs text-zinc-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={newCatShorts}
                    onChange={(e) => setNewCatShorts(e.target.checked)}
                    className="accent-[#FE2C55]"
                  />
                  Vertical Shorts feed category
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
      ) : tab === 'users' ? (
        <div className="space-y-4">
          {!isAdmin ? (
            <div className="rounded-3xl bg-[#141419] border border-white/[0.08] p-8 text-center">
              <Lock className="mx-auto w-8 h-8 text-[#FE2C55] mb-2" />
              <p className="font-display font-bold text-white">Administrator access required</p>
              <p className="text-xs text-zinc-400 mt-1">
                Sign in with an admin account to view profiles and manage user roles.
              </p>
            </div>
          ) : usersError ? (
            <div role="alert" className="rounded-2xl bg-[#FE2C55]/15 border border-[#FE2C55]/40 p-4 text-xs text-[#FF99AC]">
              {usersError}
            </div>
          ) : (
            <div className="rounded-3xl bg-[#141419] border border-white/[0.08] overflow-hidden">
              <div className="px-5 py-3.5 border-b border-white/[0.06] flex items-center justify-between">
                <h2 className="font-display font-bold text-sm text-white">
                  Registered Profiles ({users.length})
                </h2>
                <button
                  type="button"
                  onClick={() => void loadUsers()}
                  className="text-xs font-semibold text-[#FE2C55] hover:underline cursor-pointer"
                >
                  Refresh
                </button>
              </div>
              {users.length === 0 ? (
                <p className="p-6 text-xs text-zinc-400 text-center">No profiles loaded yet.</p>
              ) : (
                <ul className="divide-y divide-white/[0.06]">
                  {users.map((row) => (
                    <li key={row.id} className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-white truncate">
                          {row.display_name || row.username || 'Viewer'}
                        </p>
                        <p className="text-[11px] text-zinc-400 truncate">
                          @{row.username || 'user'} · {row.id.slice(0, 8)}…
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                            row.role === 'admin'
                              ? 'bg-emerald-500/20 text-emerald-300'
                              : 'bg-white/10 text-zinc-300'
                          }`}
                        >
                          {row.role}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            void handleUpdateUserRole(row, row.role === 'admin' ? 'user' : 'admin')
                          }
                          className="px-3 py-1 rounded-full bg-[#1D1D24] hover:bg-[#262630] border border-white/10 text-[11px] font-semibold text-white cursor-pointer"
                        >
                          {row.role === 'admin' ? 'Set User' : 'Make Admin'}
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
      ) : tab === 'verification' ? (
        <div className="space-y-5">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleVerifyVideo();
            }}
            className="rounded-3xl bg-[#141419] border border-white/[0.08] p-5 space-y-3"
          >
            <h2 className="font-display font-bold text-base text-white flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-[#FE2C55]" /> Live AI Drama Relevance Verification
            </h2>
            <p className="text-xs text-zinc-400">
              Audit any PeerTube, Odysee, Dailymotion, or Pixabay video URL/ID directly against the server relevance engine and embed/privacy checks.
            </p>
            <div className="flex flex-col sm:flex-row gap-2.5">
              <input
                type="text"
                value={verifyInput}
                onChange={(e) => setVerifyInput(e.target.value)}
                placeholder="Paste PeerTube URL/ID, Odysee URL/ID, or pixabay:id"
                className="flex-1 h-10 px-3.5 rounded-xl bg-[#1D1D24] border border-white/10 text-xs sm:text-sm text-white"
              />
              <button
                type="submit"
                disabled={verifying || !verifyInput.trim()}
                className="px-6 h-10 rounded-full brand-gradient text-xs font-bold text-white disabled:opacity-50 inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                {verifying && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Run Audit
              </button>
            </div>

            {discoveredPool.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                <span className="text-[11px] text-zinc-500">Quick test:</span>
                {discoveredPool.slice(0, 3).map((v) => (
                  <button
                    key={`qt-${v.id}`}
                    type="button"
                    onClick={() => void handleVerifyVideo(v.id)}
                    className="px-2.5 py-1 rounded-full bg-[#1D1D24] border border-white/10 text-[11px] text-zinc-300 hover:text-white truncate max-w-[190px] cursor-pointer"
                  >
                    {v.title}
                  </button>
                ))}
              </div>
            )}
          </form>

          {verifyResult && (
            <div className="rounded-3xl bg-[#141419] border border-white/[0.08] p-5 space-y-4">
              {verifyResult.error ? (
                <p role="alert" className="text-sm text-[#FF99AC]">{verifyResult.error}</p>
              ) : !verifyResult.video ? (
                <p className="text-sm text-zinc-300">Video was not found or is unavailable from the provider.</p>
              ) : (
                <>
                  <div className="flex flex-col sm:flex-row gap-4">
                    <img
                      src={verifyResult.video.thumbnail}
                      alt={verifyResult.video.title}
                      className="w-40 aspect-video rounded-xl object-cover bg-black shrink-0"
                    />
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        {verifyResult.verification?.accepted ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-xs font-bold">
                            <CheckCircle2 className="w-3.5 h-3.5" /> Accepted AI Drama
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#FE2C55]/20 text-[#FF8DA1] text-xs font-bold">
                            <XCircle className="w-3.5 h-3.5" /> Rejected / Filtered Out
                          </span>
                        )}
                        <span className="px-2 py-0.5 rounded-full bg-white/10 text-[11px] font-bold text-white tabular-nums">
                          Score: {verifyResult.verification?.score ?? 0}
                        </span>
                      </div>
                      <h3 className="font-display font-bold text-base text-white">
                        {verifyResult.video.title}
                      </h3>
                      <p className="text-xs text-zinc-400">
                        {verifyResult.video.channelTitle} · {verifyResult.video.providerName || verifyResult.video.source}
                      </p>
                      <p className="text-xs text-zinc-300">
                        Reason:{' '}
                        <strong className="text-white">
                          {verifyResult.verification?.reason || 'n/a'}
                        </strong>
                      </p>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                    <AuditPill label="Embeddable" ok={Boolean(verifyResult.verification?.embeddable)} />
                    <AuditPill label="Age Safe" ok={!verifyResult.verification?.ageRestricted} />
                    <AuditPill label="Public" ok={verifyResult.verification?.privacyStatus === 'public'} />
                    <AuditPill label="AI Verified" ok={Boolean(verifyResult.verification?.aiVerified)} />
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-5">
          <form
            onSubmit={handleSaveSettings}
            className="rounded-3xl bg-[#141419] border border-white/[0.08] p-6 space-y-4"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-zinc-300 mb-1.5">Site Name</label>
                <input
                  type="text"
                  disabled={!isAdmin}
                  value={settings.site_name}
                  onChange={(e) => setSettings((s) => ({ ...s, site_name: e.target.value }))}
                  className="w-full h-10 px-3 rounded-xl bg-[#1D1D24] border border-white/10 text-sm text-white disabled:opacity-60"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-zinc-300 mb-1.5">Tagline</label>
                <input
                  type="text"
                  disabled={!isAdmin}
                  value={settings.tagline}
                  onChange={(e) => setSettings((s) => ({ ...s, tagline: e.target.value }))}
                  className="w-full h-10 px-3 rounded-xl bg-[#1D1D24] border border-white/10 text-sm text-white disabled:opacity-60"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-zinc-300 mb-1.5">Cache TTL (hours)</label>
                <input
                  type="number"
                  min={1}
                  max={72}
                  disabled={!isAdmin}
                  value={settings.cache_ttl_hours}
                  onChange={(e) =>
                    setSettings((s) => ({ ...s, cache_ttl_hours: Number(e.target.value) || 6 }))
                  }
                  className="w-full h-10 px-3 rounded-xl bg-[#1D1D24] border border-white/10 text-sm text-white disabled:opacity-60"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-zinc-300 mb-1.5">Region Code</label>
                <input
                  type="text"
                  maxLength={2}
                  disabled={!isAdmin}
                  value={settings.region_code}
                  onChange={(e) =>
                    setSettings((s) => ({ ...s, region_code: e.target.value.toUpperCase() }))
                  }
                  className="w-full h-10 px-3 rounded-xl bg-[#1D1D24] border border-white/10 text-sm text-white disabled:opacity-60"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-zinc-300 mb-1.5">SafeSearch Level</label>
                <select
                  disabled={!isAdmin}
                  value={settings.safe_search}
                  onChange={(e) =>
                    setSettings((s) => ({
                      ...s,
                      safe_search: e.target.value as AppSettings['safe_search'],
                    }))
                  }
                  className="w-full h-10 px-3 rounded-xl bg-[#1D1D24] border border-white/10 text-sm text-white disabled:opacity-60"
                >
                  <option value="none">None</option>
                  <option value="moderate">Moderate (Recommended)</option>
                  <option value="strict">Strict</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-zinc-300 mb-1.5">Max Results / Category</label>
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
                  className="w-full h-10 px-3 rounded-xl bg-[#1D1D24] border border-white/10 text-sm text-white disabled:opacity-60"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-300 mb-1.5">Hero Carousel Mode</label>
              <select
                disabled={!isAdmin}
                value={settings.featured_mode}
                onChange={(e) =>
                  setSettings((s) => ({
                    ...s,
                    featured_mode: e.target.value as AppSettings['featured_mode'],
                  }))
                }
                className="w-full sm:w-80 h-10 px-3 rounded-xl bg-[#1D1D24] border border-white/10 text-sm text-white disabled:opacity-60"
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
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#FE2C55]/15 border border-[#FE2C55]/35 text-xs sm:text-sm font-bold text-[#FF8DA1] hover:bg-[#FE2C55]/25 cursor-pointer"
                >
                  <RefreshCw className="w-4 h-4" /> Clear Discovery Cache
                </button>
              </div>
            )}
          </form>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="rounded-3xl bg-[#141419] border border-white/[0.08] p-5 space-y-2.5 text-xs sm:text-sm">
              <h2 className="flex items-center gap-2 font-display font-bold text-base text-white">
                <Activity className="w-4 h-4 text-[#FE2C55]" /> Multi-Provider API Status
              </h2>
              <StatusRow label="PeerTube Federation" ok={Boolean(health?.providers?.peertube)} okText="Active" offText="Offline" />
              <StatusRow label="Odysee Video API" ok={Boolean(health?.providers?.odysee)} okText="Active" offText="Offline" />
              <StatusRow label="Pixabay Video API" ok={Boolean(health?.providers?.pixabay)} okText="Active" offText="Add PIXABAY_API_KEY" />
              <StatusRow label="Dailymotion Embeds" ok={Boolean(health?.providers?.dailymotion)} okText="Active" offText="Add DAILYMOTION_PLAYER_ID" />
              <StatusRow label="Pexels Video API" ok={Boolean(health?.providers?.pexels)} okText="Active" offText="Add PEXELS_API_KEY" />
              <StatusRow label="Supabase Connection" ok={Boolean(health?.supabaseConfigured)} okText="Connected" offText="Missing" />
            </div>

            <div className="rounded-3xl bg-[#141419] border border-white/[0.08] p-5 space-y-2.5 text-xs sm:text-sm">
              <h2 className="flex items-center gap-2 font-display font-bold text-base text-white">
                <Database className="w-4 h-4 text-[#FF6B5B]" /> Quota-Protection Cache
              </h2>
              <p className="flex justify-between">
                <span className="text-zinc-400">Total Cached Queries</span>
                <strong className="text-white tabular-nums">{cacheStats?.total_entries ?? 0}</strong>
              </p>
              <p className="flex justify-between">
                <span className="text-zinc-400">Fresh Entries</span>
                <strong className="text-emerald-300 tabular-nums">{cacheStats?.fresh_entries ?? 0}</strong>
              </p>
              <p className="flex justify-between">
                <span className="text-zinc-400">Expired (Fallback Ready)</span>
                <strong className="text-amber-300 tabular-nums">{cacheStats?.expired_entries ?? 0}</strong>
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function KpiCard({ label, value, accent }: { label: string; value: string; accent: string }) {
  return (
    <div className="rounded-2xl bg-[#141419] border border-white/[0.07] p-4">
      <p className="text-[11px] font-semibold text-zinc-400">{label}</p>
      <p className="font-display font-extrabold text-2xl mt-1 tabular-nums" style={{ color: accent }}>
        {value}
      </p>
    </div>
  );
}

function StatusRow({
  label,
  ok,
  okText,
  offText,
}: {
  label: string;
  ok: boolean;
  okText: string;
  offText: string;
}) {
  return (
    <p className="flex items-center justify-between gap-2">
      <span className="text-zinc-400">{label}</span>
      <span className={`font-bold ${ok ? 'text-emerald-300' : 'text-amber-300'}`}>
        {ok ? okText : offText}
      </span>
    </p>
  );
}

function AuditPill({ label, ok }: { label: string; ok: boolean }) {
  return (
    <div
      className={`rounded-xl px-3 py-2 border text-center font-bold ${
        ok
          ? 'bg-emerald-500/12 border-emerald-400/30 text-emerald-300'
          : 'bg-[#FE2C55]/15 border-[#FE2C55]/35 text-[#FF8DA1]'
      }`}
    >
      {label}: {ok ? 'Pass' : 'Flag'}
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
    <div className="rounded-2xl bg-[#141419] border border-white/[0.06] p-4 flex flex-col md:flex-row md:items-center gap-3">
      <div className="md:w-44 shrink-0">
        <p className="font-display font-bold text-sm text-white flex items-center gap-2">
          {category.name}
          {category.is_shorts && (
            <span className="text-[9px] uppercase px-1.5 py-0.5 rounded bg-[#FE2C55]/20 text-[#FF8DA1] font-bold">
              Shorts
            </span>
          )}
        </p>
        <p className="text-[11px] text-zinc-400">/{category.slug}</p>
      </div>

      <input
        type="text"
        disabled={!canEdit}
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        aria-label={`Search keyword for ${category.name}`}
        className="flex-1 h-9 px-3 rounded-xl bg-[#1D1D24] border border-white/10 text-xs sm:text-sm text-white disabled:opacity-65"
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
                : 'bg-white/[0.05] border-white/10 text-zinc-400'
            }`}
          >
            {category.is_active ? 'Active' : 'Hidden'}
          </button>
          <button
            type="button"
            onClick={onDelete}
            aria-label={`Delete ${category.name}`}
            className="p-1.5 rounded-full text-zinc-400 hover:text-[#FE2C55] hover:bg-[#FE2C55]/10 cursor-pointer"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}
