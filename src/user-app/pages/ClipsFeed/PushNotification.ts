// ==========================================
// PushNotification.ts — Web Push + FCM (Bazar TV Social)
// ==========================================
import { getMessaging, getToken, onMessage, isSupported } from 'firebase/messaging';
import { doc, updateDoc, arrayUnion, arrayRemove, setDoc } from 'firebase/firestore';
import { app, db, firebaseConfig } from '../../../shared/services/firebase';

const VAPID_KEY = import.meta.env.VITE_FIREBASE_VAPID_KEY || '';

let foregroundListenerAttached = false;

export async function requestPushPermissionAndRegister(userId: string): Promise<'granted' | 'denied' | 'unsupported'> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  const permission = await Notification.requestPermission();
  if (permission !== 'granted') return 'denied';
  await initPushNotifications(userId, true);
  return 'granted';
}

export async function initPushNotifications(
  userId: string,
  allowPrompt = false
): Promise<string | null> {
  if (!userId || typeof window === 'undefined') return null;

  try {
    if (!('Notification' in window) || !('serviceWorker' in navigator)) {
      return null;
    }

    let permission = Notification.permission;
    if (permission === 'default' && allowPrompt) {
      permission = await Notification.requestPermission();
    }
    if (permission !== 'granted') {
      return null;
    }

    const supported = await isSupported().catch(() => false);
    if (!supported) return null;

    const swParams = new URLSearchParams({
      apiKey: firebaseConfig.apiKey,
      authDomain: firebaseConfig.authDomain,
      projectId: firebaseConfig.projectId,
      storageBucket: firebaseConfig.storageBucket,
      messagingSenderId: firebaseConfig.messagingSenderId,
      appId: firebaseConfig.appId,
    });

    const registration = await navigator.serviceWorker
      .register(`/firebase-messaging-sw.js?${swParams.toString()}`, {
        scope: '/firebase-cloud-messaging-push-scope',
      })
      .catch(() => navigator.serviceWorker.ready);

    const messaging = getMessaging(app);

    if (!foregroundListenerAttached) {
      foregroundListenerAttached = true;
      onMessage(messaging, (payload) => {
        const title = payload.notification?.title || payload.data?.title || 'Bazar Social';
        const body = payload.notification?.body || payload.data?.body || '';
        if (Notification.permission === 'granted') {
          new Notification(title, {
            body,
            icon: '/pwa-192x192.png',
            badge: '/pwa-192x192.png',
          });
        }
      });
    }

    // Só gera token Web Push quando a chave VAPID pública está configurada
    if (!VAPID_KEY || VAPID_KEY.includes('<')) {
      return null;
    }

    const token = await getToken(messaging, {
      vapidKey: VAPID_KEY,
      serviceWorkerRegistration: registration,
    });

    if (!token) return null;

    await setDoc(
      doc(db, 'users', userId),
      {
        fcmTokens: arrayUnion(token),
        pushNotificationsEnabled: true,
      },
      { merge: true }
    );

    localStorage.setItem('bazar_fcm_token', token);
    return token;
  } catch (err) {
    console.warn('Push notifications indisponíveis neste ambiente:', err);
    return null;
  }
}

export async function removePushToken(userId: string, token?: string): Promise<void> {
  const tokenToRemove = token || localStorage.getItem('bazar_fcm_token') || '';
  if (!userId || !tokenToRemove) return;
  try {
    await updateDoc(doc(db, 'users', userId), { fcmTokens: arrayRemove(tokenToRemove) });
    localStorage.removeItem('bazar_fcm_token');
  } catch {
    // Ignora falha no logout
  }
}