/**
 * nosqlSchema.ts
 * Arquitetura NoSQL particionada por domínio ("pastas de coleções") para baixa latência
 * e alta escala na Bazar TV Social.
 *
 * Princípios aplicados:
 * 1. Zero arrays ilimitados (nunca guardar likedBy[], viewedBy[] em docs quentes).
 * 2. Separação entre metadados estáticos (clips), contadores distribuídos (clip_metrics/shards),
 *    interações individuais (clip_interactions), buckets regionais de feed (feed_buckets)
 *    e cofre privado do utilizador (user_vault).
 * 3. Documentos de feed enxutos (< 1 KB) prontos para hidratação em cache Upstash Redis.
 */

export const METRIC_SHARD_COUNT = 10;

export const COLLECTIONS = {
  // 1. Metadados enxutos do clip (imutáveis ou pouco alterados)
  CLIPS: 'clips',

  // 2. Pasta dedicada de métricas + shards distribuídos (evita contenção 1 write/s)
  CLIP_METRICS: 'clip_metrics',
  clipMetricDoc: (clipId: string) => `clip_metrics/${clipId}`,
  clipMetricShards: (clipId: string) => `clip_metrics/${clipId}/shards`,
  clipMetricShard: (clipId: string, shardId: number) =>
    `clip_metrics/${clipId}/shards/${shardId}`,

  // 3. Pasta dedicada de interações por utilizador (likes, saves, views)
  CLIP_INTERACTIONS: 'clip_interactions',
  clipLikesLedger: (clipId: string) => `clip_interactions/${clipId}/likes`,
  clipLikeEntry: (clipId: string, uid: string) => `clip_interactions/${clipId}/likes/${uid}`,
  clipSavesLedger: (clipId: string) => `clip_interactions/${clipId}/saves`,
  clipSaveEntry: (clipId: string, uid: string) => `clip_interactions/${clipId}/saves/${uid}`,
  clipViewsLedger: (clipId: string) => `clip_interactions/${clipId}/views`,
  clipViewEntry: (clipId: string, actorId: string) => `clip_interactions/${clipId}/views/${actorId}`,

  // 4. Pasta dedicada de comentários (fora do documento principal do clip)
  CLIP_COMMENTS: 'clip_comments',
  clipCommentsList: (clipId: string) => `clip_comments/${clipId}/items`,

  // 5. Buckets de feed pré-ordenados por província (global, luanda, cabinda, benguela...)
  FEED_BUCKETS: 'feed_buckets',
  feedBucketClips: (provinceSlug: string) => `feed_buckets/${provinceSlug}/clips`,
  feedBucketClipDoc: (provinceSlug: string, clipId: string) =>
    `feed_buckets/${provinceSlug}/clips/${clipId}`,

  // 6. Perfis e estatísticas de criadores separados (leitura rápida sem dados privados)
  CREATOR_PROFILES: 'creator_profiles',
  CREATOR_STATS: 'creator_stats',

  // 7. Cofre pessoal do utilizador (guardados, publicados, a seguir)
  USER_VAULT: 'user_vault',
  userSavedClips: (uid: string) => `user_vault/${uid}/saved`,
  userPublishedClips: (uid: string) => `user_vault/${uid}/published`,
  userFollowing: (uid: string) => `user_vault/${uid}/following`,

  // 8. Livro-razão append-only de monetização em Kwanza (AOA)
  MONETIZATION_LEDGER: 'monetization_ledger',
  userMonetizationEvents: (uid: string) => `monetization_ledger/${uid}/events`,
} as const;

export interface LeanClipDocument {
  id?: string;
  publisherId: string;
  authorName?: string;
  authorImage?: string;
  title: string;
  description: string;
  videoUrl: string;
  posterUrl: string;
  coverUrl?: string;
  tags: string;
  province: string;
  provinceSlug: string;
  schemaVersion: 2;
  createdAt?: unknown;
  createdAtMs: number;
  // Resumo rápido (atualizado por batch/edge; nunca usar arrays gigantes)
  viewsCount: number;
  likesCount: number;
  savesCount: number;
  commentsCount: number;
  sharesCount: number;
  completionsCount: number;
}

export interface ClipMetricsSummary {
  clipId: string;
  viewsCount: number;
  likesCount: number;
  savesCount: number;
  commentsCount: number;
  sharesCount: number;
  completionsCount: number;
  shardCount: number;
  updatedAtMs: number;
}

export interface FeedBucketEntry {
  clipId: string;
  publisherId: string;
  authorName: string;
  authorImage: string;
  title: string;
  description: string;
  videoUrl: string;
  coverUrl: string;
  province: string;
  provinceSlug: string;
  hotScore: number;
  createdAtMs: number;
  likesCount: number;
  viewsCount: number;
  savesCount: number;
  commentsCount: number;
}

export interface MonetizationLedgerEvent {
  userId: string;
  clipId?: string;
  type: 'view_payout' | 'gift' | 'withdrawal' | 'bonus';
  amountAOA: number;
  currency: 'AOA';
  status: 'pending' | 'settled' | 'reversed';
  createdAtMs: number;
}

export function slugifyProvince(value?: string): string {
  if (!value) return 'angola';
  return (
    value
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'angola'
  );
}

export function getRandomShardId(shardCount = METRIC_SHARD_COUNT): number {
  return Math.floor(Math.random() * Math.max(1, shardCount));
}

export function computeInitialHotScore(createdAtMs = Date.now()): number {
  // Base temporal crescente para que novos cortes entrem imediatamente no topo do bucket
  return Math.round((createdAtMs / 100000) * 100) / 100;
}
