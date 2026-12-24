// usePageTelemetry.ts
import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { db, auth } from '../../shared/services/firebase';
import { doc, setDoc, serverTimestamp } from 'firebase/firestore';

export const usePageTelemetry = () => {
  const location = useLocation();

  useEffect(() => {
    const updateRoutePresence = async () => {
      const currentUser = auth.currentUser;
      let guestId = localStorage.getItem('bazar_guest_id');
      if (!guestId) {
        guestId = `guest_${Math.random().toString(36).substring(2, 9)}_${Date.now()}`;
        localStorage.setItem('bazar_guest_id', guestId);
      }
      const sessionId = currentUser ? currentUser.uid : guestId;
      
      // Normalizar o nome da página/rota atual
      const path = location.pathname;
      let routeLabel = 'Outros';
      if (path === '/' || path.includes('/clips')) routeLabel = 'Clip Feed (/clips)';
      else if (path.includes('/profile')) routeLabel = 'Perfil (/profile)';
      else if (path.includes('/friends') && path.includes('add')) routeLabel = 'Adicionar Amigos';
      else if (path.includes('/friends')) routeLabel = 'Amigos (/friends)';
      else if (path.includes('/groups') || path.includes('create-group')) routeLabel = 'Grupo de Amigos (/groups)';
      else if (path.includes('/insights')) routeLabel = 'Insights (/insights)';
      else if (path.includes('/messages') || path.includes('/chat')) routeLabel = 'Mensagens (/messages)';

      try {
        const sessionRef = doc(db, 'social_active_sessions', sessionId);
        await setDoc(sessionRef, {
          userId: sessionId,
          title: currentUser ? `User: ${currentUser.displayName || currentUser.email}` : 'Espectador Anónimo',
          currentRoute: routeLabel,
          pathName: path,
          resolution: 'Vertical/Web',
          deviceType: /Mobi|Android/i.test(navigator.userAgent) ? 'mobile' : 'desktop',
          provincia: 'Cabinda / Luanda',
          timestamp: serverTimestamp(),
          originApp: 'social'
        }, { merge: true });
      } catch (e) {
        // Silenciar erro de rede/offline
      }
    };

    updateRoutePresence();
  }, [location.pathname]);
};