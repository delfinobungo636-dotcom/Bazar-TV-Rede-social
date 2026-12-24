import React from 'react';
import { useLocation } from 'react-router-dom';
import { useAuthContext } from './shared/context/AuthContext';
import { AlertTriangle } from 'lucide-react';
import PublicRoutes from './public-app/PublicRoutes';
import UserRoutes from './user-app/UserRoutes';
import './styles/index.css';
import ChatBotBazar from './shared/components/ChatBotBazar';
import OfflineIndicator from './shared/components/OfflineIndicator';
import BazarSocialLogo from './shared/components/BazarSocialLogo';

export default function App() {
  const { user, loading, sysConfig, isAdmin } = useAuthContext();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-[100dvh] bg-[#050505] flex flex-col items-center justify-center gap-5">
        <BazarSocialLogo variant="dark" size="lg" />
        <div className="animate-spin rounded-full h-7 w-7 border-t-2 border-b-2 border-red-600" />
      </div>
    );
  }

  // MODO DE MANUTENÇÃO DA PLATAFORMA
  if (sysConfig?.maintenanceMode === true && !isAdmin) {
    return (
      <div className="fixed inset-0 min-h-[100dvh] bg-[#050505] flex flex-col items-center justify-center text-white p-6 text-center z-[9999]">
        <BazarSocialLogo variant="dark" size="md" className="mb-8" />
        <AlertTriangle size={64} className="text-red-500 mb-5" />
        <h1 className="text-3xl font-black mb-3 tracking-tight">Sistema em Atualização</h1>
        <p className="text-zinc-400 max-w-md text-sm">
          A rede Bazar Social volta online em breve com melhorias de desempenho.
        </p>
      </div>
    );
  }

  const isAdminRoute = location.pathname.startsWith('/admin');

  return (
    <>
      <OfflineIndicator />
      {user ? <UserRoutes /> : <PublicRoutes />}

      {!isAdminRoute && (
        <ChatBotBazar provider="gemini" side="right" botName="Bazar AI" />
      )}
    </>
  );
}