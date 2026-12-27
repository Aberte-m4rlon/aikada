import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { Loader2, MessageCircle, Send, Trash2, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { formatCleanTitle, formatRelativeDate } from '../lib/format';
import type { CommentEntry, VideoItem } from '../types';

interface CommentsSheetProps {
  video: VideoItem | null;
  onClose: () => void;
}

export function CommentsSheet({ video, onClose }: CommentsSheetProps) {
  const { user, profile, isAdmin, loadComments, addComment, deleteComment, setAuthDialogOpen } =
    useApp();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const inputId = useId();
  const hintId = useId();
  const headingId = useId();

  const [comments, setComments] = useState<CommentEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [draft, setDraft] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (video) {
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [video]);

  useEffect(() => {
    if (!video) return;
    let active = true;
    setLoading(true);
    setError(null);
    setDraft('');
    loadComments(video.id)
      .then((list) => {
        if (active) setComments(list);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [loadComments, video]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!video) return;
    const clean = draft.trim();
    if (!clean) {
      setError('Please write a comment before posting.');
      return;
    }
    if (clean.length > 500) {
      setError('Comments must be 500 characters or fewer.');
      return;
    }
    setSubmitting(true);
    setError(null);
    const res = await addComment(video, clean);
    setSubmitting(false);
    if (res.error) {
      setError(res.error);
      return;
    }
    if (res.entry) {
      setComments((prev) => [res.entry!, ...prev.filter((c) => c.id !== res.entry!.id)]);
    }
    setDraft('');
  };

  const handleDelete = async (comment: CommentEntry) => {
    if (!video) return;
    const res = await deleteComment(video.id, comment.id);
    if (!res.error) {
      setComments((prev) => prev.filter((c) => c.id !== comment.id));
    }
  };

  const displayAuthor = profile?.display_name || profile?.username || user?.email?.split('@')[0];

  return (
    <dialog
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      closedby="any"
      aria-labelledby={headingId}
      onClose={onClose}
      className="pine-sheet-dialog"
    >
      {video && (
        <div className="pine-sheet flex flex-col w-full h-full max-h-[86dvh] lg:max-h-[100dvh] rounded-t-3xl lg:rounded-none lg:rounded-l-3xl bg-[#141419] border-t lg:border-t-0 lg:border-l border-white/10 shadow-2xl overflow-hidden">
          {/* Drag indicator on mobile */}
          <div aria-hidden="true" className="lg:hidden flex justify-center pt-2.5 pb-1">
            <span className="w-10 h-1 rounded-full bg-white/20" />
          </div>

          <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-white/[0.08]">
            <div className="min-w-0">
              <h2
                id={headingId}
                className="font-display font-bold text-base text-white flex items-center gap-2"
              >
                <MessageCircle className="w-4 h-4 text-[#FE2C55]" aria-hidden="true" />
                <span>{comments.length} Comments</span>
              </h2>
              <p className="text-[11px] text-zinc-400 truncate mt-0.5">{formatCleanTitle(video.title)}</p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close comments"
              className="w-10 h-10 rounded-full bg-white/[0.07] hover:bg-white/[0.15] text-zinc-200 flex items-center justify-center transition cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
            {loading ? (
              <div className="flex flex-col items-center justify-center py-12 text-zinc-400 gap-2">
                <Loader2 className="w-6 h-6 text-[#FE2C55] animate-spin" />
                <span className="text-xs">Loading comments...</span>
              </div>
            ) : comments.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 text-center">
                <div className="w-12 h-12 rounded-2xl bg-white/[0.05] border border-white/[0.08] flex items-center justify-center text-zinc-400 mb-3">
                  <MessageCircle className="w-6 h-6" />
                </div>
                <p className="font-semibold text-sm text-white">No comments yet</p>
                <p className="text-xs text-zinc-400 mt-1 max-w-xs">
                  Share your favorite twist or moment from this AI drama.
                </p>
              </div>
            ) : (
              comments.map((comment) => {
                const canDelete =
                  isAdmin ||
                  comment.localOnly ||
                  (user && comment.userId && comment.userId === user.id);
                const initial = (comment.authorName || 'A').charAt(0).toUpperCase();
                return (
                  <article key={comment.id} className="flex items-start gap-3 group">
                    <div
                      aria-hidden="true"
                      className="w-9 h-9 rounded-full bg-gradient-to-br from-[#FE2C55] to-[#FF6B5B] text-white text-xs font-extrabold flex items-center justify-center shrink-0"
                    >
                      {initial}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="text-xs font-bold text-zinc-200 truncate">
                            {comment.authorName}
                          </span>
                          <span className="text-[11px] text-zinc-500 shrink-0">
                            {formatRelativeDate(comment.createdAt)}
                          </span>
                          {comment.localOnly && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-white/[0.06] text-zinc-400 shrink-0">
                              Local
                            </span>
                          )}
                        </div>
                        {canDelete && (
                          <button
                            type="button"
                            onClick={() => void handleDelete(comment)}
                            aria-label={`Delete comment by ${comment.authorName}`}
                            className="p-1.5 rounded-full text-zinc-500 hover:text-[#FE2C55] hover:bg-[#FE2C55]/10 transition cursor-pointer shrink-0"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                      <p className="text-sm text-zinc-100 mt-1 leading-relaxed break-words">
                        {comment.body}
                      </p>
                    </div>
                  </article>
                );
              })
            )}
          </div>

          <form
            onSubmit={handleSubmit}
            className="border-t border-white/[0.08] bg-[#0B0B0E] px-4 py-3 pb-safe"
            noValidate
          >
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <label htmlFor={inputId} className="text-[11px] font-semibold text-zinc-400">
                {user ? `Commenting as ${displayAuthor}` : 'Commenting as Guest (saved on this device)'}
              </label>
              <span id={hintId} className="text-[11px] text-zinc-500 tabular-nums">
                {draft.length}/500
              </span>
            </div>

            {!user && (
              <p className="text-[11px] text-zinc-400 mb-2">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    setAuthDialogOpen(true, 'signin');
                  }}
                  className="text-[#FE2C55] hover:underline font-semibold cursor-pointer"
                >
                  Sign in
                </button>{' '}
                to sync comments across devices.
              </p>
            )}

            <div className="flex items-center gap-2">
              <input
                id={inputId}
                type="text"
                value={draft}
                maxLength={500}
                onChange={(e) => {
                  setDraft(e.target.value);
                  if (error) setError(null);
                }}
                aria-describedby={hintId}
                aria-invalid={error ? 'true' : undefined}
                placeholder="Add a comment..."
                className="flex-1 min-w-0 h-11 px-4 rounded-full bg-[#1D1D24] border border-white/10 text-sm text-white placeholder:text-zinc-500 focus:border-[#FE2C55] outline-none"
              />
              <button
                type="submit"
                disabled={submitting || !draft.trim()}
                aria-label="Post comment"
                className="w-11 h-11 rounded-full brand-gradient text-white flex items-center justify-center brand-glow disabled:opacity-45 disabled:shadow-none transition cursor-pointer shrink-0"
              >
                {submitting ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Send className="w-4 h-4" />
                )}
              </button>
            </div>
            {error && (
              <p role="alert" className="text-xs text-[#FF6B85] mt-1.5 font-medium">
                {error}
              </p>
            )}
          </form>
        </div>
      )}
    </dialog>
  );
}
