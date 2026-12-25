import {
  collection,
  doc,
  writeBatch,
  serverTimestamp,
  increment,
} from 'firebase/firestore';
import { db } from './firebase';
import { COLLECTIONS, slugifyProvince } from '../db/nosqlSchema';
import { publishClipToFeedBuckets } from './scalableEngagementService';

export interface ClipItem {
  id: string;
  title: string;
  description?: string;
  videoUrl: string;
  posterUrl?: string;
  tags?: string;
  province?: string;
  publisherId: string;
  createdAt?: unknown;
  viewsCount?: number;
  commentsCount?: number;
  likes?: number;
}

/**
 * Publica o corte usando estrutura NoSQL particionada de baixa latência:
 * - `clips/{clipId}`: documento enxuto (<1KB), sem arrays ilimitados (likedBy/viewedBy removidos)
 * - `user_vault/{userId}/published/{clipId}` + compat `users/{userId}/meusCortes/{clipId}`
 * - `feed_buckets/global` + `feed_buckets/{provinceSlug}` + `clip_metrics/{clipId}`
 * - Sincronização imediata para Cloudflare + Upstash Redis
 */
export const publicarCorte = async (
  userId: string,
  videoData: {
    url: string;
    title: string;
    description?: string;
    thumbnail?: string;
    tags?: string;
    province?: string;
    authorName?: string;
    authorImage?: string;
  }
) => {
  try {
    const batch = writeBatch(db);
    const globalCortesRef = doc(collection(db, COLLECTIONS.CLIPS));
    const userVaultRef = doc(collection(db, COLLECTIONS.userPublishedClips(userId)), globalCortesRef.id);
    const userProfileCompatRef = doc(collection(db, `users/${userId}/meusCortes`), globalCortesRef.id);

    const createdAtMs = Date.now();
    const province = videoData.province || 'Angola';
    const provinceSlug = slugifyProvince(province);

    const leanClipDoc = {
      publisherId: userId,
      authorName: videoData.authorName || '',
      authorImage: videoData.authorImage || '',
      videoUrl: videoData.url,
      title: videoData.title,
      description: videoData.description || '',
      posterUrl: videoData.thumbnail || '',
      coverUrl: videoData.thumbnail || '',
      tags: videoData.tags || 'BAZAR TV • COMUNIDADE',
      province,
      provinceSlug,
      schemaVersion: 2,
      createdAt: serverTimestamp(),
      createdAtMs,
      viewsCount: 0,
      likesCount: 0,
      savesCount: 0,
      commentsCount: 0,
      sharesCount: 0,
      completionsCount: 0,
    };

    batch.set(globalCortesRef, leanClipDoc);
    batch.set(userVaultRef, {
      clipId: globalCortesRef.id,
      title: leanClipDoc.title,
      coverUrl: leanClipDoc.coverUrl,
      videoUrl: leanClipDoc.videoUrl,
      province,
      createdAt: serverTimestamp(),
      createdAtMs,
    });
    batch.set(userProfileCompatRef, leanClipDoc);

    await batch.commit();

    // Fan-out assíncrono para buckets regionais, pasta de métricas e cache Upstash Redis
    void publishClipToFeedBuckets({
      clipId: globalCortesRef.id,
      publisherId: userId,
      authorName: videoData.authorName,
      authorImage: videoData.authorImage,
      title: videoData.title,
      description: videoData.description,
      videoUrl: videoData.url,
      coverUrl: videoData.thumbnail,
      province,
      createdAtMs,
    });

    return { sucesso: true, id: globalCortesRef.id };
  } catch (error) {
    console.error('Erro ao publicar corte social:', error);
    return { sucesso: false, error };
  }
};

// Sistema de Seguidores Social (Following / Followers) em batch atómico
export const seguirUtilizador = async (currentUserId: string, targetUserId: string) => {
  if (currentUserId === targetUserId) return;
  const batch = writeBatch(db);

  batch.set(doc(db, `users/${currentUserId}/following`, targetUserId), {
    timestamp: serverTimestamp(),
  });
  batch.set(doc(db, COLLECTIONS.userFollowing(currentUserId), targetUserId), {
    targetUserId,
    timestamp: serverTimestamp(),
  });
  batch.set(doc(db, `users/${targetUserId}/followers`, currentUserId), {
    timestamp: serverTimestamp(),
  });
  batch.set(
    doc(db, 'users', currentUserId),
    { followingCount: increment(1) },
    { merge: true }
  );
  batch.set(
    doc(db, 'users', targetUserId),
    { followersCount: increment(1) },
    { merge: true }
  );
  batch.set(
    doc(db, COLLECTIONS.CREATOR_STATS, targetUserId),
    { followersCount: increment(1), updatedAt: serverTimestamp() },
    { merge: true }
  );

  await batch.commit();
};

export const deixarDeSeguirUtilizador = async (currentUserId: string, targetUserId: string) => {
  if (currentUserId === targetUserId) return;
  const batch = writeBatch(db);

  batch.delete(doc(db, `users/${currentUserId}/following`, targetUserId));
  batch.delete(doc(db, COLLECTIONS.userFollowing(currentUserId), targetUserId));
  batch.delete(doc(db, `users/${targetUserId}/followers`, currentUserId));
  batch.set(
    doc(db, 'users', currentUserId),
    { followingCount: increment(-1) },
    { merge: true }
  );
  batch.set(
    doc(db, 'users', targetUserId),
    { followersCount: increment(-1) },
    { merge: true }
  );
  batch.set(
    doc(db, COLLECTIONS.CREATOR_STATS, targetUserId),
    { followersCount: increment(-1), updatedAt: serverTimestamp() },
    { merge: true }
  );

  await batch.commit();
};