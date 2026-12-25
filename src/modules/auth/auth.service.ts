import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  updateProfile,
} from 'firebase/auth';
import { auth } from '../../shared/services/firebase';
import { ensureUserProfileDocument } from '../../shared/services/userSyncService';

export class AuthService {
  // --- LOGIN ---
  static async login(email: string, password: string) {
    const cred = await signInWithEmailAndPassword(auth, email, password);

    // Garante que o documento users/{uid} existe e está completo no Firestore
    await ensureUserProfileDocument(cred.user);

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
      await updateProfile(cred.user, { displayName: name.trim() }).catch(() => {});
      await ensureUserProfileDocument(cred.user, {
        name: name.trim(),
        username,
        plan: 'membro',
      });
    }

    return cred.user;
  }

  // --- LOGOUT ---
  static async logout() {
    return signOut(auth);
  }
}