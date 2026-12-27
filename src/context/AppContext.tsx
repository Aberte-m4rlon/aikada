import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type { User } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';
import type {
  AuthMode,
  CommentEntry,
  FavoriteEntry,
  FollowEntry,
  HistoryEntry,
  LikeEntry,
  NotificationCategory,
  NotificationEntry,
  UserPreferences,
  UserProfile,
  VideoItem,
} from '../types';

const LS_FAVORITES = 'aikada_favorites_v1';
const LS_HISTORY = 'aikada_history_v1';
const LS_PREFS = 'aikada_preferences_v1';
const LS_RECENT_SEARCHES = 'aikada_recent_searches_v1';
const LS_LIKES = 'aikada_likes_v1';
const LS_FOLLOWS = 'aikada_follows_v1';
const LS_COMMENTS = 'aikada_comments_v1';
const LS_NOTIFICATIONS = 'aikada_notifications_v1';

const DEFAULT_PREFS: UserPreferences = {
  preferred_categories: [],
  autoplay_next: true,
  prefer_shorts_muted: true,
  region_code: 'US',
};

export interface ToastMessage {
  id: string;
  text: string;
  tone?: 'default' | 'success' | 'error';
}

export function normalizeCreatorKey(name: string): string {
  return name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'creator';
}

interface AppContextValue {
  user: User | null;
  profile: UserProfile | null;
  isAdmin: boolean;
  hasAnyAdmin: boolean;
  authLoading: boolean;
  signIn: (email: string, password: string) => Promise<{ error?: string }>;
  signUp: (
    email: string,
    password: string,
    displayName?: string,
    username?: string
  ) => Promise<{ error?: string; needsConfirmation?: boolean }>;
  resetPassword: (email: string) => Promise<{ error?: string }>;
  signOut: () => Promise<void>;
  updateDisplayName: (displayName: string) => Promise<{ error?: string }>;
  updateProfileDetails: (patch: {
    display_name?: string;
    username?: string;
    avatar_url?: string;
  }) => Promise<{ error?: string }>;
  claimInitialAdmin: () => Promise<{ ok: boolean; error?: string }>;
  refreshAdminStatus: () => Promise<void>;

  favorites: FavoriteEntry[];
  isFavorite: (videoId: string) => boolean;
  toggleFavorite: (video: VideoItem) => Promise<void>;

  likes: LikeEntry[];
  isLiked: (videoId: string) => boolean;
  toggleLike: (video: VideoItem) => Promise<void>;

  follows: FollowEntry[];
  isFollowingCreator: (creatorName: string) => boolean;
  toggleFollowCreator: (creatorName: string, sampleVideo?: VideoItem | null) => Promise<void>;

  loadComments: (videoId: string) => Promise<CommentEntry[]>;
  addComment: (video: VideoItem, body: string) => Promise<{ entry?: CommentEntry; error?: string }>;
  deleteComment: (videoId: string, commentId: string) => Promise<{ error?: string }>;

  notifications: NotificationEntry[];
  unreadCount: number;
  addNotification: (item: {
    category: NotificationCategory;
    title: string;
    body: string;
    videoData?: VideoItem | null;
    dedupeKey?: string;
  }) => Promise<void>;
  markNotificationRead: (id: string) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
  deleteNotification: (id: string) => Promise<void>;
  clearNotifications: () => Promise<void>;
  seedEpisodeNotifications: (latestVideos: VideoItem[]) => void;

  history: HistoryEntry[];
  getProgress: (videoId: string) => HistoryEntry | undefined;
  recordProgress: (video: VideoItem, progressSeconds: number, durationSeconds: number) => void;
  removeHistoryItem: (videoId: string) => Promise<void>;
  clearHistory: () => Promise<void>;

  preferences: UserPreferences;
  updatePreferences: (patch: Partial<UserPreferences>) => Promise<void>;

  recentSearches: string[];
  addRecentSearch: (term: string) => void;
  removeRecentSearch: (term: string) => void;

  toasts: ToastMessage[];
  pushToast: (text: string, tone?: ToastMessage['tone']) => void;
  dismissToast: (id: string) => void;

  authDialogOpen: boolean;
  authMode: AuthMode;
  setAuthDialogOpen: (open: boolean, mode?: AuthMode) => void;
  setAuthMode: (mode: AuthMode) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeStorage<T>(key: string, value: T) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore storage quota errors
  }
}

