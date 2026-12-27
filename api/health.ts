import type { VercelRequest, VercelResponse } from '@vercel/node';
import { isDailymotionConfigured } from './_lib/providers/dailymotion.js';
import { isPeerTubeConfigured } from './_lib/providers/peertube.js';
import { isPexelsConfigured } from './_lib/providers/pexels.js';
import { isPixabayConfigured } from './_lib/providers/pixabay.js';
import { isSupabaseConfigured } from './_lib/supabaseServer.js';

export default function handler(_req: VercelRequest, res: VercelResponse) {
  res.setHeader('Cache-Control', 'no-store');
  const dailymotion = isDailymotionConfigured();
  const peertube = isPeerTubeConfigured();
  const pixabay = isPixabayConfigured();
  const pexels = isPexelsConfigured();

  res.status(200).json({
    ok: true,
    service: 'AIKADA API',
    relevanceEngine: 'strict-ai-drama-v3',
    youtubeConfigured: false,
    supabaseConfigured: isSupabaseConfigured(),
    providers: { dailymotion, peertube, pixabay, pexels },
    timestamp: new Date().toISOString(),
  });
}
