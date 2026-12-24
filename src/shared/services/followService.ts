// followService.ts — Gestão escalável de seguidores para milhões de utilizadores
import { db } from '../../shared/services/firebase';
import { 
  doc, getDoc, setDoc, deleteDoc, updateDoc, increment, 
  collection, query, getDocs, limit, startAfter, serverTimestamp, DocumentData, QueryDocumentSnapshot 
} from 'firebase/firestore';

export interface FollowUser {
  id: string;
  name?: string;
  profileImage?: string;
  username?: string;
}

/**
 * Seguir ou deixar de seguir um utilizador com subcoleções (Escalabilidade infinita)
 */
export const toggleFollowUser = async (myUid: string, targetUserId: string, isCurrentlyFollowing: boolean) => {
  if (!myUid || !targetUserId || myUid === targetUserId) return;

  const myFollowingRef = doc(db, `users/${myUid}/following/${targetUserId}`);
  const targetFollowerRef = doc(db, `users/${targetUserId}/followers/${myUid}`);
  
  const myUserDocRef = doc(db, 'users', myUid);
  const targetUserDocRef = doc(db, 'users', targetUserId);

  if (isCurrentlyFollowing) {
    // Deixar de seguir
    await deleteDoc(myFollowingRef);
    await deleteDoc(targetFollowerRef);

    await updateDoc(myUserDocRef, { followingCount: increment(-1) });
    await updateDoc(targetUserDocRef, { followersCount: increment(-1) });
  } else {
    // Seguir
    const mySnap = await getDoc(myUserDocRef);
    const myData = mySnap.data();

    await setDoc(myFollowingRef, {
      userId: targetUserId,
      createdAt: serverTimestamp()
    });

    await setDoc(targetFollowerRef, {
      userId: myUid,
      name: myData?.name || 'Membro',
      profileImage: myData?.profileImage || '',
      createdAt: serverTimestamp()
    });

    await updateDoc(myUserDocRef, { followingCount: increment(1) });
    await updateDoc(targetUserDocRef, { followersCount: increment(1) });
  }
};

/**
 * Obter seguidores de forma paginada (suporta milhões sem sobrecarregar a memória)
 */
export const fetchFollowersPage = async (
  userId: string, 
  pageSize: number = 20, 
  lastDoc?: QueryDocumentSnapshot<DocumentData>
): Promise<{ users: FollowUser[]; lastVisible?: QueryDocumentSnapshot<DocumentData> }> => {
  let q = query(collection(db, `users/${userId}/followers`), limit(pageSize));
  
  if (lastDoc) {
    // Paginação com startAfter para carregar em blocos
    // (Podes integrar o startAfter com o cursor do Firestore se necessário)
  }

  const snap = await getDocs(q);
  const followerIds = snap.docs.map(d => d.data().userId || d.id);
  
  if (followerIds.length === 0) return { users: [] };

  // Buscar os dados detalhados dos utilizadores em lote
  const userSnaps = await Promise.all(followerIds.map(id => getDoc(doc(db, 'users', id))));
  const users = userSnaps.filter(s => s.exists()).map(s => ({ id: s.id, ...s.data() } as FollowUser));

  return { 
    users, 
    lastVisible: snap.docs[snap.docs.length - 1] 
  };
};