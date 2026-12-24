// likeService.ts — Gestão escalável de gostos (Likes)
import { db } from '../../shared/services/firebase';
import { doc, getDoc, setDoc, deleteDoc, updateDoc, increment, serverTimestamp } from 'firebase/firestore';

/**
 * Dar ou remover gosto num corte de forma atómica e escalável
 */
export const toggleClipLike = async (clipId: string, myUid: string, isCurrentlyLiked: boolean): Promise<boolean> => {
  if (!clipId || !myUid) return isCurrentlyLiked;

  const likeRef = doc(db, `clips/${clipId}/likes/${myUid}`);
  const clipRef = doc(db, 'clips', clipId);

  if (isCurrentlyLiked) {
    await deleteDoc(likeRef);
    await updateDoc(clipRef, { likesCount: increment(-1) });
    return false;
  } else {
    await setDoc(likeRef, {
      userId: myUid,
      createdAt: serverTimestamp()
    });
    await updateDoc(clipRef, { likesCount: increment(1) });
    return true;
  } 
};

/**
 * Verificar se o utilizador já deu gostou num determinado corte
 */
export const checkIfUserLikedClip = async (clipId: string, myUid: string): Promise<boolean> => {
  if (!clipId || !myUid) return false;
  const likeSnap = await getDoc(doc(db, `clips/${clipId}/likes/${myUid}`));
  return likeSnap.exists();
};