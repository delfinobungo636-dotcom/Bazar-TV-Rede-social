import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { doc, setDoc, deleteDoc, serverTimestamp } from 'firebase/firestore';
import { db, auth } from '../services/firebase';
export const usePresenceTracker = () => {
  const location = useLocation();

  useEffect(() => {
    let presenceRef: any = null;

    const updatePresence = async () => {
      const currentUser = auth.currentUser;
      const guestId = localStorage.getItem('bazar_guest_id') || `guest_${Math.random().toString(36).substring(2, 9)}`;
      
      if (!localStorage.getItem('bazar_guest_id')) {
        localStorage.setItem('bazar_guest_id', guestId);
      }

      const sessionId = currentUser ? currentUser.uid : guestId;
      presenceRef = doc(db, 'social_active_sessions', sessionId);

      const currentPath = location.pathname || '/';

      try {
        await setDoc(presenceRef, {
          userId: sessionId,
          title: currentUser ? (currentUser.displayName || currentUser.email || 'Utilizador Logado') : 'Espectador Anónimo',
          resolution: 'Vertical 9:16 (Auto)',
          bandwidthUsage: 0.4,
          deviceType: /Mobi|Android/i.test(navigator.userAgent) ? 'mobile' : 'desktop',
          timestamp: serverTimestamp(),
          province: 'Cabinda / Luanda',
          pathName: currentPath,
          currentRoute: currentPath,
          updatedAt: Date.now()
        }, { merge: true });
      } catch (err) {
        console.error('Erro na atualização de presença:', err);
      }
    };

    void updatePresence();
    const interval = setInterval(updatePresence, 20000); // Heartbeat a cada 20s

    return () => {
      clearInterval(interval);
    };
  }, [location.pathname]);
};