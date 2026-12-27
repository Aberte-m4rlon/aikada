export function formatViewCount(count: number | null | undefined): string {
  if (count === null || count === undefined || Number.isNaN(count)) return '';
  if (count >= 1_000_000_000) return `${(count / 1_000_000_000).toFixed(1).replace(/\.0$/, '')}B views`;
  if (count >= 1_000_000) return `${(count / 1_000_000).toFixed(1).replace(/\.0$/, '')}M views`;
  if (count >= 1_000) return `${(count / 1_000).toFixed(1).replace(/\.0$/, '')}K views`;
  return `${count.toLocaleString()} views`;
}

export function formatCompactNumber(count: number | null | undefined): string {
  if (count === null || count === undefined || Number.isNaN(count)) return '0';
  if (count >= 1_000_000) return `${(count / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  if (count >= 1_000) return `${(count / 1_000).toFixed(1).replace(/\.0$/, '')}K`;
  return String(count);
}

export function formatRelativeDate(isoDate: string): string {
  const time = new Date(isoDate).getTime();
  if (Number.isNaN(time)) return '';
  const diffSec = Math.floor((Date.now() - time) / 1000);
  if (diffSec < 60) return 'Just now';
  if (diffSec < 3600) {
    const m = Math.floor(diffSec / 60);
    return `${m} ${m === 1 ? 'min' : 'mins'} ago`;
  }
  if (diffSec < 86400) {
    const h = Math.floor(diffSec / 3600);
    return `${h} ${h === 1 ? 'hr' : 'hrs'} ago`;
  }
  if (diffSec < 604800) {
    const d = Math.floor(diffSec / 86400);
    return `${d} ${d === 1 ? 'day' : 'days'} ago`;
  }
  if (diffSec < 2592000) {
    const w = Math.floor(diffSec / 604800);
    return `${w} ${w === 1 ? 'wk' : 'wks'} ago`;
  }
  if (diffSec < 31536000) {
    const mo = Math.floor(diffSec / 2592000);
    return `${mo} ${mo === 1 ? 'mo' : 'mos'} ago`;
  }
  const y = Math.floor(diffSec / 31536000);
  return `${y} ${y === 1 ? 'yr' : 'yrs'} ago`;
}

export function formatExactDate(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function formatDurationSeconds(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const rem = s % 60;
  if (h > 0) {
    return `${h}:${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  }
  return `${m}:${String(rem).padStart(2, '0')}`;
}

export function extractYouTubeVideoId(input: string): string | null {
  const trimmed = input.trim();
  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) return trimmed;
  try {
    const url = new URL(trimmed);
    if (url.hostname.includes('youtu.be')) {
      const id = url.pathname.replace('/', '').slice(0, 11);
      return /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : null;
    }
    const v = url.searchParams.get('v');
    if (v && /^[a-zA-Z0-9_-]{11}$/.test(v)) return v;
    const match = url.pathname.match(/\/(?:embed|shorts|live)\/([a-zA-Z0-9_-]{11})/);
    if (match) return match[1];
  } catch {
    return null;
  }
  return null;
}

export function extractVideoLookupTarget(
  input: string
): { id: string; provider?: 'peertube' | 'odysee' | 'dailymotion' | 'pixabay' | 'youtube' } | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  if (/^dailymotion:[a-z0-9]{5,12}$/i.test(trimmed)) {
    return { id: `dailymotion:${trimmed.slice(12)}`, provider: 'dailymotion' };
  }
  if (/^peertube:[^:\s]+:[0-9a-f-]{8,64}$/i.test(trimmed)) {
    return { id: trimmed, provider: 'peertube' };
  }
  if (/^odysee:[0-9a-f]{40}$/i.test(trimmed)) {
    return { id: trimmed.toLowerCase(), provider: 'odysee' };
  }
  if (/^pixabay:\d+$/i.test(trimmed)) {
    return { id: trimmed.toLowerCase(), provider: 'pixabay' };
  }

  try {
    const url = new URL(trimmed);
    const host = url.hostname.toLowerCase();
    if (host.includes('odysee.com')) {
      const embedMatch = url.pathname.match(/\/\$\/embed\/[^/]+\/([0-9a-f]{40})/i);
      if (embedMatch) return { id: `odysee:${embedMatch[1].toLowerCase()}`, provider: 'odysee' };
      const claimMatch = url.pathname.match(/([0-9a-f]{40})/i);
      if (claimMatch) return { id: `odysee:${claimMatch[1].toLowerCase()}`, provider: 'odysee' };
    }
    if (host.includes('dailymotion.com')) {
      const m = url.pathname.match(/\/video\/([a-z0-9]{5,12})/i);
      if (m) return { id: `dailymotion:${m[1]}`, provider: 'dailymotion' };
      const vParam = url.searchParams.get('video');
      if (vParam && /^[a-z0-9]{5,12}$/i.test(vParam)) {
        return { id: `dailymotion:${vParam}`, provider: 'dailymotion' };
      }
    }
    if (host === 'dai.ly') {
      const id = url.pathname.replace('/', '').trim();
      if (/^[a-z0-9]{5,12}$/i.test(id)) return { id: `dailymotion:${id}`, provider: 'dailymotion' };
    }
    const ptMatch = url.pathname.match(/\/videos\/(?:watch|embed)\/([0-9a-f-]{8,64})/i);
    if (ptMatch) {
      return { id: `peertube:${host}:${ptMatch[1]}`, provider: 'peertube' };
    }
  } catch {
    // not a URL
  }

  if (/^x[a-z0-9]{4,11}$/i.test(trimmed)) {
    return { id: `dailymotion:${trimmed}`, provider: 'dailymotion' };
  }

  const ytId = extractYouTubeVideoId(trimmed);
  if (ytId) return { id: ytId, provider: 'youtube' };

  return null;
}

