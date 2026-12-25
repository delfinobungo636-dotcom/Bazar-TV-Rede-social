/**
 * edgeCacheService.ts
 * Cliente HTTP ultra-leve para a camada Cloudflare Worker + Upstash Redis.
 *
 * Quando `VITE_EDGE_API_URL` está configurado (ex: https://bazar-tv-edge.<subdominio>.workers.dev),
 * o feed, contadores em write-behind e presença efémera passam pelo Edge (latência < 50ms),
 * reduzindo drasticamente leituras/escritas diretas no Firestore.
 * Quando não configurado ou offline, faz fallback silencioso para Firestore sem gerar erros.
 */

export type EdgeEngagementMetric =
  | 'viewsCount'
  | 'likesCount'
  | 'savesCount'
  | 'sharesCount'
  | 'commentsCount'
  | 'completionsCount';

export interface EdgeClipCard {
  id: string;
  publisherId: string;
  authorName?: string;
  authorImage?: string;
  title?: string;
  description?: string;
  videoUrl?: string;
  coverUrl?: string;
  imageUrls?: string[];
  province?: string;
  createdAtMs?: number;
  likesCount?: number;
  viewsCount?: number;
  savesCount?: number;
  commentsCount?: number;
  sharesCount?: number;
  completionsCount?: number;
}

export interface EdgeFeedResponse {
  clips: EdgeClipCard[];
  nextOffset: number;
  source: 'upstash-redis';
}

export interface EdgePresenceResponse {
  ok?: boolean;
  onlineGlobal: number;
  onlineProvince: number;
  province: string;
}

export interface EdgeHealthResponse {
  ok: boolean;
  edge?: string;
  redis?: string;
  latencyMs?: number;
  error?: string;
}

const RAW_EDGE_URL =
  (typeof import.meta !== 'undefined' &&
    (import.meta as unknown as { env?: Record<string, string | undefined> }).env?.VITE_EDGE_API_URL) ||
  '';

const EDGE_BASE_URL = RAW_EDGE_URL.trim().replace(/\/+$/, '');

export const isEdgeCacheEnabled = (): boolean => EDGE_BASE_URL.length > 0;

async function edgeFetch<T>(
  path: string,
  options: RequestInit = {},
  timeoutMs = 2500
): Promise<T | null> {
  if (!EDGE_BASE_URL) return null;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(`${EDGE_BASE_URL}${path}`, {
      ...options,
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        ...(options.headers || {}),
      },
    });
    if (!response.ok) return null;
    return (await response.json()) as T;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function checkEdgeHealth(): Promise<EdgeHealthResponse | null> {
  return edgeFetch<EdgeHealthResponse>('/api/edge/health', { method: 'GET' }, 3000);
}

export async function fetchEdgeFeed(params?: {
  province?: string;
  offset?: number;
  limit?: number;
}): Promise<EdgeFeedResponse | null> {
  if (!EDGE_BASE_URL) return null;
  const query = new URLSearchParams();
  if (params?.province) query.set('province', params.province);
  if (typeof params?.offset === 'number') query.set('offset', String(params.offset));
  if (typeof params?.limit === 'number') query.set('limit', String(params.limit));

  const qs = query.toString();
  return edgeFetch<EdgeFeedResponse>(`/api/edge/feed${qs ? `?${qs}` : ''}`, {
    method: 'GET',
  });
}

export async function syncClipsToEdge(clips: EdgeClipCard[]): Promise<boolean> {
  if (!EDGE_BASE_URL || clips.length === 0) return false;
  const res = await edgeFetch<{ synced?: number }>(
    '/api/edge/feed/sync',
    {
      method: 'POST',
      body: JSON.stringify({ clips: clips.slice(0, 40) }),
    },
    3500
  );
  return Boolean(res && typeof res.synced === 'number');
}

export async function trackEdgeEngagement(payload: {
  clipId: string;
  metric: EdgeEngagementMetric;
  delta?: 1 | -1;
  province?: string;
}): Promise<boolean> {
  if (!EDGE_BASE_URL || !payload.clipId) return false;
  const res = await edgeFetch<{ ok?: boolean }>(
    '/api/edge/engagement',
    {
      method: 'POST',
      body: JSON.stringify({
        clipId: payload.clipId,
        metric: payload.metric,
        delta: payload.delta ?? 1,
        province: payload.province || 'angola',
      }),
    },
    2000
  );
  return Boolean(res?.ok);
}

export async function fetchEdgeStats(
  clipIds: string[]
): Promise<Record<string, Record<string, number>> | null> {
  if (!EDGE_BASE_URL || clipIds.length === 0) return null;
  const cleanIds = clipIds.filter(Boolean).slice(0, 30);
  if (cleanIds.length === 0) return null;

  const res = await edgeFetch<{ stats?: Record<string, Record<string, number>> }>(
    `/api/edge/stats?ids=${encodeURIComponent(cleanIds.join(','))}`,
    { method: 'GET' },
    2000
  );
  return res?.stats || null;
}

export async function sendEdgePresence(payload: {
  sessionId: string;
  province?: string;
}): Promise<EdgePresenceResponse | null> {
  if (!EDGE_BASE_URL || !payload.sessionId) return null;
  return edgeFetch<EdgePresenceResponse>(
    '/api/edge/presence',
    {
      method: 'POST',
      body: JSON.stringify({
        sessionId: payload.sessionId,
        province: payload.province || 'angola',
      }),
    },
    2000
  );
}

export async function fetchEdgePresence(province?: string): Promise<EdgePresenceResponse | null> {
  if (!EDGE_BASE_URL) return null;
  const qs = province ? `?province=${encodeURIComponent(province)}` : '';
  return edgeFetch<EdgePresenceResponse>(`/api/edge/presence${qs}`, { method: 'GET' }, 2000);
}
