import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Bookmark,
  Check,
  ExternalLink,
  Play,
  Share2,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { getVideoDetail } from '../lib/api';
import { formatCleanSynopsis, formatCleanTitle, formatDurationSeconds } from '../lib/format';
import type { VideoItem } from '../types';
import { VideoRow } from './VideoRow';

interface DramaDetailsViewProps {
  video: VideoItem;
  relatedFallback: VideoItem[];
  onBack: () => void;
  onPlay: (video: VideoItem, queue?: VideoItem[]) => void;
  onOpenDetails: (video: VideoItem) => void;
  onOpenComments: (video: VideoItem) => void;
}

export function DramaDetailsView({
  video,
  relatedFallback,
  onBack,
  onPlay,
  onOpenDetails,
}: DramaDetailsViewProps) {
  const {
    isFavorite,
    toggleFavorite,
    isFollowingCreator,
    toggleFollowCreator,
    getProgress,
    pushToast,
  } = useApp();

  const [liveVideo, setLiveVideo] = useState<VideoItem>(video);
  const [episodes, setEpisodes] = useState<VideoItem[]>([]);
  const [related, setRelated] = useState<VideoItem[]>(
    relatedFallback.filter((v) => v.id !== video.id).slice(0, 12)
  );
  const [synopsisExpanded, setSynopsisExpanded] = useState(false);

  useEffect(() => {
    setSynopsisExpanded(false);
    setLiveVideo(video);
    setEpisodes([]);
    setRelated(relatedFallback.filter((v) => v.id !== video.id).slice(0, 12));

    const controller = new AbortController();
    getVideoDetail(video.id, video.categorySlug, video.provider, controller.signal)
      .then((res) => {
        if (res.video) setLiveVideo(res.video);
        setEpisodes(res.episodes || []);
        if (res.related?.length) {
          setRelated(res.related.filter((v) => v.id !== video.id));
        }
      })
      .catch(() => {});

    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [video.id, video.categorySlug, video.provider]);

  const saved = isFavorite(liveVideo.id);
  const followed = isFollowingCreator(liveVideo.channelTitle);
  const progress = getProgress(liveVideo.id);
  const hasResume =
    progress &&
    progress.progressSeconds > 5 &&
    (progress.durationSeconds === 0 || progress.progressSeconds < progress.durationSeconds - 20);
  const providerName = liveVideo.providerName || liveVideo.source || 'AIKADA Source';
  const sourceUrl = liveVideo.canonicalUrl || liveVideo.youtubeUrl;

  const fullEpisodeList = [liveVideo, ...episodes.filter((e) => e.id !== liveVideo.id)];

  const handleShare = async () => {
    try {
      if (navigator.share) {
        await navigator.share({ title: liveVideo.title, url: sourceUrl });
      } else {
        await navigator.clipboard.writeText(sourceUrl);
        pushToast('Link copied', 'success');
      }
    } catch {
      // dismissed
    }
  };

  const cleanTitle = formatCleanTitle(liveVideo.title);
  const synopsisText = formatCleanSynopsis(liveVideo.description, liveVideo.title);
  const isLong = synopsisText.length > 140;

  return (
    <div className="space-y-7 max-w-4xl">
      {/* Minimal Top Bar */}
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={onBack}
          aria-label="Back"
          className="w-9 h-9 rounded-full bg-white/[0.07] hover:bg-white/[0.14] text-white flex items-center justify-center cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={() => void handleShare()}
          aria-label="Share"
          className="w-9 h-9 rounded-full bg-white/[0.07] hover:bg-white/[0.14] text-white flex items-center justify-center cursor-pointer"
        >
          <Share2 className="w-4 h-4" />
        </button>
      </div>

      {/* Clean Cover Hero */}
      <section className="flex flex-col sm:flex-row gap-5 sm:gap-7 items-start">
        <button
          type="button"
          onClick={() => onPlay(liveVideo, fullEpisodeList)}
          className="relative w-36 sm:w-48 aspect-[2/3] rounded-2xl overflow-hidden bg-[#141419] shrink-0 mx-auto sm:mx-0 shadow-2xl cursor-pointer group"
        >
          <img
            src={liveVideo.thumbnailHigh || liveVideo.thumbnail}
            alt={cleanTitle}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
          />
        </button>

        <div className="flex-1 min-w-0 space-y-3 w-full">
          <h1 className="font-display font-extrabold text-xl sm:text-3xl text-white leading-tight">
            {cleanTitle}
          </h1>

          <p className="text-xs sm:text-sm text-zinc-400">
            {liveVideo.aiLabel || liveVideo.categoryName} · {fullEpisodeList.length}{' '}
            {fullEpisodeList.length === 1 ? 'Ep' : 'Eps'}
          </p>

          <div>
            <p
              className={`text-xs sm:text-sm text-zinc-300 leading-relaxed whitespace-pre-line ${
                isLong && !synopsisExpanded ? 'line-clamp-2' : ''
              }`}
            >
              {synopsisText}
            </p>
            {isLong && (
              <button
                type="button"
                onClick={() => setSynopsisExpanded((v) => !v)}
                className="mt-1 text-xs font-bold text-zinc-400 hover:text-white cursor-pointer"
              >
                {synopsisExpanded ? 'Less' : 'More'}
              </button>
            )}
          </div>

          {/* Compact 3-Action Bar */}
          <div className="flex flex-wrap items-center gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => onPlay(liveVideo, fullEpisodeList)}
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-[#FE2C55] hover:bg-[#FF3F66] text-white text-sm font-bold shadow-lg transition cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current" />
              {hasResume
                ? `Continue (${formatDurationSeconds(progress.progressSeconds)})`
                : 'Watch Now'}
            </button>

            <button
              type="button"
              onClick={() => void toggleFavorite(liveVideo)}
              aria-pressed={saved}
              aria-label={saved ? 'Remove from watchlist' : 'Save to watchlist'}
              className={`w-10 h-10 rounded-full border flex items-center justify-center transition cursor-pointer ${
                saved
                  ? 'bg-[#FFB800]/20 border-[#FFB800]/50 text-[#FFB800]'
                  : 'bg-[#141419] border-white/12 text-white hover:bg-[#1D1D24]'
              }`}
            >
              <Bookmark className={`w-4 h-4 ${saved ? 'fill-current' : ''}`} />
            </button>

            <button
              type="button"
              aria-pressed={followed}
              onClick={() => void toggleFollowCreator(liveVideo.channelTitle, liveVideo)}
              className={`inline-flex items-center gap-1.5 px-4 h-10 rounded-full text-xs font-bold border transition cursor-pointer ${
                followed
                  ? 'bg-white/12 border-white/20 text-white'
                  : 'bg-[#141419] border-white/12 text-zinc-200 hover:bg-[#1D1D24]'
              }`}
            >
              {followed && <Check className="w-3.5 h-3.5" />}
              {followed ? 'Following' : 'Follow'}
            </button>
          </div>
        </div>
      </section>

      {/* Numbered Episodes Grid Only */}
      <section className="space-y-3">
        <h2 className="font-display font-extrabold text-base text-white">
          Episodes ({fullEpisodeList.length})
        </h2>
        <div className="grid grid-cols-5 sm:grid-cols-8 md:grid-cols-10 gap-2">
          {fullEpisodeList.map((ep, idx) => {
            const isCurrent = ep.id === liveVideo.id;
            return (
              <button
                key={ep.id}
                type="button"
                onClick={() => onPlay(ep, fullEpisodeList)}
                aria-label={`Episode ${ep.episodeNumber || idx + 1}`}
                className={`h-11 rounded-xl font-display font-bold text-sm tabular-nums transition cursor-pointer border ${
                  isCurrent
                    ? 'bg-[#FE2C55] border-[#FE2C55] text-white'
                    : 'bg-[#141419] border-white/[0.08] text-zinc-200 hover:bg-[#1D1D24]'
                }`}
              >
                {ep.episodeNumber || idx + 1}
              </button>
            );
          })}
        </div>

        {liveVideo.provider && liveVideo.provider !== 'youtube' && (
          <a
            href={sourceUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 pt-2 text-[11px] font-medium text-zinc-500 hover:text-zinc-300"
          >
            Watch on {providerName}
            <ExternalLink className="w-3 h-3" />
          </a>
        )}
      </section>

      <VideoRow
        title="More Like This"
        videos={related}
        onPlay={(v) => onPlay(v, related)}
        onOpenDetails={onOpenDetails}
        limit={12}
      />
    </div>
  );
}
