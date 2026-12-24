import { onDocumentCreated } from "firebase-functions/v2/firestore";
import * as admin from "firebase-admin";

if (admin.apps.length === 0) {
  admin.initializeApp();
}

// Tipagem estrita da notificação (Sem "any")
interface SocialNotification {
  recipientId: string;
  type: 'follow' | 'new_post' | 'clip_like' | 'comment' | 'group_message';
  actorName: string;
  actorImage?: string;
  textPreview?: string;
}

// O GATILHO ESTÁ AGORA APONTADO PARA A REDE SOCIAL
export const onSocialNotificationCreated = onDocumentCreated(
  "social_notifications/{notificationId}",
  async (event) => {
    const snap = event.data;
    if (!snap) return;

    // Fazemos o cast seguro para a nossa interface
    const notif = snap.data() as SocialNotification;
    
    if (!notif.recipientId) return;
    
    // 1. Busca o utilizador que vai receber
    const userDoc = await admin.firestore().doc(`users/${notif.recipientId}`).get();
    if (!userDoc.exists) return;

    const userData = userDoc.data();
    if (!userData) return;

    // Suporta tanto o formato de token único (fcmToken) como o array (fcmTokens)
    let fcmTokens: string[] = [];
    if (Array.isArray(userData.fcmTokens)) {
      fcmTokens = userData.fcmTokens as string[];
    } else if (typeof userData.fcmToken === 'string') {
      fcmTokens = [userData.fcmToken];
    }

    if (fcmTokens.length === 0) return;

    // 2. Define os textos baseados no tipo de interação
    const title = "Bazar TV";
    let body = "";
    
    switch (notif.type) {
      case 'follow':
        body = `${notif.actorName} começou a seguir-te!`;
        break;
      case 'new_post':
        body = `${notif.actorName} publicou um novo corte: ${notif.textPreview || 'Vê agora!'}`;
        break;
      case 'clip_like':
        body = `${notif.actorName} gostou do teu corte!`;
        break;
      case 'comment':
        body = `${notif.actorName} comentou no teu corte.`;
        break;
      case 'group_message':
        body = `${notif.actorName} interagiu num grupo: ${notif.textPreview || 'Vê agora!'}`;
        break;
      default:
        return; // Tipo desconhecido, aborta a execução silenciosamente
    }

    if (body === "") return;

    // 3. Envia o Push de forma paralela e segura
    try {
      const messages = fcmTokens.map((token: string) => ({
        token: token,
        notification: {
          title,
          body,
        },
        webpush: {
          notification: {
            icon: notif.actorImage || '/logo.png'
          }
        }
      }));

      const response = await admin.messaging().sendEach(messages);
      console.log(`[Push Notification] Enviadas: ${response.successCount}, Falhas: ${response.failureCount}`);
    } catch (error) {
      console.error('[ERRO] Falha ao enviar notificação push:', error);
    }
  }
);