import { REDIS_KEYS, UpstashRedisClient, type UpstashEnv } from './redis';

interface EdgeClipPayload {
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

const VALID_METRICS = new Set([
  'viewsCount',
  'likesCount',
  'savesCount',
  'sharesCount',
  'commentsCount',
  'completionsCount',
]);

const METRIC_WEIGHTS: Record<string, number> = {
  viewsCount: 1,
  likesCount: 5,
  savesCount: 7,
  sharesCount: 9,
  commentsCount: 6,
  completionsCount: 8,
};

function slugifyProvince(value?: string): string {
  if (!value) return 'angola';
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'angola';
}

function corsHeaders(env: UpstashEnv): Record<string, string> {
  return {
    'Access-Control-Allow-Origin': env.ALLOWED_ORIGIN || '*',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Vary': 'Origin',
  };
}

function jsonResponse(
  data: unknown,
  env: UpstashEnv,
  status = 200,
  extraHeaders: Record<string, string> = {}
): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      ...corsHeaders(env),
      ...extraHeaders,
    },
  });
}

function computeHotScore(clip: EdgeClipPayload): number {
  const likes = Number(clip.likesCount || 0);
  const views = Number(clip.viewsCount || 0);
  const saves = Number(clip.savesCount || 0);
  const comments = Number(clip.commentsCount || 0);
  const completions = Number(clip.completionsCount || 0);
  const ageHours = Math.max(
    0,
    (Date.now() - Number(clip.createdAtMs || Date.now())) / 3_600_000
  );
  const engagement = views + likes * 5 + saves * 7 + comments * 6 + completions * 8;
  // Decaimento gravitacional suave estilo feed vertical
  return Math.round(((engagement + 10) / Math.pow(ageHours + 2, 1.15)) * 100) / 100;
}

