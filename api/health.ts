import type { VercelRequest, VercelResponse } from '@vercel/node';
import { isSupabaseConfigured } from './_lib/supabaseServer.js';
import { isYouTubeConfigured } from './_lib/youtube.js';

export default function handler(_req: VercelRequest, res: VercelResponse) {
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).json({
    ok: true,
    service: 'AIKADA API',
    youtubeConfigured: isYouTubeConfigured(),
    supabaseConfigured: isSupabaseConfigured(),
    timestamp: new Date().toISOString(),
  });
}
