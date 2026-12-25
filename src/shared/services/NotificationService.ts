import { collection, addDoc, serverTimestamp } from 'firebase/firestore';
import { db } from './firebase';

// Todos os tipos de interações suportadas na Rede Social Bazar Social
export type SocialNotificationType =
  | 'comment'
  | 'mention'
  | 'clip_like'
  | 'follow'
  | 'friend_request'
  | 'friend_accepted'
  | 'new_post'
  | 'group_message'
  | 'group_request'
  | 'group_accepted'
  | 'story_view'
  | 'story_like'
  | 'story_reply';

const NOTIFICATION_TITLES: Record<SocialNotificationType, string> = {
  comment: 'Novo comentário no teu corte',
  mention: 'Foste mencionado num comentário',
  clip_like: 'Novo gosto no teu corte',
  follow: 'Novo seguidor',
  friend_request: 'Novo pedido de amizade',
  friend_accepted: 'Pedido de amizade aceite',
  new_post: 'Nova publicação',
  group_message: 'Nova mensagem no grupo',
  group_request: 'Pedido para entrar no grupo',
  group_accepted: 'Foste aceite no grupo',
  story_view: 'Visualização no teu Story',
  story_like: 'Reação no teu Story',
  story_reply: 'Resposta ao teu Story',
};

export const triggerSocialNotification = async (
  recipientId: string,
  type: SocialNotificationType,
  actorId: string,
  actorName: string,
  actorImage: string,
  extraData?: { textPreview?: string; clipId?: string; groupId?: string; storyId?: string }
) => {
  // Um utilizador não recebe notificações das suas próprias ações
  if (!recipientId || recipientId === actorId) return;

  const payload = {
    recipientId,
    userId: recipientId,
    type,
    title: NOTIFICATION_TITLES[type] || 'Nova atividade',
    actorId,
    actorName: actorName || 'Membro Bazar',
    actorImage: actorImage || '',
    textPreview: extraData?.textPreview || '',
    message: extraData?.textPreview || `${actorName || 'Alguém'} interagiu contigo.`,
    clipId: extraData?.clipId || null,
    groupId: extraData?.groupId || null,
    storyId: extraData?.storyId || null,
    read: false,
    createdAt: serverTimestamp(),
    createdAtMs: Date.now(),
  };

  try {
    // Grava em `social_notifications` (Cloud Function push trigger) e `notifications` (sino em tempo real)
    await Promise.allSettled([
      addDoc(collection(db, 'social_notifications'), payload),
      addDoc(collection(db, 'notifications'), payload),
    ]);
  } catch (error) {
    console.warn('[Bazar Social] Não foi possível registar notificação:', error);
  }
};