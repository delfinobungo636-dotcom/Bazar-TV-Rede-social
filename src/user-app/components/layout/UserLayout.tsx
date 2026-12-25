import React from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import Navbar from './UserNavbar';
import { BottomNavBar } from './BottomNavBar'; // O teu novo componente global

export default function UserLayout() {
  const location = useLocation();

  // Esconder a barra inferior em rotas de sistema (ex: admin)
  const hideBottomNav = location.pathname.startsWith('/admin');
  const isFullBleedRoute =
    location.pathname === '/' ||
    location.pathname === '/clips' ||
    location.pathname.startsWith('/profile');

  return (
    <div className="min-h-[100dvh] bg-[#141414] text-white font-sans selection:bg-red-600 selection:text-white overflow-x-clip">
      
      {/* 1. Navbar Superior Imersiva (some após 2s para ecrã cheio até ao topo) */}
      <Navbar />

      {/* 2. Conteúdo Principal Full-Screen Edge-to-Edge */}
      <main
        className={`relative min-h-[100dvh] transition-all duration-300 ${
          isFullBleedRoute ? 'pt-0 pb-0' : 'pt-16 pb-24'
        }`}
      >
        <Outlet />
      </main>

      {/* 3. Barra Flutuante Inferior (Casa, Publicar [+], Perfil) */}
      {!hideBottomNav && <BottomNavBar />}
      
    </div>
  );
}