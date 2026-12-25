// usePageTelemetry.ts — Telemetria limpa de rotas para User App, Public Landing & Admin
import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { db, auth } from '../../shared/services/firebase';
import { doc, setDoc, serverTimestamp } from 'firebase/firestore';
import { isEdgeCacheEnabled, sendEdgePresence } from '../../shared/services/edgeCacheService';

function resolveRouteLabel(path: string, isAuthenticated: boolean): string {
  if (path === '/' && !isAuthenticated) return 'Landing Page (/)';
  if (path === '/' || path.startsWith('/clips')) return 'Feed de Cortes (/clips)';
  if (path.startsWith('/profile')) return 'Perfil (/profile)';
  if (path.startsWith('/friends')) return 'Amigos (/friends)';
  if (path.startsWith('/groups') || path.startsWith('/grupos')) return 'Comunidades (/groups)';
  if (path.startsWith('/notifications')) return 'Notificações (/notifications)';
  if (path.startsWith('/search')) return 'Pesquisa (/search)';
  if (path.startsWith('/lives')) return 'Lives (/lives)';
  if (path.startsWith('/criadores')) return 'Criadores (/criadores)';
  if (path.startsWith('/admin')) return 'Admin Studio (/admin)';
  return `Página (${path})`;
}

export const usePageTelemetry = () => {
  const location = useLocation();

  useEffect(() => {
    const updateRoutePresence = async () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
        return;
      }

      const currentUser = auth.currentUser;
      let guestId = localStorage.getItem('bazar_guest_id');
      if (!guestId) {
        guestId = `guest_${Math.random().toString(36).substring(2, 9)}_${Date.now()}`;
        localStorage.setItem('bazar_guest_id', guestId);
      }

      const sessionId = currentUser ? currentUser.uid : guestId;
      const path = location.pathname || '/';
      const province = localStorage.getItem('bazar_user_province') || 'Luanda';
      const routeLabel = resolveRouteLabel(path, Boolean(currentUser));

      // Se Cloudflare + Upstash Redis estiver ativo, envia presença efémera primeiro
      if (isEdgeCacheEnabled()) {
        void sendEdgePresence({ sessionId, province });
      }

      // Atualiza sessão ativa para o painel de Telemetria Admin (nunca bloqueia a navegação)
      try {
        const sessionRef = doc(db, 'active_sessions', sessionId);
        await setDoc(
          sessionRef,
          {
            userId: sessionId,
            isAuthenticated: Boolean(currentUser),
            title: currentUser
              ? currentUser.displayName || currentUser.email || 'Membro Bazar'
              : 'Visitante',
            currentRoute: routeLabel,
            pathName: path,
            resolution: `${window.innerWidth}x${window.innerHeight}`,
            deviceType: /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent)
              ? 'mobile'
              : 'desktop',
            province,
            provincia: province,
            timestamp: serverTimestamp(),
            updatedAt: Date.now(),
            originApp: path.startsWith('/admin') ? 'admin' : 'social',
          },
          { merge: true }
        );
      } catch {
        // Silencia erro de rede/offline ou permissão
      }
    };

    void updateRoutePresence();
  }, [location.pathname]);
};