export interface YouTubeSearchItem {
  id: string;
  title: string;
  channel: string;
  durationText: string;
  durationSec: number;
  isLive?: boolean;
  thumbnail: string;
  url: string;
  embedUrl: string;
}

const VIDEO_ID_RE = /^[a-zA-Z0-9_-]{11}$/;

/** Extract a strict 11-char YouTube video ID from common YouTube / YouTube Music URLs or raw IDs. */
export function extractYouTubeVideoId(input: string): string | null {
  const raw = (input || '').trim();
  if (!raw) return null;
  if (VIDEO_ID_RE.test(raw)) return raw;

  try {
    const parsed = new URL(raw.startsWith('http') ? raw : `https://${raw}`);
    const host = parsed.hostname.toLowerCase().replace(/^www\./, '').replace(/^m\./, '');
    if (host === 'youtu.be') {
      const seg = parsed.pathname.split('/').filter(Boolean)[0] ?? '';
      return VIDEO_ID_RE.test(seg) ? seg : null;
    }
    if (host === 'youtube.com' || host === 'music.youtube.com' || host === 'youtube-nocookie.com') {
      const v = parsed.searchParams.get('v') ?? '';
      if (VIDEO_ID_RE.test(v)) return v;
      const parts = parsed.pathname.split('/').filter(Boolean);
      if (parts.length >= 2 && (parts[0] === 'embed' || parts[0] === 'shorts' || parts[0] === 'live')) {
        return VIDEO_ID_RE.test(parts[1]) ? parts[1] : null;
      }
    }
  } catch {
    return null;
  }
  return null;
}

/** Parse "4:26" or "1:37:00" into seconds; returns 0 for LIVE / invalid values. */
export function parseDurationText(raw: string): number {
  const clean = (raw || '').trim();
  if (!clean || !/^\d+(?::\d{1,2}){1,2}$/.test(clean)) return 0;
  const parts = clean.split(':').map((n) => parseInt(n, 10));
  if (parts.some((n) => !Number.isFinite(n))) return 0;
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  return 0;
}

function getApiBase(): string {
  const env = (import.meta as { env?: Record<string, string | undefined> }).env;
  const envBase = env?.VITE_YT_API_BASE?.trim();
  if (envBase) return envBase.replace(/\/+$/, '');
  return '/api/youtube';
}

export function buildSafeYouTubeEmbedUrl(videoId: string): string {
  if (!VIDEO_ID_RE.test(videoId)) return '';
  return `https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1&playsinline=1&rel=0`;
}

export function buildSafeYouTubeWatchUrl(videoId: string): string {
  if (!VIDEO_ID_RE.test(videoId)) return '';
  return `https://www.youtube.com/watch?v=${videoId}`;
}

export function buildSafeYouTubeMusicUrl(videoId: string): string {
  if (!VIDEO_ID_RE.test(videoId)) return 'https://music.youtube.com';
  return `https://music.youtube.com/watch?v=${videoId}`;
}

export async function searchYouTube(query: string, limit = 12): Promise<YouTubeSearchItem[]> {
  const q = query.trim();
  if (!q) return [];
  const res = await fetch(`${getApiBase()}/search?q=${encodeURIComponent(q)}&limit=${limit}`);
  const data = (await res.json()) as { ok?: boolean; items?: YouTubeSearchItem[]; error?: string };
  if (!res.ok || !data.ok) {
    throw new Error(data.error || 'ค้นหา YouTube ไม่สำเร็จ');
  }
  return Array.isArray(data.items) ? data.items : [];
}

export async function fetchYouTubeSuggested(limit = 12): Promise<YouTubeSearchItem[]> {
  const res = await fetch(`${getApiBase()}/suggest?limit=${limit}`);
  if (!res.ok) return [];
  const data = (await res.json()) as { ok?: boolean; items?: YouTubeSearchItem[] };
  return Array.isArray(data.items) ? data.items : [];
}

export async function fetchYouTubeVideoInfo(videoId: string): Promise<YouTubeSearchItem | null> {
  if (!VIDEO_ID_RE.test(videoId)) return null;
  const res = await fetch(`${getApiBase()}/watch/${encodeURIComponent(videoId)}`);
  if (!res.ok) return null;
  const data = (await res.json()) as {
    ok?: boolean;
    video?: {
      id: string;
      title: string;
      channel: string;
      isLive?: boolean;
      thumbnail: string;
      url: string;
      embedUrl: string;
    };
  };
  if (!data.ok || !data.video) return null;
  return {
    ...data.video,
    durationText: data.video.isLive ? 'LIVE' : '',
    durationSec: 0,
  };
}
