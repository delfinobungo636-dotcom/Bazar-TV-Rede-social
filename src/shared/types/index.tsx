// 1. O USUÁRIO (Robusto e Tipado)
export interface UserData {
  uid: string;
  email: string | null;
  name: string;
  username?: string;
  displayName?: string;
  photoURL?: string;
  profileImage?: string;
  role: 'admin' | 'user';
  status: 'active' | 'waiting_payment' | 'blocked' | 'expired';
  plan?: 'mobile' | 'standard' | 'premium' | 'membro' | string;
  phone?: string;
  bio?: string;
  followersCount: number;
  followingCount: number;
  bazarCardId?: string;
  bazarCardBalance?: number;
  savedClips: string[];
  active_sessions: string[];
  subscriptionStatus?: string;
  subscriptionEnds?: Date | null;
  createdAt: string | Date;
}