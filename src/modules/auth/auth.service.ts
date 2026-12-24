import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  updateProfile,
} from 'firebase/auth';
import { doc, setDoc, serverTimestamp } from 'firebase/firestore'; 
import { auth, db } from '../../shared/services/firebase';

export class AuthService {
  // --- LOGIN ---
  static async login(email: string, password: string) {
    const cred = await signInWithEmailAndPassword(auth, email, password);

    // Registo de ID único do dispositivo para telemetria/sessões da rede social
    let deviceId = localStorage.getItem('bazar_device_id');
    if (!deviceId) {
      deviceId = `device_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
      localStorage.setItem('bazar_device_id', deviceId);
    }

    return cred.user;
  }

  // --- REGISTO NA REDE SOCIAL BAZAR ---
  static async register(email: string, password: string, name: string, username?: string) {
    const cred = await createUserWithEmailAndPassword(auth, email, password);

    if (cred.user) {
      await updateProfile(cred.user, { displayName: name });
    }

    // Inicialização direta do perfil social (sem paywalls de cinema ou trial de planos)
    const baseUsername = username || email.split('@')[0].toLowerCase().replace(/[^a-z0-9_]/g, '_');
    
    await setDoc(doc(db, 'users', cred.user.uid), {
      uid: cred.user.uid,
      name,
      username: baseUsername,
      email: cred.user.email,
      role: 'user',
      status: 'active',
      profileImage: '',
      bio: '',
      followersCount: 0,
      followingCount: 0,
      createdAt: serverTimestamp(),
    });

    return cred.user;
  }

  // --- LOGOUT ---
  static async logout() {
    return signOut(auth);
  }
}