import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import dotenv from 'dotenv';
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { VercelRequest, VercelResponse } from '@vercel/node';

// Load server-side secrets from .env.local into Node process.env for local dev API middleware ONLY
dotenv.config({ path: '.env.local' });
dotenv.config();

function createMockRes(res: ServerResponse): VercelResponse {
  const mock = res as unknown as VercelResponse;
  mock.status = (code: number) => {
    res.statusCode = code;
    return mock;
  };
  mock.json = (body: unknown) => {
    if (!res.headersSent) {
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
    }
    res.end(JSON.stringify(body));
    return mock;
  };
  mock.send = (body: unknown) => {
    if (typeof body === 'string' || Buffer.isBuffer(body)) {
      res.end(body);
    } else {
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify(body));
    }
    return mock;
  };
  return mock;
}

function parseQuery(urlStr: string): Record<string, string> {
  const url = new URL(urlStr, 'http://localhost');
  const query: Record<string, string> = {};
  url.searchParams.forEach((value, key) => {
    query[key] = value;
  });
  return query;
}

function aikadaApiDevPlugin() {
  return {
    name: 'aikada-api-dev-middleware',
    configureServer(server: {
      middlewares: {
        use: (
          fn: (req: IncomingMessage, res: ServerResponse, next: () => void) => void
        ) => void;
      };
      ssrLoadModule: (id: string) => Promise<{ default: (req: VercelRequest, res: VercelResponse) => unknown }>;
    }) {
      server.middlewares.use(async (req, res, next) => {
        const rawUrl = req.url || '/';
        const pathname = rawUrl.split('?')[0];

        const routes: Record<string, string> = {
          '/api/health': '/api/health.ts',
          '/api/videos/home': '/api/videos/home.ts',
          '/api/videos/discover': '/api/videos/discover.ts',
          '/api/videos/detail': '/api/videos/detail.ts',
        };

        const targetModule = routes[pathname];
        if (!targetModule) return next();

        try {
          const mod = await server.ssrLoadModule(targetModule);
          const vReq = req as unknown as VercelRequest;
          vReq.query = parseQuery(rawUrl);
          const vRes = createMockRes(res);
          await mod.default(vReq, vRes);
        } catch (err) {
          console.error('[AIKADA dev API error]', err);
          if (!res.headersSent) {
            res.statusCode = 500;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ error: (err as Error)?.message || 'Internal error' }));
          }
        }
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), aikadaApiDevPlugin()],
  server: {
    host: '0.0.0.0',
    port: 5173,
  },
  build: {
    target: 'es2022',
    outDir: 'dist',
    sourcemap: false,
  },
});
