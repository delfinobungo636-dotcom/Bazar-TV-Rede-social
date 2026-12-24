/**
 * scalableEngagementService.ts
 * Motor de escritas e leituras distribuídas:
 * - Shards de contadores (`clip_metrics/{clipId}/shards/{0..9}`) para evitar contenção de escrita
 * - Ledgers isolados em `clip_interactions/{clipId}/(likes|saves|views)/{uid}`
 * - Fan-out para `feed_buckets/global` e `feed_buckets/{provinceSlug}`
 * - Write-behind ultra-rápido na Cloudflare + Upstash Redis via `edgeCacheService`
 */

import {
  collection,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  writeBatch,
} from 'firebase/firestore';
import { db } from './firebase';
import {
  COLLECTIONS,
  METRIC_SHARD_COUNT,
  computeInitialHotScore,
  getRandomShardId,
  slugifyProvince,
  type ClipMetricsSummary,
  type FeedBucketEntry,
} from '../db/nosqlSchema';
import {
  fetchEdgeFeed,
  fetchEdgeStats,
  isEdgeCacheEnabled,
  syncClipsToEdge,
  trackEdgeEngagement,
  type EdgeClipCard,
  type EdgeEngagementMetric,
} from './edgeCacheService';

/**
 * Incrementa um contador num shard aleatório (0..9) + dispara atualização instantânea no Upstash Redis.
 * Elimina o limite de 1 escrita/segundo por documento no Firestore em vídeos virais.
 */
