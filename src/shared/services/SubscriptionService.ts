import { db } from './firebase';
import { doc, setDoc, deleteDoc, serverTimestamp, updateDoc } from 'firebase/firestore';

/**
 * Regista ou atualiza a sessão ativa do utilizador ao entrar/selecionar plano
 */
export async function registerUserActivitySession(userId: string, userInfo: { name?: string; email?: string; planId: string; planName: string }) {
  try {
    const sessionRef = doc(db, 'active_sessions', userId);
    await setDoc(sessionRef, {
      userId,
      title: `${userInfo.name || 'Membro'} (${userInfo.planName})`,
      planId: userInfo.planId,
      planName: userInfo.planName,
      resolution: 'Social 9:16',
      bandwidthUsage: userInfo.planId === 'partner' ? 1.5 : 0.4,
      timestamp: serverTimestamp(),
      online: true,
    }, { merge: true });

    // Atualiza também o documento do utilizador com o plano atual
    const userRef = doc(db, 'users', userId);
    await updateDoc(userRef, {
      currentPlanId: userInfo.planId,
      currentPlanName: userInfo.planName,
      lastActiveAt: serverTimestamp()
    });
  } catch (error) {
    console.error('Erro ao registar telemetria de sessão do plano:', error);
  }
}

/**
 * Remove/encerra sessão no logout ou saída do app
 */
export async function clearUserActivitySession(userId: string) {
  try {
    const sessionRef = doc(db, 'active_sessions', userId);
    await deleteDoc(sessionRef);
  } catch (error) {
    console.error('Erro ao limpar sessão de utilizador:', error);
  }
}

/**
 * Valida se a subscrição/perfil está ativo
 */
export function isSubscriptionActive(sub?: { status?: string } | null): boolean {
  if (!sub) return false;
  return sub.status === 'active';
}