// src/modules/auth/auth.hooks.ts
import {
  useAuthContext,
  SocialUserData,
  ActiveSession,
} from '../../shared/context/AuthContext';

export type { ActiveSession };

export const useAuth = () => {
  const auth = useAuthContext();

  const userData: Partial<SocialUserData> = auth.userData ?? {};
  const user = auth.user ?? null;

  const normalizedSessions: ActiveSession[] = (userData.active_sessions || []).map((session) =>
    typeof session === 'string' ? { id: session, deviceId: session } : session
  );

  return {
    ...auth,
    user,
    userData: {
      ...userData,
      status: userData.status || 'active',
      role: userData.role || 'user',
      sessions: normalizedSessions,
    },
  };
};

export default useAuth;