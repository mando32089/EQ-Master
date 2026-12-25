import express, { type Request, type Response } from 'express';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  GetListByKeyword,
  GetPlaylistData,
  GetSuggestData,
  GetVideoDetails,
  type SearchItem,
} from 'youtube-search-api';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';

const VIDEO_ID_RE = /^[a-zA-Z0-9_-]{11}$/;
const PLAYLIST_ID_RE = /^[a-zA-Z0-9_-]{10,64}$/;

interface NormalizedVideoItem {
  id: string;
  title: string;
  channel: string;
  durationText: string;
  durationSec: number;
  isLive: boolean;
  thumbnail: string;
  url: string;
  embedUrl: string;
}

function parseDurationText(raw: string): number {
  const clean = (raw || '').trim();
  if (!clean || !/^\d+(?::\d{1,2}){1,2}$/.test(clean)) return 0;
  const parts = clean.split(':').map((n) => parseInt(n, 10));
  if (parts.some((n) => !Number.isFinite(n))) return 0;
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  return 0;
}

function extractThumbUrl(thumbnail: unknown, videoId: string): string {
  const thumbs = (thumbnail as { thumbnails?: Array<{ url?: unknown }> } | undefined)?.thumbnails;
  const last = Array.isArray(thumbs) && thumbs.length > 0 ? thumbs[thumbs.length - 1]?.url : '';
  if (typeof last === 'string' && /^https:\/\/(?:i\.ytimg\.com|yt3\.ggpht\.com)\//.test(last)) {
    return last;
  }
  return `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
}

function extractDurationText(lengthField: unknown, isLive?: boolean): string {
  if (isLive) return 'LIVE';
  if (typeof lengthField === 'string' && lengthField.trim()) return lengthField.trim();
  const simple = (lengthField as { simpleText?: unknown } | undefined)?.simpleText;
  if (typeof simple === 'string' && simple.trim()) return simple.trim();
  return '';
}

function normalizeSearchItem(item: SearchItem): NormalizedVideoItem | null {
  const id = typeof item?.id === 'string' ? item.id.trim() : '';
  if (!VIDEO_ID_RE.test(id)) return null;
  const title = typeof item.title === 'string' ? item.title.trim() : '';
  if (!title) return null;
  const channel =
    (typeof item.channelTitle === 'string' && item.channelTitle.trim()) ||
    'YouTube';
  const durationText = extractDurationText(item.length, item.isLive) || 'LIVE';

  return {
    id,
    title,
    channel,
    durationText,
    durationSec: parseDurationText(durationText),
    isLive: Boolean(item.isLive),
    thumbnail: extractThumbUrl(item.thumbnail, id),
    url: `https://www.youtube.com/watch?v=${id}`,
    embedUrl: `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`,
  };
}

