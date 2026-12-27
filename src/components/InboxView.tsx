import { useMemo, useState } from 'react';
import {
  Bell,
  CheckCheck,
  Film,
  Info,
  MessageCircle,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { formatRelativeDate } from '../lib/format';
import type { NotificationCategory, NotificationEntry, VideoItem } from '../types';

interface InboxViewProps {
  onOpenDetails: (video: VideoItem) => void;
  onOpenDiscover: () => void;
}

type InboxTab = 'all' | NotificationCategory;

export function InboxView({ onOpenDetails, onOpenDiscover }: InboxViewProps) {
  const {
    notifications,
    unreadCount,
    markNotificationRead,
    markAllNotificationsRead,
    deleteNotification,
    clearNotifications,
  } = useApp();

  const [tab, setTab] = useState<InboxTab>('all');

  const filtered = useMemo(
    () => (tab === 'all' ? notifications : notifications.filter((n) => n.category === tab)),
    [notifications, tab]
  );

  const tabs: { id: InboxTab; label: string; count?: number }[] = [
    { id: 'all', label: 'All', count: unreadCount },
    { id: 'episode', label: 'Episodes' },
    { id: 'follow', label: 'Follows' },
    { id: 'activity', label: 'Activity' },
    { id: 'system', label: 'System' },
  ];

  const renderBadgeIcon = (category: NotificationCategory) => {
    switch (category) {
      case 'episode':
        return (
          <span className="w-10 h-10 rounded-2xl bg-[#FE2C55]/20 border border-[#FE2C55]/35 text-[#FE2C55] flex items-center justify-center shrink-0">
            <Film className="w-5 h-5" />
          </span>
        );
      case 'follow':
        return (
          <span className="w-10 h-10 rounded-2xl bg-emerald-500/20 border border-emerald-400/35 text-emerald-300 flex items-center justify-center shrink-0">
            <UserPlus className="w-5 h-5" />
          </span>
        );
      case 'activity':
        return (
          <span className="w-10 h-10 rounded-2xl bg-[#FFB800]/20 border border-[#FFB800]/35 text-[#FFB800] flex items-center justify-center shrink-0">
            <MessageCircle className="w-5 h-5" />
          </span>
        );
      default:
        return (
          <span className="w-10 h-10 rounded-2xl bg-white/10 border border-white/15 text-zinc-200 flex items-center justify-center shrink-0">
            <Info className="w-5 h-5" />
          </span>
        );
    }
  };

  const handleOpenItem = (n: NotificationEntry) => {
    if (!n.isRead) void markNotificationRead(n.id);
    if (n.videoData) onOpenDetails(n.videoData);
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2.5 font-display font-extrabold text-2xl sm:text-3xl text-white">
            <Bell className="w-7 h-7 text-[#FE2C55]" aria-hidden="true" />
            Inbox
            {unreadCount > 0 && (
              <span className="px-2.5 py-0.5 rounded-full bg-[#FE2C55] text-xs font-extrabold text-white tabular-nums">
                {unreadCount}
              </span>
            )}
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-zinc-400">
            New episodes, followed creators, comment activity, and system updates.
          </p>
        </div>

        {notifications.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={() => void markAllNotificationsRead()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#1D1D24] hover:bg-[#262630] border border-white/10 text-xs font-bold text-white cursor-pointer"
              >
                <CheckCheck className="w-4 h-4 text-[#FE2C55]" />
                Mark all read
              </button>
            )}
            <button
              type="button"
              onClick={() => void clearNotifications()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#FE2C55]/12 hover:bg-[#FE2C55]/25 border border-[#FE2C55]/30 text-xs font-bold text-[#FF8DA1] cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Clear all
            </button>
          </div>
        )}
      </div>

      {/* Filter Tabs with underline indicator */}
      <div
        role="tablist"
        aria-label="Notification categories"
        className="flex items-center gap-2 overflow-x-auto no-scrollbar border-b border-white/[0.08]"
      >
        {tabs.map((t) => {
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTab(t.id)}
              className={`shrink-0 inline-flex items-center gap-1.5 px-3 py-2.5 text-xs sm:text-sm font-bold whitespace-nowrap transition cursor-pointer ${
                active ? 'pine-tab-active text-white' : 'text-zinc-400 hover:text-white'
              }`}
            >
              {t.label}
              {t.id === 'all' && t.count && t.count > 0 ? (
                <span className="px-1.5 py-0.2 rounded-full bg-[#FE2C55] text-[10px] text-white tabular-nums">
                  {t.count}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>

      {/* Notifications List or Empty State */}
      {filtered.length === 0 ? (
        <div className="rounded-3xl bg-[#141419] border border-white/[0.07] py-16 px-6 text-center">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-[#1D1D24] border border-white/10 flex items-center justify-center text-zinc-500 mb-4">
            <Bell className="w-7 h-7" />
          </div>
          <h2 className="font-display font-bold text-lg text-white">You&apos;re all caught up</h2>
          <p className="mt-1.5 text-xs sm:text-sm text-zinc-400 max-w-sm mx-auto">
            {tab === 'all'
              ? 'No notifications yet. Follow AI drama creators or comment on episodes to stay updated.'
              : `No ${tab} notifications right now.`}
          </p>
          <button
            type="button"
            onClick={onOpenDiscover}
            className="mt-5 px-6 py-2.5 rounded-full brand-gradient text-xs sm:text-sm font-bold text-white brand-glow cursor-pointer"
          >
            Discover New Dramas
          </button>
        </div>
      ) : (
        <ul className="space-y-2.5">
          {filtered.map((n) => (
            <li
              key={n.id}
              className={`group flex items-start gap-3 p-3.5 rounded-2xl border transition ${
                n.isRead
                  ? 'bg-[#141419]/80 border-white/[0.05]'
                  : 'bg-[#141419] border-[#FE2C55]/35 shadow-md'
              }`}
            >
              <button
                type="button"
                onClick={() => handleOpenItem(n)}
                className="flex items-start gap-3 flex-1 min-w-0 text-left cursor-pointer"
              >
                {n.videoData ? (
                  <div className="relative w-14 aspect-[2/3] rounded-xl overflow-hidden bg-black shrink-0 border border-white/10">
                    <img
                      src={n.videoData.thumbnail}
                      alt=""
                      loading="lazy"
                      className="w-full h-full object-cover"
                    />
                  </div>
                ) : (
                  renderBadgeIcon(n.category)
                )}

                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center gap-2">
                    {!n.isRead && (
                      <span
                        aria-label="Unread"
                        className="w-2 h-2 rounded-full bg-[#FE2C55] shrink-0"
                      />
                    )}
                    <p className="font-display font-bold text-sm text-white truncate">
                      {n.title}
                    </p>
                  </div>
                  <p className="text-xs text-zinc-300 leading-relaxed line-clamp-2">{n.body}</p>
                  <p className="text-[11px] text-zinc-500">
                    {formatRelativeDate(n.createdAt)} ·{' '}
                    <span className="capitalize">{n.category}</span>
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => void deleteNotification(n.id)}
                aria-label={`Dismiss notification: ${n.title}`}
                className="p-1.5 rounded-full text-zinc-500 hover:text-[#FE2C55] hover:bg-[#FE2C55]/10 transition cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