export default {
  async fetch(request: Request, env: UpstashEnv): Promise<Response> {
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, '');

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders(env) });
    }

    const redis = new UpstashRedisClient(env);

    // 1. Healthcheck + latência real do Upstash Redis
    if (path === '/api/edge/health' && request.method === 'GET') {
      if (!redis.isConfigured) {
        return jsonResponse(
          { ok: false, edge: 'cloudflare', redis: 'not_configured' },
          env,
          503
        );
      }
      const start = Date.now();
      try {
        const pong = await redis.command<string>(['PING']);
        return jsonResponse(
          {
            ok: pong === 'PONG',
            edge: 'cloudflare',
            redis: 'connected',
            latencyMs: Date.now() - start,
          },
          env
        );
      } catch (err) {
        return jsonResponse(
          {
            ok: false,
            error: err instanceof Error ? err.message : 'Redis ping failed',
          },
          env,
          502
        );
      }
    }

    if (!redis.isConfigured) {
      return jsonResponse(
        { error: 'Upstash Redis not configured on Cloudflare Worker.' },
        env,
        503
      );
    }

    try {
      // 2. GET /api/edge/feed?province=luanda&offset=0&limit=15
      if (path === '/api/edge/feed' && request.method === 'GET') {
        const provinceParam = url.searchParams.get('province');
        const offset = Math.max(0, Number(url.searchParams.get('offset') || 0) || 0);
        const limit = Math.min(30, Math.max(1, Number(url.searchParams.get('limit') || 15) || 15));

        const feedKey = provinceParam
          ? REDIS_KEYS.hotFeedProvince(slugifyProvince(provinceParam))
          : REDIS_KEYS.hotFeedGlobal();

        const clipIds = await redis.command<string[]>([
          'ZREVRANGE',
          feedKey,
          offset,
          offset + limit - 1,
        ]);

        if (!Array.isArray(clipIds) || clipIds.length === 0) {
          return jsonResponse(
            { clips: [], nextOffset: offset, source: 'upstash-redis' },
            env,
            200,
            { 'Cache-Control': 'public, max-age=5, stale-while-revalidate=30' }
          );
        }

        // Busca docs + stats num único pipeline Redis
        const pipelineCmds: Array<Array<string | number>> = [];
        for (const id of clipIds) {
          pipelineCmds.push(['GET', REDIS_KEYS.clipDoc(id)]);
          pipelineCmds.push(['HGETALL', REDIS_KEYS.clipStats(id)]);
        }

        const results = await redis.pipeline(pipelineCmds);
        const hydratedClips: EdgeClipPayload[] = [];

        for (let i = 0; i < clipIds.length; i++) {
          const docRaw = results[i * 2]?.result;
          const statsRaw = results[i * 2 + 1]?.result;
          if (typeof docRaw !== 'string') continue;

          try {
            const clip = JSON.parse(docRaw) as EdgeClipPayload;
            if (Array.isArray(statsRaw)) {
              for (let j = 0; j < statsRaw.length; j += 2) {
                const field = String(statsRaw[j]);
                const val = Number(statsRaw[j + 1] || 0);
                if (VALID_METRICS.has(field)) {
                  (clip as unknown as Record<string, number>)[field] =
                    Number((clip as unknown as Record<string, number>)[field] || 0) + val;
                }
              }
            }
            hydratedClips.push(clip);
          } catch {
            // Ignora payload malformado
          }
        }

        return jsonResponse(
          {
            clips: hydratedClips,
            nextOffset: offset + hydratedClips.length,
            source: 'upstash-redis',
          },
          env,
          200,
          { 'Cache-Control': 'public, max-age=10, stale-while-revalidate=45' }
        );
      }

      // 3. POST /api/edge/feed/sync — hidrata/publica clips no cache quente Upstash
      if (path === '/api/edge/feed/sync' && request.method === 'POST') {
        const body = (await request.json()) as { clips?: EdgeClipPayload[] };
        const incoming = Array.isArray(body?.clips) ? body.clips.slice(0, 40) : [];
        if (incoming.length === 0) {
          return jsonResponse({ synced: 0 }, env);
        }

        const ttlSeconds = Math.max(60, Number(env.FEED_CACHE_TTL_SECONDS || 3600));
        const cmds: Array<Array<string | number>> = [];

        for (const clip of incoming) {
          if (!clip?.id || typeof clip.id !== 'string') continue;
          const score = computeHotScore(clip);
          const provSlug = slugifyProvince(clip.province);

          // Guarda apenas metadados enxutos (<1KB) sem arrays gigantes
          const leanDoc: EdgeClipPayload = {
            id: clip.id,
            publisherId: clip.publisherId || '',
            authorName: clip.authorName || '',
            authorImage: clip.authorImage || '',
            title: clip.title || '',
            description: clip.description || '',
            videoUrl: clip.videoUrl || '',
            coverUrl: clip.coverUrl || '',
            imageUrls: Array.isArray(clip.imageUrls) ? clip.imageUrls.slice(0, 10) : [],
            province: clip.province || 'Angola',
            createdAtMs: Number(clip.createdAtMs || Date.now()),
            likesCount: Number(clip.likesCount || 0),
            viewsCount: Number(clip.viewsCount || 0),
            savesCount: Number(clip.savesCount || 0),
            commentsCount: Number(clip.commentsCount || 0),
            sharesCount: Number(clip.sharesCount || 0),
            completionsCount: Number(clip.completionsCount || 0),
          };

          cmds.push(['SET', REDIS_KEYS.clipDoc(clip.id), JSON.stringify(leanDoc), 'EX', Math.max(ttlSeconds, 3600)]);
          cmds.push(['ZADD', REDIS_KEYS.hotFeedGlobal(), score, clip.id]);
          cmds.push(['ZADD', REDIS_KEYS.hotFeedProvince(provSlug), score, clip.id]);
        }

        if (cmds.length > 0) {
          await redis.pipeline(cmds);
        }

        return jsonResponse({ synced: incoming.length }, env);
      }

      // 4. POST /api/edge/engagement — contadores ultra-rápidos em Redis (write-behind)
      if (path === '/api/edge/engagement' && request.method === 'POST') {
        const body = (await request.json()) as {
          clipId?: string;
          metric?: string;
          delta?: number;
          province?: string;
        };

        const clipId = typeof body?.clipId === 'string' ? body.clipId.trim() : '';
        const metric = typeof body?.metric === 'string' ? body.metric.trim() : '';
        const delta = body?.delta === -1 ? -1 : 1;

        if (!clipId || !VALID_METRICS.has(metric)) {
          return jsonResponse({ error: 'Invalid clipId or metric.' }, env, 400);
        }

        const scoreDelta = (METRIC_WEIGHTS[metric] || 1) * delta;
        const provSlug = slugifyProvince(body?.province);

        const cmds: Array<Array<string | number>> = [
          ['HINCRBY', REDIS_KEYS.clipStats(clipId), metric, delta],
          ['SADD', REDIS_KEYS.dirtyClipsSet(), clipId],
          ['ZINCRBY', REDIS_KEYS.hotFeedGlobal(), scoreDelta, clipId],
          ['ZINCRBY', REDIS_KEYS.hotFeedProvince(provSlug), scoreDelta, clipId],
        ];

        const [counterRes] = await redis.pipeline(cmds);
        return jsonResponse(
          {
            ok: true,
            clipId,
            metric,
            bufferedDelta: Number(counterRes?.result || 0),
          },
          env
        );
      }

      // 5. GET /api/edge/stats?ids=id1,id2 — leitura em lote de contadores Redis
      if (path === '/api/edge/stats' && request.method === 'GET') {
        const idsParam = url.searchParams.get('ids') || '';
        const ids = idsParam
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean)
          .slice(0, 30);

        if (ids.length === 0) {
          return jsonResponse({ stats: {} }, env);
        }

        const results = await redis.pipeline(
          ids.map((id) => ['HGETALL', REDIS_KEYS.clipStats(id)])
        );

        const stats: Record<string, Record<string, number>> = {};
        ids.forEach((id, idx) => {
          const raw = results[idx]?.result;
          const map: Record<string, number> = {};
          if (Array.isArray(raw)) {
            for (let j = 0; j < raw.length; j += 2) {
              map[String(raw[j])] = Number(raw[j + 1] || 0);
            }
          }
          stats[id] = map;
        });

        return jsonResponse({ stats }, env, 200, {
          'Cache-Control': 'public, max-age=3',
        });
      }

      // 6. POST /api/edge/presence — heartbeats efémeros no Redis (0 escritas Firestore)
      if (path === '/api/edge/presence' && request.method === 'POST') {
        const body = (await request.json()) as {
          sessionId?: string;
          province?: string;
        };
        const sessionId = typeof body?.sessionId === 'string' ? body.sessionId.trim() : '';
        if (!sessionId || sessionId.length > 120) {
          return jsonResponse({ error: 'Invalid sessionId.' }, env, 400);
        }

        const nowSec = Math.floor(Date.now() / 1000);
        const ttlSec = Math.max(30, Number(env.PRESENCE_TTL_SECONDS || 65));
        const cutoff = nowSec - ttlSec;
        const provSlug = slugifyProvince(body?.province);

        const results = await redis.pipeline([
          ['ZADD', REDIS_KEYS.presenceGlobal(), nowSec, sessionId],
          ['ZREMRANGEBYSCORE', REDIS_KEYS.presenceGlobal(), '-inf', cutoff],
          ['ZCARD', REDIS_KEYS.presenceGlobal()],
          ['ZADD', REDIS_KEYS.presenceProvince(provSlug), nowSec, sessionId],
          ['ZREMRANGEBYSCORE', REDIS_KEYS.presenceProvince(provSlug), '-inf', cutoff],
          ['ZCARD', REDIS_KEYS.presenceProvince(provSlug)],
        ]);

        return jsonResponse(
          {
            ok: true,
            onlineGlobal: Number(results[2]?.result || 1),
            onlineProvince: Number(results[5]?.result || 1),
            province: provSlug,
          },
          env
        );
      }

      // 7. GET /api/edge/presence?province=luanda
      if (path === '/api/edge/presence' && request.method === 'GET') {
        const nowSec = Math.floor(Date.now() / 1000);
        const ttlSec = Math.max(30, Number(env.PRESENCE_TTL_SECONDS || 65));
        const cutoff = nowSec - ttlSec;
        const provinceParam = url.searchParams.get('province');
        const provSlug = slugifyProvince(provinceParam || 'angola');

        const results = await redis.pipeline([
          ['ZREMRANGEBYSCORE', REDIS_KEYS.presenceGlobal(), '-inf', cutoff],
          ['ZCARD', REDIS_KEYS.presenceGlobal()],
          ['ZREMRANGEBYSCORE', REDIS_KEYS.presenceProvince(provSlug), '-inf', cutoff],
          ['ZCARD', REDIS_KEYS.presenceProvince(provSlug)],
        ]);

        return jsonResponse(
          {
            onlineGlobal: Number(results[1]?.result || 0),
            onlineProvince: Number(results[3]?.result || 0),
            province: provSlug,
          },
          env
        );
      }

      return jsonResponse({ error: 'Edge route not found.' }, env, 404);
    } catch (err) {
      return jsonResponse(
        {
          error: err instanceof Error ? err.message : 'Unexpected Cloudflare Edge error',
        },
        env,
        500
      );
    }
  },
};
