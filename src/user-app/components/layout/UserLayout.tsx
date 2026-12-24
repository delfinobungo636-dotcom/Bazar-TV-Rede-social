import React from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import Navbar from './UserNavbar';
import { BottomNavBar } from './BottomNavBar'; // O teu novo componente global

export default function UserLayout() {
  const location = useLocation();

  // Esconder a barra inferior em rotas de sistema (ex: admin), se necessário
  const hideBottomNav = location.pathname.startsWith('/admin');

  return (
    <div className="min-h-screen bg-[#141414] text-white font-sans selection:bg-red-600 selection:text-white overflow-x-hidden">
      
      {/* 1. Navbar Superior (Pesquisa, Amigos, Grupos, Notificações) */}
      <Navbar />

      {/* 2. Conteúdo Principal (ClipFeed, Profile, etc.) */}
      {/* pt-16 dá espaço para o Topo | pb-24 dá espaço para a Barra Inferior não tapar o conteúdo */}
      <main className="relative min-h-screen pt-16 pb-24 transition-all duration-300">
        <Outlet />
      </main>

      {/* 3. Barra Flutuante Inferior (Casa, Publicar [+], Perfil) */}
      {!hideBottomNav && <BottomNavBar />}
      
    </div>
  );
}