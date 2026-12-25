// src/shared/context/AuthContext.tsx
import React, { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import { onAuthStateChanged, User, signOut } from 'firebase/auth';
import { doc, onSnapshot, updateDoc, arrayUnion, arrayRemove } from 'firebase/firestore';
import { auth, db } from '../services/firebase';
import { UserData } from '../types';
import { initPushNotifications, removePushToken } from '../../user-app/pages/ClipsFeed/PushNotification';
import { ensureUserProfileDocument } from '../services/userSyncService';

export const ADMIN_FALLBACK_EMAIL = 'geral@bazartv-ao.com';

export interface SystemConfig {
  maintenanceMode: boolean;
  maxVideoQuality: string;
  dataSaverMode: boolean;
  allowVpn: boolean;
  freeTrialDays: number;
  pricing: { mobile: number; standard: number; premium: number; familia: number };
  platformName: string;
}

export interface ActiveSession {
  id: string;
  deviceId?: string;
  ip?: string;
  lastActive?: Date | string | number | null;
}

export type SocialUserData = Omit<UserData, 'active_sessions'> & {
  status?: string;
  role?: string;
  active_sessions?: Array<string | ActiveSession>;
};

interface FirestoreTimestampLike {
  toDate: () => Date;
}

function parseFirestoreDate(value: unknown): Date | null {
  if (!value) return null;
  if (value instanceof Date) return value;
  if (
    typeof value === 'object' &&
    'toDate' in value &&
    typeof (value as FirestoreTimestampLike).toDate === 'function'
  ) {
    return (value as FirestoreTimestampLike).toDate();
  }
  if (typeof value === 'string' || typeof value === 'number') {
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }
  return null;
}

interface AuthContextType {
  user: User | null;
  userData: SocialUserData | null;
  loading: boolean;
  isAdmin: boolean;
  isExpired: boolean;
  sysConfig: SystemConfig | null;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [userData, setUserData] = useState<SocialUserData | null>(null);
  const [loading, setLoading] = useState(true);
  const [isExpired, setIsExpired] = useState(false);
  const [sysConfig, setSysConfig] = useState<SystemConfig | null>(null);

  const logout = async (): Promise<void> => {
    try {
      if (user?.uid) {
        const deviceId = localStorage.getItem('bazar_device_id');
        if (deviceId) {
          const ref = doc(db, 'users', user.uid);
          await updateDoc(ref, { active_sessions: arrayRemove(deviceId) }).catch(() => {});
        }
        await removePushToken(user.uid).catch(() => {});
      }
      await signOut(auth);
    } catch (err: unknown) {
      console.error('Erro no logout:', err);
    }
  };

  useEffect(() => {
    const unsubSettings = onSnapshot(
      doc(db, 'settings', 'platform'),
      (snap) => {
        if (snap.exists()) setSysConfig(snap.data() as SystemConfig);
      },
      (err) => {
        if (err.code !== 'permission-denied') {
          console.warn('Erro ao ouvir configurações da plataforma:', err.message);
        }
      }
    );

    let unsubscribeFirestore: (() => void) | null = null;
    const diagnosedUids = new Set<string>();

    const unsubscribeAuth = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);

      if (unsubscribeFirestore) {
        unsubscribeFirestore();
        unsubscribeFirestore = null;
      }

      if (!firebaseUser) {
        setUserData(null);
        setIsExpired(false);
        setLoading(false);
        return;
      }

      // Inicializa FCM silenciosamente caso o utilizador já tenha concedido permissão de notificações
      void initPushNotifications(firebaseUser.uid, false);

      const ref = doc(db, 'users', firebaseUser.uid);
      unsubscribeFirestore = onSnapshot(
        ref,
        (snap) => {
          // Autodiagnóstico: se o utilizador existe no Auth mas falta o documento no Firestore, cria-o automaticamente
          if (!snap.exists()) {
            if (!diagnosedUids.has(firebaseUser.uid)) {
              diagnosedUids.add(firebaseUser.uid);
              void ensureUserProfileDocument(firebaseUser);
            }
            setLoading(false);
            return;
          }

          const data = snap.data() as SocialUserData;

          // Repara campos essenciais em falta sem sobrescrever dados existentes
          if (
            !diagnosedUids.has(firebaseUser.uid) &&
            (!data.uid || !data.name || !data.email || !data.role || !data.status)
          ) {
            diagnosedUids.add(firebaseUser.uid);
            void ensureUserProfileDocument(firebaseUser);
          }

          const userIsAdmin =
            data.role === 'admin' || firebaseUser.email === ADMIN_FALLBACK_EMAIL;
          let userIsExpired = false;

          if (!userIsAdmin) {
            const endDate = parseFirestoreDate(data.subscriptionEnds);
            if (endDate && new Date() > endDate) {
              userIsExpired = true;
            }
            const normalizedPlan = (data.plan || 'membro').toLowerCase();
            if (
              data.subscriptionStatus &&
              data.subscriptionStatus !== 'active' &&
              normalizedPlan !== 'membro' &&
              normalizedPlan !== 'criador'
            ) {
              userIsExpired = true;
            }
          }

          let deviceId = localStorage.getItem('bazar_device_id');
          if (!deviceId) {
            deviceId = Math.random().toString(36).substring(2, 15);
            localStorage.setItem('bazar_device_id', deviceId);
          }

          const sessions = data.active_sessions || [];
          const hasDevice = sessions.some((s) =>
            typeof s === 'string' ? s === deviceId : s.deviceId === deviceId || s.id === deviceId
          );

          if (!hasDevice && !userIsAdmin) {
            const limits: Record<string, number> = {
              mobile: 1,
              standard: 1,
              premium: 2,
              familia: 4,
              membro: 2,
              criador: 2,
            };
            const planLimit = limits[data.plan?.toLowerCase() || 'membro'] || 2;

            if (sessions.length < planLimit) {
              updateDoc(ref, { active_sessions: arrayUnion(deviceId) }).catch(() => {});
            }
          }

          setIsExpired(userIsExpired);
          setUserData(data);
          setLoading(false);
        },
        (err) => {
          if (err.code !== 'permission-denied') {
            console.warn('Erro ao sincronizar perfil do utilizador:', err.message);
          }
          setLoading(false);
        }
      );
    });

    return () => {
      unsubSettings();
      unsubscribeAuth();
      if (unsubscribeFirestore) unsubscribeFirestore();
    };
  }, []);

  const isAdmin =
    Boolean(user) &&
    (userData?.role === 'admin' || user?.email === ADMIN_FALLBACK_EMAIL);

  return (
    <AuthContext.Provider
      value={{
        user,
        userData,
        loading,
        isAdmin,
        isExpired,
        sysConfig,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export const useAuthContext = (): AuthContextType => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuthContext deve ser utilizado dentro do AuthProvider!');
  return ctx;
};