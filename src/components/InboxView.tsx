import { useMemo, useState } from 'react';
import { Bell, Film, Info, MessageCircle, UserPlus, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { formatRelativeDate } from '../lib/format';
import type { NotificationCategory, NotificationEntry, VideoItem } from '../types';

interface InboxViewProps {
  onOpenDetails: (video: VideoItem) => void;
  onOpenDiscover: () => void;
}

type InboxTab = 'all' | 'episodes' | 'activity';

export function InboxView({ onOpenDetails, onOpenDiscover }: InboxViewProps) {
  const {
    notifications,
    unreadCount,
    markNotificationRead,
    markAllNotificationsRead,
    deleteNotification,
  } = useApp();

  const [tab, setTab] = useState<InboxTab>('all');

  const filtered = useMemo(() => {
    if (tab === 'episodes') return notifications.filter((n) => n.category === 'episode');
    if (tab === 'activity') return notifications.filter((n) => n.category !== 'episode');
    return notifications;
  }, [notifications, tab]);

  const renderIcon = (category: NotificationCategory) => {
    if (category === 'episode') return <Film className="w-4 h-4 text-[#FE2C55]" />;
    if (category === 'follow') return <UserPlus className="w-4 h-4 text-emerald-400" />;
    if (category === 'activity') return <MessageCircle className="w-4 h-4 text-[#FFB800]" />;
    return <Info className="w-4 h-4 text-zinc-300" />;
  };

  const handleOpen = (n: NotificationEntry) => {
    if (!n.isRead) void markNotificationRead(n.id);
    if (n.videoData) onOpenDetails(n.videoData);
  };

  return (
    <div className="max-w-2xl space-y-5">
      <div className="flex items-center justify-between gap-3">
        <h1 className="font-display font-extrabold text-2xl text-white">Inbox</h1>
        {unreadCount > 0 && (
          <button
            type="button"
            onClick={() => void markAllNotificationsRead()}
            className="text-xs font-bold text-[#FE2C55] hover:text-white cursor-pointer"
          >
            Mark read
          </button>
        )}
      </div>

      <div
        role="tablist"
        aria-label="Notifications"
        className="flex items-center gap-5 border-b border-white/[0.07]"
      >
        {(
          [
            { id: 'all', label: 'All' },
            { id: 'episodes', label: 'Episodes' },
            { id: 'activity', label: 'Activity' },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={`py-2.5 text-sm font-bold transition cursor-pointer ${
              tab === t.id ? 'pine-tab-active text-white' : 'text-zinc-400 hover:text-white'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="py-20 text-center space-y-3">
          <Bell className="w-8 h-8 mx-auto text-zinc-600" />
          <p className="text-sm font-bold text-white">No notifications</p>
          <button
            type="button"
            onClick={onOpenDiscover}
            className="px-5 py-2 rounded-full bg-[#FE2C55] text-white text-xs font-bold cursor-pointer"
          >
            Discover
          </button>
        </div>
      ) : (
        <ul className="divide-y divide-white/[0.06]">
          {filtered.map((n) => (
            <li key={n.id} className="flex items-center gap-3 py-3">
              <button
                type="button"
                onClick={() => handleOpen(n)}
                className="flex items-center gap-3 flex-1 min-w-0 text-left cursor-pointer"
              >
                {n.videoData ? (
                  <img
                    src={n.videoData.thumbnail}
                    alt=""
                    loading="lazy"
                    className="w-11 aspect-[2/3] rounded-lg object-cover shrink-0 bg-[#141419]"
                  />
                ) : (
                  <span className="w-10 h-10 rounded-full bg-[#141419] flex items-center justify-center shrink-0">
                    {renderIcon(n.category)}
                  </span>
                )}

                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    {!n.isRead && (
                      <span
                        aria-label="Unread"
                        className="w-2 h-2 rounded-full bg-[#FE2C55] shrink-0"
                      />
                    )}
                    <p className="text-sm font-bold text-white truncate">{n.title}</p>
                  </div>
                  <p className="text-xs text-zinc-400 line-clamp-1 mt-0.5">{n.body}</p>
                  <p className="text-[11px] text-zinc-600 mt-0.5">
                    {formatRelativeDate(n.createdAt)}
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => void deleteNotification(n.id)}
                aria-label="Dismiss"
                className="p-1.5 text-zinc-600 hover:text-zinc-300 cursor-pointer shrink-0"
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
