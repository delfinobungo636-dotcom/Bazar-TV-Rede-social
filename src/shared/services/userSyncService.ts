import { User, updateProfile } from 'firebase/auth';
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import { db } from './firebase';

const ADMIN_FALLBACK_EMAIL = 'geral@bazartv-ao.com';
const inFlightSync = new Map<string, Promise<void>>();

export interface UserProfileSyncOverrides {
  name?: string;
  username?: string;
  plan?: string;
}

function buildSafeDisplayName(firebaseUser: User, explicitName?: string): string {
  const cleaned = explicitName?.trim() || firebaseUser.displayName?.trim();
  if (cleaned) return cleaned;
  const emailPrefix = (firebaseUser.email || '').split('@')[0]?.trim();
  return emailPrefix || 'Membro Bazar';
}

function buildSafeUsername(name: string, email?: string | null, explicitUsername?: string): string {
  const base =
    explicitUsername?.trim() ||
    (email ? email.split('@')[0] : '') ||
    name ||
    'bazar_user';
  return (
    base
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9_]/g, '_')
      .replace(/_+/g, '_')
      .replace(/^_+|_+$/g, '') || 'bazar_user'
  );
}

/**
 * Autodiagnóstico e autocura de contas de utilizador:
 * Garante que NENHUM utilizador autenticado no Firebase Auth fique sem documento válido
 * em `users/{uid}` no Firestore (ou com campos críticos em falta).
 * Usa sempre `merge: true` para nunca apagar dados existentes do perfil.
 */
export async function ensureUserProfileDocument(
  firebaseUser: User,
  overrides: UserProfileSyncOverrides = {}
): Promise<void> {
  if (!firebaseUser?.uid) return;

  const existingPromise = inFlightSync.get(firebaseUser.uid);
  if (existingPromise) return existingPromise;

  const task = (async () => {
    const userRef = doc(db, 'users', firebaseUser.uid);
    const snap = await getDoc(userRef);

    const resolvedName = buildSafeDisplayName(firebaseUser, overrides.name);
    const resolvedUsername = buildSafeUsername(resolvedName, firebaseUser.email, overrides.username);
    const isAdminEmail = (firebaseUser.email || '').toLowerCase() === ADMIN_FALLBACK_EMAIL;

    // Sincroniza displayName no Firebase Auth se estiver vazio
    if (!firebaseUser.displayName && resolvedName) {
      await updateProfile(firebaseUser, { displayName: resolvedName }).catch(() => {});
    }

    if (!snap.exists()) {
      await setDoc(
        userRef,
        {
          uid: firebaseUser.uid,
          name: resolvedName,
          username: resolvedUsername,
          email: firebaseUser.email || '',
          role: isAdminEmail ? 'admin' : 'user',
          status: 'active',
          subscriptionStatus: 'active',
          plan: overrides.plan || 'membro',
          profileImage: firebaseUser.photoURL || '',
          bio: '',
          followersCount: 0,
          followingCount: 0,
          followers: [],
          following: [],
          savedClips: [],
          active_sessions: [],
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
      return;
    }

    // Autodiagnóstico: verifica se faltam campos essenciais no documento existente
    const data = snap.data() || {};
    const patch: Record<string, unknown> = {};

    if (!data.uid) patch.uid = firebaseUser.uid;
    if (!data.name || !String(data.name).trim()) patch.name = resolvedName;
    if (!data.username || !String(data.username).trim()) patch.username = resolvedUsername;
    if (!data.email && firebaseUser.email) patch.email = firebaseUser.email;
    if (!data.role) patch.role = isAdminEmail ? 'admin' : 'user';
    if (!data.status) patch.status = 'active';
    if (!data.subscriptionStatus) patch.subscriptionStatus = 'active';
    if (!data.plan) patch.plan = overrides.plan || 'membro';
    if (typeof data.followersCount !== 'number') {
      patch.followersCount = Array.isArray(data.followers) ? data.followers.length : 0;
    }
    if (typeof data.followingCount !== 'number') {
      patch.followingCount = Array.isArray(data.following) ? data.following.length : 0;
    }
    if (!data.createdAt) patch.createdAt = serverTimestamp();

    if (Object.keys(patch).length > 0) {
      patch.updatedAt = serverTimestamp();
      await setDoc(userRef, patch, { merge: true });
    }
  })()
    .catch((err) => {
      if (err?.code !== 'permission-denied') {
        console.warn('[Bazar Social] Aviso no autodiagnóstico do perfil:', err?.message || err);
      }
    })
    .finally(() => {
      inFlightSync.delete(firebaseUser.uid);
    });

  inFlightSync.set(firebaseUser.uid, task);
  return task;
}
