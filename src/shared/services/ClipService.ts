import { collection, doc, setDoc, deleteDoc, updateDoc, writeBatch, serverTimestamp, increment } from 'firebase/firestore';
import { db } from './firebase';

export interface ClipItem {
  id: string;
  title: string;
  description?: string;
  videoUrl: string;
  posterUrl?: string;
  tags?: string;
  publisherId: string;
  createdAt?: any;
  viewsCount?: number;
  commentsCount?: number;
  likes?: number;
}

// Publica o corte unificando no feed global (clips) e nos cortes do próprio utilizador
export const publicarCorte = async (userId: string, videoData: { url: string; title: string; description?: string; thumbnail?: string; tags?: string }) => {
  try {
    const batch = writeBatch(db);
    const globalCortesRef = doc(collection(db, 'clips')); 
    const userProfileRef = doc(collection(db, `users/${userId}/meusCortes`), globalCortesRef.id);

    const novoCorte = {
      publisherId: userId,
      videoUrl: videoData.url,
      title: videoData.title,
      description: videoData.description || '',
      posterUrl: videoData.thumbnail || '',
      tags: videoData.tags || 'BAZAR TV • COMUNIDADE',
      createdAt: serverTimestamp(),
      likedBy: [],
      savedBy: [],
      viewedBy: [],
      guestViewedBy: [],
      viewsCount: 0,
      commentsCount: 0,
      completionsCount: 0
    };

    batch.set(globalCortesRef, novoCorte);
    batch.set(userProfileRef, novoCorte);
    await batch.commit();
    return { sucesso: true, id: globalCortesRef.id };
  } catch (error) {
    console.error('Erro ao publicar corte social:', error);
    return { sucesso: false, error };
  }
};

// Sistema de Seguidores Social (Following / Followers)
export const seguirUtilizador = async (currentUserId: string, targetUserId: string) => {
  if (currentUserId === targetUserId) return;
  const followingRef = doc(db, `users/${currentUserId}/following`, targetUserId);
  const followerRef = doc(db, `users/${targetUserId}/followers`, currentUserId);

  await setDoc(followingRef, { timestamp: serverTimestamp() });
  await setDoc(followerRef, { timestamp: serverTimestamp() });

  // Incrementa contadores nas respetivas contas
  await updateDoc(doc(db, 'users', currentUserId), { followingCount: increment(1) });
  await updateDoc(doc(db, 'users', targetUserId), { followersCount: increment(1) });
};

export const deixarDeSeguirUtilizador = async (currentUserId: string, targetUserId: string) => {
  if (currentUserId === targetUserId) return;
  const followingRef = doc(db, `users/${currentUserId}/following`, targetUserId);
  const followerRef = doc(db, `users/${targetUserId}/followers`, currentUserId);

  await deleteDoc(followingRef);
  await deleteDoc(followerRef);

  // Decrementa contadores nas respetivas contas
  await updateDoc(doc(db, 'users', currentUserId), { followingCount: increment(-1) });
  await updateDoc(doc(db, 'users', targetUserId), { followersCount: increment(-1) });
};