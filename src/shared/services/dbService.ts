import { 
  collection, doc, setDoc, getDoc, getDocs, updateDoc, 
  increment, deleteDoc 
} from 'firebase/firestore';
import { 
  signInWithEmailAndPassword, createUserWithEmailAndPassword, 
  signOut, updateProfile 
} from 'firebase/auth';
import { auth, db } from './firebase'; 

// COLEÇÕES SOCIAIS
const USERS_COLLECTION = 'users';
const CLIPS_COLLECTION = 'clips';

export const dbService = {
  // --- FUNÇÕES BÁSICAS ---
  init: async () => { console.log("Firebase Social Online"); },
  
  getCurrentUser: async (): Promise<any | null> => {
    if (!auth.currentUser) return null;
    const ref = doc(db, USERS_COLLECTION, auth.currentUser.uid);
    const snap = await getDoc(ref);
    return snap.exists() ? snap.data() : null;
  },

  login: async (email: string, password?: string): Promise<any> => {
    const uc = await signInWithEmailAndPassword(auth, email, password || '');
    const ref = doc(db, USERS_COLLECTION, uc.user.uid);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
       return { uid: uc.user.uid, email: uc.user.email, role: 'user' };
    }
    return snap.data();
  },

  register: async (name: string, email: string, password: string, phone?: string, plan?: string): Promise<any> => {
    const uc = await createUserWithEmailAndPassword(auth, email, password);
    
    const newUser = { 
        uid: uc.user.uid, 
        name, 
        email, 
        phone: phone || '', 
        plan: plan || 'membro', // Plano social grátis por defeito
        status: 'active', 
        role: 'user',
        profileImage: '', 
        bazarCardId: 'BZ-' + Math.floor(Math.random() * 900000), 
        bazarCardBalance: 0, 
        savedClips: [], // Substitui o antigo myList (VOD)
        following: [],
        followersCount: 0,
        followingCount: 0,
        createdAt: new Date().toISOString()
    };

    await setDoc(doc(db, USERS_COLLECTION, uc.user.uid), newUser);
    await updateProfile(uc.user, { displayName: name });
    
    return newUser; 
  },

  logout: async () => { await signOut(auth); },

  // --- FUNÇÕES DE CONTEÚDO (CORTES/CLIPS) ---
  addClip: async (item: any) => {
      const newItem = { ...item, id: Date.now().toString(), viewsCount: 0 };
      await setDoc(doc(db, CLIPS_COLLECTION, newItem.id), newItem);
      return newItem;
  },
  
  getClips: async (): Promise<any[]> => {
      const snap = await getDocs(collection(db, CLIPS_COLLECTION));
      return snap.docs.map(d => d.data());
  },
  
  incrementView: async (id: string) => { 
    const ref = doc(db, CLIPS_COLLECTION, id);
    try { await updateDoc(ref, { viewsCount: increment(1) }); } catch(e) { console.log("View não contada"); }
  },
  
  updateClip: async (item: any) => { 
      const { id, ...data } = item;
      await updateDoc(doc(db, CLIPS_COLLECTION, id), data); 
      return []; 
  },
  
  removeClip: async (id: string) => { 
      await deleteDoc(doc(db, CLIPS_COLLECTION, id)); 
      return []; 
  },

  // --- FUNÇÕES DE ADMIN ---
  getUsers: async (): Promise<any[]> => {
      const snap = await getDocs(collection(db, USERS_COLLECTION));
      return snap.docs.map(d => d.data());
  },
  
  approveUser: async (uid: string) => {
      await updateDoc(doc(db, USERS_COLLECTION, uid), { status: 'active', isVerified: true });
  },
  
  removeUser: async (uid: string) => { await deleteDoc(doc(db, USERS_COLLECTION, uid)); },

  // --- HELPERS SOCIAIS ---
  updateUser: async (uid: string, data: any) => { 
      await updateDoc(doc(db, USERS_COLLECTION, uid), data); 
      const snap = await getDoc(doc(db, USERS_COLLECTION, uid));
      return snap.data(); 
  },
  
  toggleSavedClip: async (uid: string, clipId: string) => {
      const ref = doc(db, USERS_COLLECTION, uid); 
      const s = await getDoc(ref);
      if(s.exists()) { 
          let saved = s.data().savedClips || []; 
          saved.includes(clipId) ? saved = saved.filter((i:string) => i !== clipId) : saved.push(clipId); 
          await updateDoc(ref, { savedClips: saved }); 
          return { ...s.data(), savedClips: saved }; 
      } 
      throw new Error("Erro: Utilizador não encontrado");
  }
};