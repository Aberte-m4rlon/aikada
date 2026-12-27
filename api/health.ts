import type { VercelRequest, VercelResponse } from '@vercel/node';
import { isDailymotionConfigured } from './_lib/providers/dailymotion.js';
import { isOdyseeConfigured } from './_lib/providers/odysee.js';
import { isPeerTubeConfigured } from './_lib/providers/peertube.js';
import { isPexelsConfigured } from './_lib/providers/pexels.js';
import { isPixabayConfigured } from './_lib/providers/pixabay.js';
import { isSupabaseConfigured } from './_lib/supabaseServer.js';

export default function handler(_req: VercelRequest, res: VercelResponse) {
  res.setHeader('Cache-Control', 'no-store');
  const peertube = isPeerTubeConfigured();
  const odysee = isOdyseeConfigured();
  const pixabay = isPixabayConfigured();
  const dailymotion = isDailymotionConfigured();
  const pexels = isPexelsConfigured();

  res.status(200).json({
    ok: true,
    service: 'AIKADA API',
    relevanceEngine: 'strict-ai-drama-v5',
    youtubeConfigured: false,
    supabaseConfigured: isSupabaseConfigured(),
    providers: { peertube, odysee, pixabay, dailymotion, pexels },
    timestamp: new Date().toISOString(),
  });
}
