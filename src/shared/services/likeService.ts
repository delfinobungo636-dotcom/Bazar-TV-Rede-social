// likeService.ts — Gestão escalável de gostos (Likes) com sharding + Upstash Redis
import { db } from '../../shared/services/firebase';
import { doc, getDoc, setDoc, deleteDoc, updateDoc, increment, serverTimestamp } from 'firebase/firestore';
import { COLLECTIONS } from '../db/nosqlSchema';
import { recordScalableInteraction } from './scalableEngagementService';

/**
 * Dar ou remover gosto num corte de forma atómica, sharded e com write-behind em Redis
 */
export const toggleClipLike = async (
  clipId: string,
  myUid: string,
  isCurrentlyLiked: boolean,
  province?: string
): Promise<boolean> => {
  if (!clipId || !myUid) return isCurrentlyLiked;

  const nextActive = !isCurrentlyLiked;

  // 1. Grava na arquitetura escalável (clip_interactions + shard 0..9 + Upstash Redis)
  void recordScalableInteraction({
    clipId,
    actorId: myUid,
    type: 'like',
    active: nextActive,
    province,
  });

  // 2. Mantém compatibilidade com subcoleção e contador legado em `clips/{clipId}`
  const legacyLikeRef = doc(db, `clips/${clipId}/likes/${myUid}`);
  const clipRef = doc(db, 'clips', clipId);

  try {
    if (isCurrentlyLiked) {
      await deleteDoc(legacyLikeRef);
      await updateDoc(clipRef, { likesCount: increment(-1) });
      return false;
    } else {
      await setDoc(legacyLikeRef, {
        userId: myUid,
        createdAt: serverTimestamp(),
      });
      await updateDoc(clipRef, { likesCount: increment(1) });
      return true;
    }
  } catch {
    return nextActive;
  }
};

/**
 * Verificar se o utilizador já deu gosto num determinado corte (verifica pasta nova e legado)
 */
export const checkIfUserLikedClip = async (clipId: string, myUid: string): Promise<boolean> => {
  if (!clipId || !myUid) return false;
  const [partitionedSnap, legacySnap] = await Promise.all([
    getDoc(doc(db, COLLECTIONS.clipLikeEntry(clipId, myUid))).catch(() => null),
    getDoc(doc(db, `clips/${clipId}/likes/${myUid}`)).catch(() => null),
  ]);
  return Boolean(partitionedSnap?.exists() || legacySnap?.exists());
};