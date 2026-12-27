import { useMemo, useState, type ReactNode } from 'react';
import { Bell, Film, Info, MessageCircle, UserPlus, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { formatCleanTitle, formatRelativeDate } from '../lib/format';
import type { NotificationCategory, NotificationEntry, VideoItem } from '../types';

interface InboxViewProps {
  onOpenDetails: (video: VideoItem) => void;
  onOpenDiscover: () => void;
}

type InboxTab = 'all' | 'episodes' | 'activity';

export function InboxView({ onOpenDetails, onOpenDiscover }: InboxViewProps) {
  const {
    notifications,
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

  const hasUnreadInTab = filtered.some((n) => !n.isRead);

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      <div className="flex items-center justify-between gap-3">
        <h1 className="font-display font-extrabold text-2xl text-white">Inbox</h1>
        {hasUnreadInTab && (
          <button
            type="button"
            onClick={() => void markAllNotificationsRead()}
            className="min-h-[36px] px-2 text-xs font-bold text-[#FE2C55] hover:text-white cursor-pointer"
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
            Explore Dramas
          </button>
        </div>
      ) : (
        <ul className="divide-y divide-white/[0.06]">
          {filtered.map((n) => (
            <InboxRow
              key={n.id}
              entry={n}
              renderIcon={renderIcon}
              onOpen={() => handleOpen(n)}
              onDelete={() => void deleteNotification(n.id)}
            />
          ))}
        </ul>
      )}
    </div>
  );
}

function InboxRow({
  entry: n,
  renderIcon,
  onOpen,
  onDelete,
}: {
  entry: NotificationEntry;
  renderIcon: (c: NotificationCategory) => ReactNode;
  onOpen: () => void;
  onDelete: () => void;
}) {
  const [imgFailed, setImgFailed] = useState(false);
  const displayBody = n.videoData ? formatCleanTitle(n.body) : n.body;

  return (
    <li className="flex items-start gap-3 py-3.5">
      <button
        type="button"
        onClick={onOpen}
        className="flex items-start gap-3 flex-1 min-w-0 text-left cursor-pointer"
      >
        {n.videoData && n.videoData.thumbnail && !imgFailed ? (
          <img
            src={n.videoData.thumbnail}
            alt=""
            loading="lazy"
            onError={() => setImgFailed(true)}
            className="w-16 aspect-video rounded-lg object-cover shrink-0 bg-[#141419] mt-0.5"
          />
        ) : (
          <span className="w-10 h-10 rounded-full bg-[#141419] flex items-center justify-center shrink-0">
            {renderIcon(n.category)}
          </span>
        )}

        <div className="min-w-0 flex-1">
          <div className="flex items-start gap-2">
            {!n.isRead && (
              <span
                aria-label="Unread"
                className="w-2 h-2 rounded-full bg-[#FE2C55] shrink-0 mt-1.5"
              />
            )}
            <p className="text-sm font-bold text-white line-clamp-2 leading-snug">{n.title}</p>
          </div>
          <p className="text-xs text-zinc-400 line-clamp-2 mt-0.5 leading-relaxed">{displayBody}</p>
          <p className="text-[11px] text-zinc-500 mt-1">
            {formatRelativeDate(n.createdAt)}
          </p>
        </div>
      </button>

      <button
        type="button"
        onClick={onDelete}
        aria-label="Dismiss"
        className="w-9 h-9 rounded-full flex items-center justify-center text-zinc-500 hover:text-zinc-200 hover:bg-white/[0.06] cursor-pointer shrink-0"
      >
        <X className="w-4 h-4" />
      </button>
    </li>
  );
}