export async function incrementShardedMetric(
  clipId: string,
  metric: EdgeEngagementMetric,
  delta: 1 | -1 = 1,
  province?: string
): Promise<void> {
  if (!clipId) return;

  // 1. Dispara write-behind no Edge (Cloudflare + Upstash Redis) sem bloquear a UI
  if (isEdgeCacheEnabled()) {
    void trackEdgeEngagement({ clipId, metric, delta, province });
  }

  // 2. Escreve num shard aleatório dentro de clip_metrics/{clipId}/shards/{0..9}
  try {
    const shardId = getRandomShardId(METRIC_SHARD_COUNT);
    const shardRef = doc(db, COLLECTIONS.clipMetricShard(clipId, shardId));
    await setDoc(
      shardRef,
      {
        [metric]: increment(delta),
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  } catch (err: unknown) {
    const code = (err as { code?: string })?.code;
    if (code !== 'permission-denied') {
      console.warn('Falha ao atualizar shard de métrica:', err);
    }
  }
}

/**
 * Regista ou remove uma interação individual (like, save, view) nas pastas dedicadas
 * (`clip_interactions` + `user_vault` + shard de `clip_metrics` + Redis).
 */
export async function recordScalableInteraction(params: {
  clipId: string;
  actorId: string;
  type: 'like' | 'save' | 'view';
  active: boolean;
  province?: string;
}): Promise<void> {
  const { clipId, actorId, type, active, province } = params;
  if (!clipId || !actorId) return;

  const metricMap: Record<'like' | 'save' | 'view', EdgeEngagementMetric> = {
    like: 'likesCount',
    save: 'savesCount',
    view: 'viewsCount',
  };

  const metric = metricMap[type];
  const delta: 1 | -1 = active ? 1 : -1;

  // 1. Edge write-behind
  if (isEdgeCacheEnabled()) {
    void trackEdgeEngagement({ clipId, metric, delta, province });
  }

  // 2. Batch atómico na pasta de interações + shard + cofre do utilizador
  try {
    const batch = writeBatch(db);
    const interactionPath =
      type === 'like'
        ? COLLECTIONS.clipLikeEntry(clipId, actorId)
        : type === 'save'
          ? COLLECTIONS.clipSaveEntry(clipId, actorId)
          : COLLECTIONS.clipViewEntry(clipId, actorId);

    const interactionRef = doc(db, interactionPath);
    if (active) {
      batch.set(
        interactionRef,
        {
          actorId,
          clipId,
          createdAt: serverTimestamp(),
          createdAtMs: Date.now(),
        },
        { merge: true }
      );
    } else {
      batch.delete(interactionRef);
    }

    // Cofre pessoal para vídeos guardados
    if (type === 'save') {
      const vaultRef = doc(db, COLLECTIONS.userSavedClips(actorId), clipId);
      if (active) {
        batch.set(vaultRef, { clipId, savedAt: serverTimestamp(), savedAtMs: Date.now() }, { merge: true });
      } else {
        batch.delete(vaultRef);
      }
    }

    // Contador distribuído num shard 0..9
    const shardId = getRandomShardId(METRIC_SHARD_COUNT);
    const shardRef = doc(db, COLLECTIONS.clipMetricShard(clipId, shardId));
    batch.set(
      shardRef,
      {
        [metric]: increment(delta),
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );

    await batch.commit();
  } catch (err: unknown) {
    const code = (err as { code?: string })?.code;
    if (code !== 'permission-denied') {
      console.warn(`Falha ao gravar interação (${type}):`, err);
    }
  }
}

/**
 * Faz fan-out de um novo clip para os buckets regionais (`feed_buckets/global` e província),
 * inicializa a pasta `clip_metrics/{clipId}` e aquece imediatamente o cache Upstash Redis.
 */
export async function publishClipToFeedBuckets(entry: {
  clipId: string;
  publisherId: string;
  authorName?: string;
  authorImage?: string;
  title: string;
  description?: string;
  videoUrl: string;
  coverUrl?: string;
  province?: string;
  createdAtMs?: number;
}): Promise<void> {
  const createdAtMs = entry.createdAtMs || Date.now();
  const province = entry.province || 'Angola';
  const provinceSlug = slugifyProvince(province);
  const hotScore = computeInitialHotScore(createdAtMs);

  const bucketPayload: FeedBucketEntry = {
    clipId: entry.clipId,
    publisherId: entry.publisherId,
    authorName: entry.authorName || 'Criador Bazar TV',
    authorImage: entry.authorImage || '',
    title: entry.title,
    description: entry.description || '',
    videoUrl: entry.videoUrl,
    coverUrl: entry.coverUrl || '',
    province,
    provinceSlug,
    hotScore,
    createdAtMs,
    likesCount: 0,
    viewsCount: 0,
    savesCount: 0,
    commentsCount: 0,
  };

  try {
    const batch = writeBatch(db);

    // Bucket Global
    batch.set(doc(db, COLLECTIONS.feedBucketClipDoc('global', entry.clipId)), bucketPayload);

    // Bucket Provincial (Luanda, Cabinda, Benguela, Huambo, Huíla, etc.)
    if (provinceSlug !== 'global') {
      batch.set(doc(db, COLLECTIONS.feedBucketClipDoc(provinceSlug, entry.clipId)), bucketPayload);
    }

    // Pasta de métricas base
    const metricsSummary: ClipMetricsSummary = {
      clipId: entry.clipId,
      viewsCount: 0,
      likesCount: 0,
      savesCount: 0,
      commentsCount: 0,
      sharesCount: 0,
      completionsCount: 0,
      shardCount: METRIC_SHARD_COUNT,
      updatedAtMs: createdAtMs,
    };
    batch.set(doc(db, COLLECTIONS.clipMetricDoc(entry.clipId)), metricsSummary, { merge: true });

    await batch.commit();
  } catch (err: unknown) {
    const code = (err as { code?: string })?.code;
    if (code !== 'permission-denied') {
      console.warn('Falha no fan-out para feed_buckets:', err);
    }
  }

  // Aquece cache Cloudflare + Upstash Redis em background
  if (isEdgeCacheEnabled()) {
    void syncClipsToEdge([
      {
        id: entry.clipId,
        publisherId: entry.publisherId,
        authorName: bucketPayload.authorName,
        authorImage: bucketPayload.authorImage,
        title: bucketPayload.title,
        description: bucketPayload.description,
        videoUrl: bucketPayload.videoUrl,
        coverUrl: bucketPayload.coverUrl,
        province,
        createdAtMs,
        likesCount: 0,
        viewsCount: 0,
        savesCount: 0,
        commentsCount: 0,
      },
    ]);
  }
}

/**
 * Soma os contadores base + todos os shards 0..9 + deltas quentes do Upstash Redis.
 */
export async function readAggregatedClipMetrics(clipId: string): Promise<ClipMetricsSummary> {
  const totals: ClipMetricsSummary = {
    clipId,
    viewsCount: 0,
    likesCount: 0,
    savesCount: 0,
    commentsCount: 0,
    sharesCount: 0,
    completionsCount: 0,
    shardCount: METRIC_SHARD_COUNT,
    updatedAtMs: Date.now(),
  };

  try {
    const [baseSnap, shardsSnap, edgeStats] = await Promise.all([
      getDoc(doc(db, COLLECTIONS.clipMetricDoc(clipId))),
      getDocs(collection(db, COLLECTIONS.clipMetricShards(clipId))),
      isEdgeCacheEnabled() ? fetchEdgeStats([clipId]) : Promise.resolve(null),
    ]);

    if (baseSnap.exists()) {
      const base = baseSnap.data();
      totals.viewsCount += Number(base.viewsCount || 0);
      totals.likesCount += Number(base.likesCount || 0);
      totals.savesCount += Number(base.savesCount || 0);
      totals.commentsCount += Number(base.commentsCount || 0);
      totals.sharesCount += Number(base.sharesCount || 0);
      totals.completionsCount += Number(base.completionsCount || 0);
    }

    shardsSnap.forEach((s) => {
      const d = s.data();
      totals.viewsCount += Number(d.viewsCount || 0);
      totals.likesCount += Number(d.likesCount || 0);
      totals.savesCount += Number(d.savesCount || 0);
      totals.commentsCount += Number(d.commentsCount || 0);
      totals.sharesCount += Number(d.sharesCount || 0);
      totals.completionsCount += Number(d.completionsCount || 0);
    });

    const redisDelta = edgeStats?.[clipId];
    if (redisDelta) {
      totals.viewsCount = Math.max(totals.viewsCount, Number(redisDelta.viewsCount || 0));
      totals.likesCount = Math.max(totals.likesCount, Number(redisDelta.likesCount || 0));
      totals.savesCount = Math.max(totals.savesCount, Number(redisDelta.savesCount || 0));
      totals.commentsCount = Math.max(totals.commentsCount, Number(redisDelta.commentsCount || 0));
      totals.sharesCount = Math.max(totals.sharesCount, Number(redisDelta.sharesCount || 0));
      totals.completionsCount = Math.max(
        totals.completionsCount,
        Number(redisDelta.completionsCount || 0)
      );
    }
  } catch {
    // Retorna resumo seguro em caso de indisponibilidade
  }

  return totals;
}

/**
 * Leitura de feed ultra-rápida:
 * 1. Tenta Cloudflare Worker + Upstash Redis (< 50ms).
 * 2. Fallback para `feed_buckets/{provinceSlug}/clips` no Firestore e aquece o Redis em background.
 */
export async function fetchRegionalBucketClips(options?: {
  province?: string;
  offset?: number;
  limitCount?: number;
}): Promise<{ clips: EdgeClipCard[]; source: 'upstash-redis' | 'firestore-bucket' }> {
  const limitCount = Math.min(30, Math.max(1, options?.limitCount || 15));
  const provinceSlug = options?.province ? slugifyProvince(options.province) : 'global';

  if (isEdgeCacheEnabled()) {
    const edgeData = await fetchEdgeFeed({
      province: provinceSlug === 'global' ? undefined : provinceSlug,
      offset: options?.offset || 0,
      limit: limitCount,
    });
    if (edgeData && edgeData.clips.length > 0) {
      return { clips: edgeData.clips, source: 'upstash-redis' };
    }
  }

  try {
    const bucketQ = query(
      collection(db, COLLECTIONS.feedBucketClips(provinceSlug)),
      orderBy('hotScore', 'desc'),
      limit(limitCount)
    );
    const snap = await getDocs(bucketQ);
    const clips: EdgeClipCard[] = snap.docs.map((d) => {
      const data = d.data() as FeedBucketEntry;
      return {
        id: data.clipId || d.id,
        publisherId: data.publisherId,
        authorName: data.authorName,
        authorImage: data.authorImage,
        title: data.title,
        description: data.description,
        videoUrl: data.videoUrl,
        coverUrl: data.coverUrl,
        province: data.province,
        createdAtMs: data.createdAtMs,
        likesCount: data.likesCount,
        viewsCount: data.viewsCount,
        savesCount: data.savesCount,
        commentsCount: data.commentsCount,
      };
    });

    if (clips.length > 0 && isEdgeCacheEnabled()) {
      void syncClipsToEdge(clips);
    }

    return { clips, source: 'firestore-bucket' };
  } catch {
    return { clips: [], source: 'firestore-bucket' };
  }
}
