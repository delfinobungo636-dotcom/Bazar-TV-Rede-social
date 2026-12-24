import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { doc, setDoc, serverTimestamp } from 'firebase/firestore';
import { db, auth } from '../services/firebase';
import { isEdgeCacheEnabled, sendEdgePresence } from '../services/edgeCacheService';

export const usePresenceTracker = () => {
  const location = useLocation();

  useEffect(() => {
    const updatePresence = async () => {
      // Evita heartbeats desnecessários quando a aba está em segundo plano
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
        return;
      }

      const currentUser = auth.currentUser;
      const guestId =
        localStorage.getItem('bazar_guest_id') ||
        `guest_${Math.random().toString(36).substring(2, 9)}`;

      if (!localStorage.getItem('bazar_guest_id')) {
        localStorage.setItem('bazar_guest_id', guestId);
      }

      const sessionId = currentUser ? currentUser.uid : guestId;
      const detectedProvince = localStorage.getItem('bazar_user_province') || 'Luanda';

      // Caminho prioritário: Cloudflare + Upstash Redis (0 escritas no Firestore)
      if (isEdgeCacheEnabled()) {
        const edgeOk = await sendEdgePresence({
          sessionId,
          province: detectedProvince,
        });
        if (edgeOk?.ok) return;
      }

      // Fallback para Firestore apenas quando Edge não está configurado/acessível
      const presenceRef = doc(db, 'active_sessions', sessionId);
      const currentPath = location.pathname || '/';

      try {
        await setDoc(
          presenceRef,
          {
            userId: sessionId,
            title: currentUser
              ? currentUser.displayName || currentUser.email || 'Utilizador Logado'
              : 'Espectador Anónimo',
            resolution: 'Vertical 9:16 (Auto)',
            bandwidthUsage: 0.4,
            deviceType: /Mobi|Android/i.test(navigator.userAgent) ? 'mobile' : 'desktop',
            timestamp: serverTimestamp(),
            province: detectedProvince,
            pathName: currentPath,
            currentRoute: currentPath,
            originApp: 'social',
            updatedAt: Date.now(),
          },
          { merge: true }
        );
      } catch (err: unknown) {
        const code = (err as { code?: string })?.code;
        if (code !== 'permission-denied') {
          console.warn(
            'Atualização de presença indisponível:',
            (err as { message?: string })?.message || err
          );
        }
      }
    };

    void updatePresence();
    const interval = setInterval(updatePresence, 20000); // Heartbeat a cada 20s

    return () => {
      clearInterval(interval);
    };
  }, [location.pathname]);
};