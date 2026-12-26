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
  FavoriteEntry,
  HistoryEntry,
  UserPreferences,
  UserProfile,
  VideoItem,
} from '../types';

const LS_FAVORITES = 'aikada_favorites_v1';
const LS_HISTORY = 'aikada_history_v1';
const LS_PREFS = 'aikada_preferences_v1';
const LS_RECENT_SEARCHES = 'aikada_recent_searches_v1';

const DEFAULT_PREFS: UserPreferences = {
  preferred_categories: [],
  autoplay_next: true,
  prefer_shorts_muted: false,
  region_code: 'PH',
};

export interface ToastMessage {
  id: string;
  text: string;
  tone?: 'default' | 'success' | 'error';
}

interface AppContextValue {
  user: User | null;
  profile: UserProfile | null;
  isAdmin: boolean;
  hasAnyAdmin: boolean;
  authLoading: boolean;
  signIn: (email: string, password: string) => Promise<{ error?: string }>;
  signUp: (email: string, password: string, displayName?: string) => Promise<{ error?: string; needsConfirmation?: boolean }>;
  signOut: () => Promise<void>;
  updateDisplayName: (displayName: string) => Promise<{ error?: string }>;
  claimInitialAdmin: () => Promise<{ ok: boolean; error?: string }>;
  refreshAdminStatus: () => Promise<void>;

  favorites: FavoriteEntry[];
  isFavorite: (videoId: string) => boolean;
  toggleFavorite: (video: VideoItem) => Promise<void>;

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
  setAuthDialogOpen: (open: boolean) => void;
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

export function AppProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [hasAnyAdmin, setHasAnyAdmin] = useState(true);
  const [authLoading, setAuthLoading] = useState(true);
  const [authDialogOpen, setAuthDialogOpen] = useState(false);

  const [favorites, setFavorites] = useState<FavoriteEntry[]>(() =>
    readStorage<FavoriteEntry[]>(LS_FAVORITES, [])
  );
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

  const pushToast = useCallback((text: string, tone: ToastMessage['tone'] = 'default') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-3), { id, text, tone }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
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

  const syncUserData = useCallback(async (activeUser: User) => {
    if (!supabase) return;

    // Fetch profile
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
      const { data: created } = await supabase
        .from('profiles')
        .upsert({ id: activeUser.id, display_name: fallbackName, role: 'user' })
        .select('id,username,display_name,avatar_url,role,created_at,updated_at')
        .maybeSingle();
      if (created) setProfile(created as UserProfile);
    }

    // Merge local favorites into Supabase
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

    // Merge local history into Supabase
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

    // Load preferences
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
  }, [refreshAdminStatus]);

  useEffect(() => {
    refreshAdminStatus();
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
        syncUserData(session.user);
      } else {
        setProfile(null);
      }
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [refreshAdminStatus, syncUserData]);

  const signIn = useCallback(async (email: string, password: string) => {
    if (!supabase) return { error: 'Supabase is not configured.' };
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) return { error: error.message };
    pushToast('Signed in to AIKADA', 'success');
    return {};
  }, [pushToast]);

  const signUp = useCallback(
    async (email: string, password: string, displayName?: string) => {
      if (!supabase) return { error: 'Supabase is not configured.' };
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: { display_name: displayName || email.split('@')[0] },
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

  const signOut = useCallback(async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
    setProfile(null);
    pushToast('Signed out');
  }, [pushToast]);

  const updateDisplayName = useCallback(
    async (displayName: string) => {
      if (!supabase || !user) return { error: 'Sign in required' };
      const clean = displayName.trim();
      if (!clean) return { error: 'Display name cannot be empty' };
      const { error } = await supabase
        .from('profiles')
        .update({ display_name: clean })
        .eq('id', user.id);
      if (error) return { error: error.message };
      setProfile((prev) => (prev ? { ...prev, display_name: clean } : prev));
      pushToast('Profile updated', 'success');
      return {};
    },
    [pushToast, user]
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
        pushToast('Removed from Favorites');
      } else {
        next = [
          { videoId: video.id, video, createdAt: new Date().toISOString() },
          ...favorites.filter((f) => f.videoId !== video.id),
        ];
        pushToast('Saved to Favorites', 'success');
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

  const value = useMemo<AppContextValue>(
    () => ({
      user,
      profile,
      isAdmin: profile?.role === 'admin',
      hasAnyAdmin,
      authLoading,
      signIn,
      signUp,
      signOut,
      updateDisplayName,
      claimInitialAdmin,
      refreshAdminStatus,
      favorites,
      isFavorite,
      toggleFavorite,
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
      setAuthDialogOpen,
    }),
    [
      user,
      profile,
      hasAnyAdmin,
      authLoading,
      signIn,
      signUp,
      signOut,
      updateDisplayName,
      claimInitialAdmin,
      refreshAdminStatus,
      favorites,
      isFavorite,
      toggleFavorite,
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
    ]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