export function initClosedByFallback() {
  if (typeof window === 'undefined') return;
  if ('closedBy' in HTMLDialogElement.prototype) return;

  const isOutside = (e: PointerEvent, dialog: HTMLDialogElement) => {
    const r = dialog.getBoundingClientRect();
    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
  };

  let pressedDialog: HTMLDialogElement | null = null;
  document.addEventListener('pointerdown', (e) => {
    const target = e.target;
    if (target instanceof HTMLDialogElement && target.getAttribute('closedby') === 'any' && target.open) {
      pressedDialog = isOutside(e, target) ? target : null;
    } else {
      pressedDialog = null;
    }
  });
  document.addEventListener('pointerup', (e) => {
    if (pressedDialog && pressedDialog.open && isOutside(e, pressedDialog)) {
      pressedDialog.close();
    }
    pressedDialog = null;
  });
}

export function formatCleanTitle(raw: string): string {
  const input = (raw || '').trim();
  if (!input) return '';
  let cleaned = input
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\uFE0F]/gu, '')
    .replace(/¦/g, '·')
    .replace(/【([^】]+)】/g, '$1 ')
    .replace(/#\S*/g, '')
    .replace(/\s+/g, ' ')
    .replace(/[\s|•\-–—·:]+$/g, '')
    .replace(/^[\s|•\-–—·:]+/g, '')
    .trim();

  const taglineMatch = cleaned.match(
    /^(.*?)\s*(?:\||¦|—|–|-)\s*(?:a\s+)?(?:cinematic\s+|complete\s+|dark\s+fantasy\s+|horror\s+|mystery\s+|action\s+|psychological\s+thriller\s+|sci[- ]?fi\s+)*(?:ai[- ]?(?:assisted|generated|cinematic)?\s*)?(?:short\s+(?:film|movie|drama)|full\s+film|chroma\s+awards\s+submission).*$/i
  );
  if (taglineMatch && taglineMatch[1].trim().length >= 8) {
    cleaned = taglineMatch[1]
      .replace(/[\s|•\-–—·:]+$/g, '')
      .trim();
  }

  return cleaned.length >= 4 ? cleaned : input;
}

export function formatCleanSynopsis(raw: string | undefined, fallbackTitle: string): string {
  const fallback = `${formatCleanTitle(fallbackTitle)} — AI short drama on AIKADA.`;
  if (!raw || !raw.trim()) return fallback;

  const lines = raw.split(/\r?\n/);
  const kept: string[] = [];

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) {
      if (kept.length > 0 && kept[kept.length - 1] !== '') kept.push('');
      continue;
    }
    if (/https?:\/\//i.test(trimmed)) continue;
    if (/(?:click the link|download the app|search for dramabox|search title:|watch the full)/i.test(trimmed)) continue;
    if (/^\d{1,2}:\d{2}(?::\d{2})?\b/.test(trimmed)) continue;

    // Drop pure hashtag lines
    const withoutTags = trimmed.replace(/#\S*/g, '').replace(/https?:\/\/\S+/g, '').replace(/\s+/g, ' ').trim();
    if (!withoutTags || withoutTags.length < 3) continue;
    kept.push(withoutTags);
  }

  const joined = kept
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  return joined.length >= 12 ? joined : fallback;
}
