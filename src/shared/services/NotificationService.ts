import { collection, addDoc, serverTimestamp } from 'firebase/firestore';
import { db } from './firebase'; // Ajusta o caminho se necessário

// Todos os tipos de interações suportadas na tua Rede Social
export type SocialNotificationType = 
  | 'comment' 
  | 'clip_like' 
  | 'follow' 
  | 'new_post' 
  | 'group_message' 
  | 'group_request' 
  | 'group_accepted' 
  | 'story_view' 
  | 'story_like';

export const triggerSocialNotification = async (
  recipientId: string,
  type: SocialNotificationType,
  actorId: string,
  actorName: string,
  actorImage: string,
  extraData?: { textPreview?: string; clipId?: string; groupId?: string; }
) => {
  // Regra de Ouro: Um utilizador não deve receber notificações das suas próprias ações
  if (!recipientId || recipientId === actorId) return;

  try {
    await addDoc(collection(db, 'social_notifications'), {
      recipientId,
      type,
      actorId,
      actorName: actorName || 'Utilizador',
      actorImage: actorImage || '',
      textPreview: extraData?.textPreview || '',
      clipId: extraData?.clipId || null,
      groupId: extraData?.groupId || null,
      read: false,
      createdAt: serverTimestamp()
    });
    console.log(`[Bazar TV] Notificação do tipo ${type} disparada com sucesso!`);
  } catch (error) {
    console.error("[Bazar TV] Erro ao disparar notificação social:", error);
  }
};