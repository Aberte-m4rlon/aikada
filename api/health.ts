import type { VercelRequest, VercelResponse } from '@vercel/node';
import { isPexelsConfigured } from './_lib/providers/pexels.js';
import { isPixabayConfigured } from './_lib/providers/pixabay.js';
import { isYouTubeConfigured } from './_lib/providers/youtube.js';
import { isSupabaseConfigured } from './_lib/supabaseServer.js';

export default function handler(_req: VercelRequest, res: VercelResponse) {
  res.setHeader('Cache-Control', 'no-store');
  const youtube = isYouTubeConfigured();
  const pexels = isPexelsConfigured();
  const pixabay = isPixabayConfigured();

  res.status(200).json({
    ok: true,
    service: 'AIKADA API',
    relevanceEngine: 'strict-ai-drama-v2',
    youtubeConfigured: youtube,
    supabaseConfigured: isSupabaseConfigured(),
    providers: { youtube, pexels, pixabay },
    timestamp: new Date().toISOString(),
  });
}