async function createServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '128kb' }));

  app.use('/api/youtube', (_req, res, next) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    next();
  });

  app.get('/api/youtube/health', (_req: Request, res: Response) => {
    res.json({ ok: true, provider: 'youtube-search-api' });
  });

  app.get('/api/youtube/search', async (req: Request, res: Response) => {
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const rawLimit = Number.parseInt(String(req.query.limit ?? '12'), 10);
    const limit = Number.isFinite(rawLimit) ? Math.max(1, Math.min(24, rawLimit)) : 12;

    if (!q || q.length > 120) {
      res.status(400).json({ ok: false, error: 'กรุณาระบุคำค้นหาเพลง (ไม่เกิน 120 ตัวอักษร)' });
      return;
    }
    try {
      const result = await GetListByKeyword(q, false, limit, [{ type: 'video' }]);
      const seen = new Set<string>();
      const items: NormalizedVideoItem[] = [];
      for (const raw of result?.items ?? []) {
        const norm = normalizeSearchItem(raw);
        if (!norm || seen.has(norm.id)) continue;
        seen.add(norm.id);
        items.push(norm);
        if (items.length >= limit) break;
      }
      res.json({ ok: true, query: q, items });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'YouTube search failed';
      res.status(502).json({ ok: false, error: msg, items: [] });
    }
  });

  app.get('/api/youtube/suggest', async (req: Request, res: Response) => {
    const rawLimit = Number.parseInt(String(req.query.limit ?? '12'), 10);
    const limit = Number.isFinite(rawLimit) ? Math.max(1, Math.min(24, rawLimit)) : 12;
    try {
      const result = await GetSuggestData(limit);
      let items = (result?.items ?? [])
        .map(normalizeSearchItem)
        .filter((x): x is NormalizedVideoItem => x !== null)
        .slice(0, limit);
      if (items.length === 0) {
        const fallback = await GetListByKeyword('เพลงฮิต', false, limit, [{ type: 'video' }]);
        const seen = new Set<string>();
        items = [];
        for (const raw of fallback?.items ?? []) {
          const norm = normalizeSearchItem(raw);
          if (!norm || seen.has(norm.id)) continue;
          seen.add(norm.id);
          items.push(norm);
          if (items.length >= limit) break;
        }
      }
      res.json({ ok: true, items });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'YouTube suggest failed';
      res.status(502).json({ ok: false, error: msg, items: [] });
    }
  });

  app.get('/api/youtube/watch/:id', async (req: Request, res: Response) => {
    const id = typeof req.params.id === 'string' ? req.params.id.trim() : '';
    if (!VIDEO_ID_RE.test(id)) {
      res.status(400).json({ ok: false, error: 'รหัสวิดีโอ YouTube ไม่ถูกต้อง' });
      return;
    }
    try {
      const details = await GetVideoDetails(id);
      const suggestions = (details?.suggestion ?? [])
        .map(normalizeSearchItem)
        .filter((x): x is NormalizedVideoItem => x !== null)
        .slice(0, 8);
      res.json({
        ok: true,
        video: {
          id,
          title: details?.title || `YouTube (${id})`,
          channel: details?.channel || 'YouTube',
          isLive: Boolean(details?.isLive),
          description: typeof details?.description === 'string' ? details.description.slice(0, 400) : '',
          thumbnail: extractThumbUrl(details?.thumbnail, id),
          url: `https://www.youtube.com/watch?v=${id}`,
          embedUrl: `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`,
          suggestions,
        },
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'YouTube details failed';
      res.status(502).json({ ok: false, error: msg });
    }
  });

  app.get('/api/youtube/playlist/:id', async (req: Request, res: Response) => {
    const id = typeof req.params.id === 'string' ? req.params.id.trim() : '';
    const rawLimit = Number.parseInt(String(req.query.limit ?? '20'), 10);
    const limit = Number.isFinite(rawLimit) ? Math.max(1, Math.min(50, rawLimit)) : 20;
    if (!PLAYLIST_ID_RE.test(id)) {
      res.status(400).json({ ok: false, error: 'รหัสเพลย์ลิสต์ YouTube ไม่ถูกต้อง' });
      return;
    }
    try {
      const pl = await GetPlaylistData(id, limit);
      const items = (pl?.items ?? [])
        .map(normalizeSearchItem)
        .filter((x): x is NormalizedVideoItem => x !== null)
        .slice(0, limit);
      res.json({ ok: true, id, items, metadata: pl?.metadata ?? null });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'YouTube playlist failed';
      res.status(502).json({ ok: false, error: msg, items: [] });
    }
  });

  const httpServer = http.createServer(app);

  if (!IS_PROD) {
    const hmrDisabled = process.env.DISABLE_HMR === 'true';
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: hmrDisabled ? false : { server: httpServer },
        ws: hmrDisabled ? false : { server: httpServer },
        watch: hmrDisabled ? null : {},
      },
      appType: 'spa',
    });
    if (hmrDisabled) {
      app.get('/@vite/client', async (_req: Request, res: Response, next) => {
        try {
          const transformed = await vite.transformRequest('/@vite/client');
          if (!transformed) {
            next();
            return;
          }
          const code = transformed.code
            .replace(
              /await\s+wsTransport\.connect\(handlers\);/,
              '/* HMR disabled: skip WebSocket connection */',
            )
            .replace(
              /async\s+disconnect\(\)\s*\{\s*await\s+wsTransport\.disconnect\(\);\s*\}/,
              'async disconnect() {}',
            )
            .replace(
              /send\(data\)\s*\{\s*wsTransport\.send\(data\);\s*\}/,
              'send() {}',
            );
          res.type('application/javascript').send(code);
        } catch (err) {
          next(err);
        }
      });
    }
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.use((req, res) => {
      if (req.path.startsWith('/api/')) {
        res.status(404).json({ ok: false, error: 'API route not found' });
        return;
      }
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build not found');
      }
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`EQ Master PRO server listening on http://localhost:${PORT}`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
