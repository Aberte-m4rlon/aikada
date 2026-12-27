import type { RawProviderCandidate } from '../types.js';

export interface ProviderFetchResult {
  state: 'ok' | 'unconfigured' | 'rate_limited' | 'error';
  items: RawProviderCandidate[];
  nextPageToken?: string | null;
  hasMore: boolean;
  message?: string;
}

export function decodeHtmlEntities(input: string): string {
  if (!input) return '';
  return input
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex: string) =>
      String.fromCodePoint(parseInt(hex, 16))
    )
    .replace(/&#(\d+);/g, (_, dec: string) => String.fromCodePoint(parseInt(dec, 10)));
}

export function stripHtml(input: string): string {
  if (!input) return '';
  const withBreaks = input
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(?:p|div|li)>/gi, '\n')
    .replace(/<[^>]+>/g, '');
  return decodeHtmlEntities(withBreaks)
    .replace(/\r\n/g, '\n')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function formatDuration(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  if (s === 0) return '';
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  if (h > 0) {
    return `${h}:${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
  }
  return `${m}:${String(r).padStart(2, '0')}`;
}

export function sanitizeProviderQuery(raw: string, maxLen = 90): string {
  const primaryClause = raw.split(/\s+OR\s+/i)[0] || raw;
  return primaryClause
    .replace(/"/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}