function createInitialWelcomeNotification(): NotificationEntry {
  return {
    id: 'sys-welcome-aikada',
    category: 'system',
    title: 'Welcome to AIKADA',
    body: 'Swipe through AI short dramas and save your watchlist.',
    videoData: null,
    isRead: false,
    createdAt: new Date().toISOString(),
    dedupeKey: 'sys-welcome-aikada',
  };
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [hasAnyAdmin, setHasAnyAdmin] = useState(true);
  const [authLoading, setAuthLoading] = useState(true);
  const [authDialogOpen, setAuthDialogOpenState] = useState(false);
  const [authMode, setAuthMode] = useState<AuthMode>('signin');

  const [favorites, setFavorites] = useState<FavoriteEntry[]>(() =>
    readStorage<FavoriteEntry[]>(LS_FAVORITES, [])
  );
  const [likes, setLikes] = useState<LikeEntry[]>(() =>
    readStorage<LikeEntry[]>(LS_LIKES, [])
  );
  const [follows, setFollows] = useState<FollowEntry[]>(() =>
    readStorage<FollowEntry[]>(LS_FOLLOWS, [])
  );
  const [notifications, setNotifications] = useState<NotificationEntry[]>(() => {
    const stored = readStorage<NotificationEntry[]>(LS_NOTIFICATIONS, []);
    if (stored.length > 0) return stored;
    const welcome = [createInitialWelcomeNotification()];
    writeStorage(LS_NOTIFICATIONS, welcome);
    return welcome;
  });
  const [history, setHistory] = useState<HistoryEntry[]>(() =>
    readStorage<HistoryEntry[]>(LS_HISTORY, [])
  );
  const [preferences, setPreferences] = useState<UserPreferences>(() => ({
    ...DEFAULT_PREFS,
    ...readStorage<Partial<UserPreferences>>(LS_PREFS, {}),
  }));
  const [recentSearches, setRecentSearches] = useState<string[]>(() =>
    readStorage<string[]>(LS_RECENT_SEARCHES, [])
  );
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const setAuthDialogOpen = useCallback((open: boolean, mode?: AuthMode) => {
    if (mode) setAuthMode(mode);
    setAuthDialogOpenState(open);
  }, []);

  const pushToast = useCallback((text: string, tone: ToastMessage['tone'] = 'default') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-3), { id, text, tone }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3400);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const refreshAdminStatus = useCallback(async () => {
    if (!supabase) return;
    const { data, error } = await supabase.rpc('has_any_admin');
    if (!error && typeof data === 'boolean') {
      setHasAnyAdmin(data);
    }
  }, []);

  const addNotification = useCallback(
    async (item: {
      category: NotificationCategory;
      title: string;
      body: string;
      videoData?: VideoItem | null;
      dedupeKey?: string;
    }) => {
      const tempId =
        item.dedupeKey || `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const entry: NotificationEntry = {
        id: tempId,
        category: item.category,
        title: item.title,
        body: item.body,
        videoData: item.videoData ?? null,
        isRead: false,
        createdAt: new Date().toISOString(),
        dedupeKey: item.dedupeKey,
      };

      setNotifications((prev) => {
        if (
          item.dedupeKey &&
          prev.some((n) => n.dedupeKey === item.dedupeKey || n.id === item.dedupeKey)
        ) {
          return prev;
        }
        const next = [entry, ...prev].slice(0, 60);
        writeStorage(LS_NOTIFICATIONS, next);
        return next;
      });

      if (supabase && user) {
        try {
          const { data } = await supabase
            .from('user_notifications')
            .insert({
              user_id: user.id,
              category: item.category,
              title: item.title,
              body: item.body,
              video_data: item.videoData ?? null,
              is_read: false,
            })
            .select('id,created_at')
            .single();
          if (data?.id) {
            setNotifications((prev) => {
              const next = prev.map((n) =>
                n.id === tempId
                  ? { ...n, id: data.id as string, createdAt: (data.created_at as string) || n.createdAt }
                  : n
              );
              writeStorage(LS_NOTIFICATIONS, next);
              return next;
            });
          }
        } catch {
          // keep local notification copy
        }
      }
    },
    [user]
  );

  const seedEpisodeNotifications = useCallback(
    (latestVideos: VideoItem[]) => {
      if (!latestVideos.length) return;
      const followKeys = new Set(follows.map((f) => f.creatorKey));
      const candidates = latestVideos.slice(0, 12);

      // Prioritize up to 2 followed creator drops, plus at most 1 highlight for non-followed guests
      const followedDrops = candidates
        .filter((v) => followKeys.has(normalizeCreatorKey(v.channelTitle)))
        .slice(0, 2);
      const highlight = candidates
        .filter((v) => !followKeys.has(normalizeCreatorKey(v.channelTitle)))
        .slice(0, 1);
      const prioritized = [...followedDrops, ...highlight];

      const seen = new Set<string>();
      const fresh: NotificationEntry[] = [];
      for (const v of prioritized) {
        if (seen.has(v.id)) continue;
        seen.add(v.id);
        const dedupeKey = `ep-${v.id}`;
        const isFollowed = followKeys.has(normalizeCreatorKey(v.channelTitle));
        fresh.push({
          id: dedupeKey,
          category: 'episode',
          title: isFollowed ? `New from ${v.channelTitle}` : `New ${v.aiLabel || 'AI Drama'}`,
          body: v.title,
          videoData: v,
          isRead: false,
          createdAt: v.publishedAt || new Date().toISOString(),
          dedupeKey,
        });
      }

      if (!fresh.length) return;
      setNotifications((prev) => {
        const existingKeys = new Set(prev.map((n) => n.dedupeKey || n.id));
        const additions = fresh.filter((n) => !existingKeys.has(n.dedupeKey || n.id));
        if (!additions.length) return prev;
        const next = [...additions, ...prev].slice(0, 60);
        writeStorage(LS_NOTIFICATIONS, next);
        return next;
      });
    },
    [follows]
  );

  const syncUserData = useCallback(
    async (activeUser: User) => {
      if (!supabase) return;

      // Profile
      const { data: profData } = await supabase
        .from('profiles')
        .select('id,username,display_name,avatar_url,role,created_at,updated_at')
        .eq('id', activeUser.id)
        .maybeSingle();

      if (profData) {
        setProfile(profData as UserProfile);
      } else {
        const fallbackName =
          (activeUser.user_metadata?.display_name as string | undefined) ||
          activeUser.email?.split('@')[0] ||
          'Viewer';
        const fallbackUsername =
          (activeUser.user_metadata?.username as string | undefined) ||
          normalizeCreatorKey(fallbackName);
        const { data: created } = await supabase
          .from('profiles')
          .upsert({
            id: activeUser.id,
            display_name: fallbackName,
            username: fallbackUsername,
            role: 'user',
          })
          .select('id,username,display_name,avatar_url,role,created_at,updated_at')
          .maybeSingle();
        if (created) setProfile(created as UserProfile);
      }

      // Favorites sync
      const localFavs = readStorage<FavoriteEntry[]>(LS_FAVORITES, []);
      if (localFavs.length > 0) {
        await supabase.from('favorites').upsert(
          localFavs.map((f) => ({
            user_id: activeUser.id,
            video_id: f.videoId,
            video_data: f.video,
            created_at: f.createdAt,
          })),
          { onConflict: 'user_id,video_id', ignoreDuplicates: true }
        );
      }

      const { data: dbFavs } = await supabase
        .from('favorites')
        .select('video_id,video_data,created_at')
        .eq('user_id', activeUser.id)
        .order('created_at', { ascending: false })
        .limit(100);

      if (dbFavs) {
        const mapped: FavoriteEntry[] = dbFavs
          .filter((r) => r.video_data?.id)
          .map((r) => ({
            videoId: r.video_id as string,
            video: r.video_data as VideoItem,
            createdAt: r.created_at as string,
          }));
        setFavorites(mapped);
        writeStorage(LS_FAVORITES, mapped);
      }

      // Likes sync
      const localLikes = readStorage<LikeEntry[]>(LS_LIKES, []);
      if (localLikes.length > 0) {
        await supabase.from('drama_likes').upsert(
          localLikes.map((l) => ({
            user_id: activeUser.id,
            video_id: l.videoId,
            video_data: l.video,
            created_at: l.createdAt,
          })),
          { onConflict: 'user_id,video_id', ignoreDuplicates: true }
        );
      }

      const { data: dbLikes } = await supabase
        .from('drama_likes')
        .select('video_id,video_data,created_at')
        .eq('user_id', activeUser.id)
        .order('created_at', { ascending: false })
        .limit(120);

      if (dbLikes) {
        const mapped: LikeEntry[] = dbLikes
          .filter((r) => r.video_data?.id)
          .map((r) => ({
            videoId: r.video_id as string,
            video: r.video_data as VideoItem,
            createdAt: r.created_at as string,
          }));
        setLikes(mapped);
        writeStorage(LS_LIKES, mapped);
      }

      // Follows sync
      const localFollows = readStorage<FollowEntry[]>(LS_FOLLOWS, []);
      if (localFollows.length > 0) {
        await supabase.from('creator_follows').upsert(
          localFollows.map((f) => ({
            user_id: activeUser.id,
            creator_key: f.creatorKey,
            creator_name: f.creatorName,
            sample_video: f.sampleVideo ?? null,
            created_at: f.createdAt,
          })),
          { onConflict: 'user_id,creator_key', ignoreDuplicates: true }
        );
      }

      const { data: dbFollows } = await supabase
        .from('creator_follows')
        .select('creator_key,creator_name,sample_video,created_at')
        .eq('user_id', activeUser.id)
        .order('created_at', { ascending: false })
        .limit(100);

      if (dbFollows) {
        const mapped: FollowEntry[] = dbFollows.map((r) => ({
          creatorKey: r.creator_key as string,
          creatorName: r.creator_name as string,
          sampleVideo: (r.sample_video as VideoItem | null) ?? null,
          createdAt: r.created_at as string,
        }));
        setFollows(mapped);
        writeStorage(LS_FOLLOWS, mapped);
      }

      // Watch history sync
      const localHistory = readStorage<HistoryEntry[]>(LS_HISTORY, []);
      if (localHistory.length > 0) {
        await supabase.from('watch_history').upsert(
          localHistory.slice(0, 40).map((h) => ({
            user_id: activeUser.id,
            video_id: h.videoId,
            video_data: h.video,
            progress_seconds: Math.round(h.progressSeconds),
            duration_seconds: Math.round(h.durationSeconds),
            last_watched_at: h.lastWatchedAt,
          })),
          { onConflict: 'user_id,video_id', ignoreDuplicates: true }
        );
      }

      const { data: dbHistory } = await supabase
        .from('watch_history')
        .select('video_id,video_data,progress_seconds,duration_seconds,last_watched_at')
        .eq('user_id', activeUser.id)
        .order('last_watched_at', { ascending: false })
        .limit(80);

      if (dbHistory) {
        const mapped: HistoryEntry[] = dbHistory
          .filter((r) => r.video_data?.id)
          .map((r) => ({
            videoId: r.video_id as string,
            video: r.video_data as VideoItem,
            progressSeconds: Number(r.progress_seconds) || 0,
            durationSeconds: Number(r.duration_seconds) || 0,
            lastWatchedAt: r.last_watched_at as string,
          }));
        setHistory(mapped);
        writeStorage(LS_HISTORY, mapped);
      }

      // Notifications sync
      const { data: dbNotifs } = await supabase
        .from('user_notifications')
        .select('id,category,title,body,video_data,is_read,created_at')
        .eq('user_id', activeUser.id)
        .order('created_at', { ascending: false })
        .limit(60);

      if (dbNotifs && dbNotifs.length > 0) {
        const mapped: NotificationEntry[] = dbNotifs.map((r) => ({
          id: r.id as string,
          category: r.category as NotificationCategory,
          title: r.title as string,
          body: r.body as string,
          videoData: (r.video_data as VideoItem | null) ?? null,
          isRead: Boolean(r.is_read),
          createdAt: r.created_at as string,
        }));
        setNotifications(mapped);
        writeStorage(LS_NOTIFICATIONS, mapped);
      }

      // Preferences sync
      const { data: dbPrefs } = await supabase
        .from('user_preferences')
        .select('preferred_categories,autoplay_next,prefer_shorts_muted,region_code')
        .eq('user_id', activeUser.id)
        .maybeSingle();

      if (dbPrefs) {
        const nextPrefs: UserPreferences = {
          preferred_categories: Array.isArray(dbPrefs.preferred_categories)
            ? (dbPrefs.preferred_categories as string[])
            : [],
          autoplay_next: Boolean(dbPrefs.autoplay_next),
          prefer_shorts_muted: Boolean(dbPrefs.prefer_shorts_muted),
          region_code: (dbPrefs.region_code as string) || 'PH',
        };
        setPreferences(nextPrefs);
        writeStorage(LS_PREFS, nextPrefs);
      }

      await refreshAdminStatus();
    },
    [refreshAdminStatus]
  );

  useEffect(() => {
    if (!supabase) {
      setAuthLoading(false);
      return;
    }

    let mounted = true;
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (!mounted) return;
      setUser(session?.user ?? null);
      if (session?.user) {
        syncUserData(session.user).finally(() => {
          if (mounted) setAuthLoading(false);
        });
      } else {
        setAuthLoading(false);
      }
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
      if (session?.user) {
        void syncUserData(session.user);
      } else {
        setProfile(null);
      }
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [refreshAdminStatus, syncUserData]);

  const signIn = useCallback(
    async (email: string, password: string) => {
      if (!supabase) return { error: 'Supabase is not configured.' };
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) return { error: error.message };
      pushToast('Signed in to AIKADA', 'success');
      return {};
    },
    [pushToast]
  );

  const signUp = useCallback(
    async (email: string, password: string, displayName?: string, username?: string) => {
      if (!supabase) return { error: 'Supabase is not configured.' };
      const cleanName = displayName?.trim() || email.split('@')[0];
      const cleanHandle = username?.trim().replace(/^@/, '') || normalizeCreatorKey(cleanName);
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: { display_name: cleanName, username: cleanHandle },
        },
      });
      if (error) return { error: error.message };
      if (!data.session) {
        return { needsConfirmation: true };
      }
      pushToast('Welcome to AIKADA!', 'success');
      return {};
    },
    [pushToast]
  );

  const resetPassword = useCallback(async (email: string) => {
    if (!supabase) return { error: 'Supabase is not configured.' };
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/?view=auth`,
    });
    if (error) return { error: error.message };
    return {};
  }, []);

  const signOut = useCallback(async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
    setProfile(null);
    pushToast('Signed out');
  }, [pushToast]);

  const updateProfileDetails = useCallback(
    async (patch: { display_name?: string; username?: string; avatar_url?: string }) => {
      if (!supabase || !user) return { error: 'Sign in required' };
      const updatePayload: Record<string, string> = {};
      if (patch.display_name !== undefined) {
        const clean = patch.display_name.trim();
        if (!clean) return { error: 'Display name cannot be empty' };
        updatePayload.display_name = clean;
      }
      if (patch.username !== undefined) {
        const cleanHandle = patch.username.trim().replace(/^@/, '').toLowerCase();
        if (cleanHandle && !/^[a-z0-9._-]{2,32}$/.test(cleanHandle)) {
          return { error: 'Username must be 2–32 characters (letters, numbers, ., _, -).' };
        }
        updatePayload.username = cleanHandle;
      }
      if (patch.avatar_url !== undefined) {
        const cleanUrl = patch.avatar_url.trim();
        if (cleanUrl && !/^https?:\/\//i.test(cleanUrl)) {
          return { error: 'Avatar URL must start with http:// or https://' };
        }
        updatePayload.avatar_url = cleanUrl;
      }

      const { error } = await supabase
        .from('profiles')
        .update(updatePayload)
        .eq('id', user.id);
      if (error) return { error: error.message };
      setProfile((prev) => (prev ? { ...prev, ...updatePayload } : prev));
      pushToast('Profile updated', 'success');
      return {};
    },
    [pushToast, user]
  );

  const updateDisplayName = useCallback(
    async (displayName: string) => updateProfileDetails({ display_name: displayName }),
    [updateProfileDetails]
  );

  const claimInitialAdmin = useCallback(async () => {
    if (!supabase || !user) return { ok: false, error: 'Sign in required first.' };
    const { data, error } = await supabase.rpc('claim_initial_admin');
    if (error) return { ok: false, error: error.message };
    if (data === true) {
      await syncUserData(user);
      pushToast('Admin access granted!', 'success');
      return { ok: true };
    }
    await refreshAdminStatus();
    return { ok: false, error: 'An administrator has already been assigned.' };
  }, [pushToast, refreshAdminStatus, syncUserData, user]);

  const isFavorite = useCallback(
    (videoId: string) => favorites.some((f) => f.videoId === videoId),
    [favorites]
  );

  const toggleFavorite = useCallback(
    async (video: VideoItem) => {
      const exists = favorites.some((f) => f.videoId === video.id);
      let next: FavoriteEntry[];
      if (exists) {
        next = favorites.filter((f) => f.videoId !== video.id);
        pushToast('Removed from Saved Dramas');
      } else {
        next = [
          { videoId: video.id, video, createdAt: new Date().toISOString() },
          ...favorites.filter((f) => f.videoId !== video.id),
        ];
        pushToast('Saved to Watchlist', 'success');
      }
      setFavorites(next);
      writeStorage(LS_FAVORITES, next);

      if (supabase && user) {
        if (exists) {
          await supabase.from('favorites').delete().eq('user_id', user.id).eq('video_id', video.id);
        } else {
          await supabase.from('favorites').upsert(
            {
              user_id: user.id,
              video_id: video.id,
              video_data: video,
              created_at: new Date().toISOString(),
            },
            { onConflict: 'user_id,video_id' }
          );
        }
      }
    },
    [favorites, pushToast, user]
  );

  const isLiked = useCallback(
    (videoId: string) => likes.some((l) => l.videoId === videoId),
    [likes]
  );

  const toggleLike = useCallback(
    async (video: VideoItem) => {
      const exists = likes.some((l) => l.videoId === video.id);
      const next: LikeEntry[] = exists
        ? likes.filter((l) => l.videoId !== video.id)
        : [
            { videoId: video.id, video, createdAt: new Date().toISOString() },
            ...likes.filter((l) => l.videoId !== video.id),
          ];
      setLikes(next);
      writeStorage(LS_LIKES, next);
      if (!exists) pushToast('Liked drama', 'success');

      if (supabase && user) {
        if (exists) {
          await supabase.from('drama_likes').delete().eq('user_id', user.id).eq('video_id', video.id);
        } else {
          await supabase.from('drama_likes').upsert(
            {
              user_id: user.id,
              video_id: video.id,
              video_data: video,
              created_at: new Date().toISOString(),
            },
            { onConflict: 'user_id,video_id' }
          );
        }
      }
    },
    [likes, pushToast, user]
  );

  const isFollowingCreator = useCallback(
    (creatorName: string) => follows.some((f) => f.creatorKey === normalizeCreatorKey(creatorName)),
    [follows]
  );

  const toggleFollowCreator = useCallback(
    async (creatorName: string, sampleVideo?: VideoItem | null) => {
      const creatorKey = normalizeCreatorKey(creatorName);
      const exists = follows.some((f) => f.creatorKey === creatorKey);
      const next: FollowEntry[] = exists
        ? follows.filter((f) => f.creatorKey !== creatorKey)
        : [
            {
              creatorKey,
              creatorName: creatorName.trim() || 'Creator',
              sampleVideo: sampleVideo ?? null,
              createdAt: new Date().toISOString(),
            },
            ...follows.filter((f) => f.creatorKey !== creatorKey),
          ];
      setFollows(next);
      writeStorage(LS_FOLLOWS, next);

      if (exists) {
        pushToast(`Unfollowed ${creatorName}`);
      } else {
        pushToast(`Following ${creatorName}`, 'success');
        void addNotification({
          category: 'follow',
          title: `Following ${creatorName}`,
          body: 'You will see new episodes and stories from this creator in your Following feed and Inbox.',
          videoData: sampleVideo ?? null,
          dedupeKey: `follow-${creatorKey}`,
        });
      }

      if (supabase && user) {
        if (exists) {
          await supabase
            .from('creator_follows')
            .delete()
            .eq('user_id', user.id)
            .eq('creator_key', creatorKey);
        } else {
          await supabase.from('creator_follows').upsert(
            {
              user_id: user.id,
              creator_key: creatorKey,
              creator_name: creatorName.trim() || 'Creator',
              sample_video: sampleVideo ?? null,
              created_at: new Date().toISOString(),
            },
            { onConflict: 'user_id,creator_key' }
          );
        }
      }
    },
    [addNotification, follows, pushToast, user]
  );

  const loadComments = useCallback(async (videoId: string): Promise<CommentEntry[]> => {
    const localMap = readStorage<Record<string, CommentEntry[]>>(LS_COMMENTS, {});
    const localList = localMap[videoId] || [];
    if (!supabase) return localList;

    const { data, error } = await supabase
      .from('drama_comments')
      .select('id,video_id,user_id,author_name,body,likes_count,created_at')
      .eq('video_id', videoId)
      .order('created_at', { ascending: false })
      .limit(80);

    if (error || !data) return localList;

    const remote: CommentEntry[] = data.map((r) => ({
      id: r.id as string,
      videoId: r.video_id as string,
      userId: (r.user_id as string | null) ?? null,
      authorName: r.author_name as string,
      body: r.body as string,
      likesCount: Number(r.likes_count) || 0,
      createdAt: r.created_at as string,
    }));

    const remoteIds = new Set(remote.map((c) => c.id));
    const mergedLocal = localList.filter((c) => c.localOnly && !remoteIds.has(c.id));
    return [...mergedLocal, ...remote];
  }, []);

  const addComment = useCallback(
    async (
      video: VideoItem,
      body: string
    ): Promise<{ entry?: CommentEntry; error?: string }> => {
      const clean = body.trim();
      if (!clean) return { error: 'Please write a comment first.' };
      if (clean.length > 500) return { error: 'Comments must be 500 characters or fewer.' };

      const authorName =
        profile?.display_name ||
        profile?.username ||
        user?.email?.split('@')[0] ||
        'Guest Viewer';

      if (supabase && user) {
        const { data, error } = await supabase
          .from('drama_comments')
          .insert({
            video_id: video.id,
            user_id: user.id,
            author_name: authorName,
            body: clean,
          })
          .select('id,video_id,user_id,author_name,body,likes_count,created_at')
          .single();

        if (error) return { error: error.message };

        const entry: CommentEntry = {
          id: data.id as string,
          videoId: data.video_id as string,
          userId: data.user_id as string,
          authorName: data.author_name as string,
          body: data.body as string,
          likesCount: Number(data.likes_count) || 0,
          createdAt: data.created_at as string,
        };
        void addNotification({
          category: 'activity',
          title: 'Comment posted',
          body: `You commented on "${video.title.slice(0, 64)}"`,
          videoData: video,
        });
        pushToast('Comment posted', 'success');
        return { entry };
      }

      // Guest localStorage fallback
      const localEntry: CommentEntry = {
        id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        videoId: video.id,
        userId: null,
        authorName,
        body: clean,
        likesCount: 0,
        createdAt: new Date().toISOString(),
        localOnly: true,
      };
      const localMap = readStorage<Record<string, CommentEntry[]>>(LS_COMMENTS, {});
      localMap[video.id] = [localEntry, ...(localMap[video.id] || [])].slice(0, 50);
      writeStorage(LS_COMMENTS, localMap);
      void addNotification({
        category: 'activity',
        title: 'Comment saved locally',
        body: `Your note on "${video.title.slice(0, 64)}" was saved on this device. Sign in to post publicly.`,
        videoData: video,
      });
      pushToast('Comment saved locally', 'success');
      return { entry: localEntry };
    },
    [addNotification, profile?.display_name, profile?.username, pushToast, user]
  );

  const deleteComment = useCallback(
    async (videoId: string, commentId: string): Promise<{ error?: string }> => {
      if (commentId.startsWith('local-')) {
        const localMap = readStorage<Record<string, CommentEntry[]>>(LS_COMMENTS, {});
        localMap[videoId] = (localMap[videoId] || []).filter((c) => c.id !== commentId);
        writeStorage(LS_COMMENTS, localMap);
        pushToast('Comment removed');
        return {};
      }
      if (!supabase || !user) return { error: 'Sign in required' };
      const { error } = await supabase.from('drama_comments').delete().eq('id', commentId);
      if (error) return { error: error.message };
      pushToast('Comment deleted');
      return {};
    },
    [pushToast, user]
  );

  const markNotificationRead = useCallback(
    async (id: string) => {
      setNotifications((prev) => {
        const next = prev.map((n) => (n.id === id ? { ...n, isRead: true } : n));
        writeStorage(LS_NOTIFICATIONS, next);
        return next;
      });
      if (supabase && user && /^[0-9a-f-]{36}$/i.test(id)) {
        await supabase
          .from('user_notifications')
          .update({ is_read: true })
          .eq('id', id)
          .eq('user_id', user.id);
      }
    },
    [user]
  );

  const markAllNotificationsRead = useCallback(async () => {
    setNotifications((prev) => {
      const next = prev.map((n) => ({ ...n, isRead: true }));
      writeStorage(LS_NOTIFICATIONS, next);
      return next;
    });
    if (supabase && user) {
      await supabase
        .from('user_notifications')
        .update({ is_read: true })
        .eq('user_id', user.id);
    }
    pushToast('All notifications marked read');
  }, [pushToast, user]);

  const deleteNotification = useCallback(
    async (id: string) => {
      setNotifications((prev) => {
        const next = prev.filter((n) => n.id !== id);
        writeStorage(LS_NOTIFICATIONS, next);
        return next;
      });
      if (supabase && user && /^[0-9a-f-]{36}$/i.test(id)) {
        await supabase
          .from('user_notifications')
          .delete()
          .eq('id', id)
          .eq('user_id', user.id);
      }
    },
    [user]
  );

  const clearNotifications = useCallback(async () => {
    setNotifications([]);
    writeStorage(LS_NOTIFICATIONS, []);
    if (supabase && user) {
      await supabase.from('user_notifications').delete().eq('user_id', user.id);
    }
    pushToast('Inbox cleared');
  }, [pushToast, user]);

  const getProgress = useCallback(
    (videoId: string) => history.find((h) => h.videoId === videoId),
    [history]
  );

  const recordProgress = useCallback(
    (video: VideoItem, progressSeconds: number, durationSeconds: number) => {
      const now = new Date().toISOString();
      const safeProgress = Math.max(0, Math.floor(progressSeconds));
      const safeDuration = Math.max(0, Math.floor(durationSeconds || video.durationSeconds || 0));

      setHistory((prev) => {
        const entry: HistoryEntry = {
          videoId: video.id,
          video,
          progressSeconds: safeProgress,
          durationSeconds: safeDuration,
          lastWatchedAt: now,
        };
        const next = [entry, ...prev.filter((h) => h.videoId !== video.id)].slice(0, 80);
        writeStorage(LS_HISTORY, next);
        return next;
      });

      if (supabase && user) {
        void supabase.from('watch_history').upsert(
          {
            user_id: user.id,
            video_id: video.id,
            video_data: video,
            progress_seconds: safeProgress,
            duration_seconds: safeDuration,
            last_watched_at: now,
          },
          { onConflict: 'user_id,video_id' }
        );
      }
    },
    [user]
  );

  const removeHistoryItem = useCallback(
    async (videoId: string) => {
      setHistory((prev) => {
        const next = prev.filter((h) => h.videoId !== videoId);
        writeStorage(LS_HISTORY, next);
        return next;
      });
      if (supabase && user) {
        await supabase
          .from('watch_history')
          .delete()
          .eq('user_id', user.id)
          .eq('video_id', videoId);
      }
      pushToast('Removed from watch history');
    },
    [pushToast, user]
  );

  const clearHistory = useCallback(async () => {
    setHistory([]);
    writeStorage(LS_HISTORY, []);
    if (supabase && user) {
      await supabase.from('watch_history').delete().eq('user_id', user.id);
    }
    pushToast('Watch history cleared');
  }, [pushToast, user]);

  const updatePreferences = useCallback(
    async (patch: Partial<UserPreferences>) => {
      const next: UserPreferences = { ...preferences, ...patch };
      setPreferences(next);
      writeStorage(LS_PREFS, next);
      if (supabase && user) {
        await supabase.from('user_preferences').upsert(
          {
            user_id: user.id,
            preferred_categories: next.preferred_categories,
            autoplay_next: next.autoplay_next,
            prefer_shorts_muted: next.prefer_shorts_muted,
            region_code: next.region_code,
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'user_id' }
        );
      }
    },
    [preferences, user]
  );

  const addRecentSearch = useCallback((term: string) => {
    const clean = term.trim();
    if (!clean) return;
    setRecentSearches((prev) => {
      const next = [clean, ...prev.filter((t) => t.toLowerCase() !== clean.toLowerCase())].slice(
        0,
        8
      );
      writeStorage(LS_RECENT_SEARCHES, next);
      return next;
    });
  }, []);

  const removeRecentSearch = useCallback((term: string) => {
    setRecentSearches((prev) => {
      const next = prev.filter((t) => t !== term);
      writeStorage(LS_RECENT_SEARCHES, next);
      return next;
    });
  }, []);

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.isRead).length,
    [notifications]
  );

  const value = useMemo<AppContextValue>(
    () => ({
      user,
      profile,
      isAdmin: profile?.role === 'admin',
      hasAnyAdmin,
      authLoading,
      signIn,
      signUp,
      resetPassword,
      signOut,
      updateDisplayName,
      updateProfileDetails,
      claimInitialAdmin,
      refreshAdminStatus,
      favorites,
      isFavorite,
      toggleFavorite,
      likes,
      isLiked,
      toggleLike,
      follows,
      isFollowingCreator,
      toggleFollowCreator,
      loadComments,
      addComment,
      deleteComment,
      notifications,
      unreadCount,
      addNotification,
      markNotificationRead,
      markAllNotificationsRead,
      deleteNotification,
      clearNotifications,
      seedEpisodeNotifications,
      history,
      getProgress,
      recordProgress,
      removeHistoryItem,
      clearHistory,
      preferences,
      updatePreferences,
      recentSearches,
      addRecentSearch,
      removeRecentSearch,
      toasts,
      pushToast,
      dismissToast,
      authDialogOpen,
      authMode,
      setAuthDialogOpen,
      setAuthMode,
    }),
    [
      user,
      profile,
      hasAnyAdmin,
      authLoading,
      signIn,
      signUp,
      resetPassword,
      signOut,
      updateDisplayName,
      updateProfileDetails,
      claimInitialAdmin,
      refreshAdminStatus,
      favorites,
      isFavorite,
      toggleFavorite,
      likes,
      isLiked,
      toggleLike,
      follows,
      isFollowingCreator,
      toggleFollowCreator,
      loadComments,
      addComment,
      deleteComment,
      notifications,
      unreadCount,
      addNotification,
      markNotificationRead,
      markAllNotificationsRead,
      deleteNotification,
      clearNotifications,
      seedEpisodeNotifications,
      history,
      getProgress,
      recordProgress,
      removeHistoryItem,
      clearHistory,
      preferences,
      updatePreferences,
      recentSearches,
      addRecentSearch,
      removeRecentSearch,
      toasts,
      pushToast,
      dismissToast,
      authDialogOpen,
      authMode,
      setAuthDialogOpen,
    ]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
