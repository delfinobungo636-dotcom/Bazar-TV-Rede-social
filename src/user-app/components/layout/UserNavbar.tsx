// UserNavbar.tsx — Versão Limpa e Integrada com Navegação Real de Notificações
import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../../modules/auth/auth.hooks';
import { db } from '../../../shared/services/firebase';
import { collection, query, where, onSnapshot } from 'firebase/firestore';
import { Bell, UserPlus, Users, X, Search, Plus } from 'lucide-react';
import FriendsPage from '../../pages/ClipsFeed/FriendsPage';
import GroupsPage from '../../pages/GroupePages/GroupsPage';
import SearchPage from '../../pages/ClipsFeed/SearchPage';

const useTimeBasedTheme = (): boolean => {
  const [isDayTime, setIsDayTime] = useState<boolean>(true);
  useEffect(() => {
    const checkTime = () => {
      const hour = new Date().getHours();
      setIsDayTime(hour >= 6 && hour < 19);
    };
    checkTime();
    const interval = setInterval(checkTime, 60000);
    return () => clearInterval(interval);
  }, []);
  return isDayTime;
};

const UserNavbar = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuth();
  const isDay = useTimeBasedTheme();

  // Estados dos Modais do Feed
  const [isFriendsOpen, setIsFriendsOpen] = useState(false);
  const [isGroupsOpen, setIsGroupsOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);

  // Estado em Tempo Real para a Contagem do Sino
  const [unreadCount, setUnreadCount] = useState(0);

  const isProfilePage = location.pathname.includes('/profile');

  // Lógica inteligente para ouvir APENAS a contagem de notificações não lidas
  useEffect(() => {
    if (!user || !isProfilePage) return; // Só carrega se estivermos no perfil (onde o sino existe)

    const q = query(
      collection(db, 'notifications'),
      where('recipientId', '==', user.uid),
      where('read', '==', false)
    );

    const unsubscribe = onSnapshot(q, (snap) => {
      setUnreadCount(snap.docs.length);
    });

    return () => unsubscribe();
  }, [user, isProfilePage]);

  const navThemeClass = isDay ? 'bg-gradient-to-b from-white/90 to-transparent text-black' : 'bg-gradient-to-b from-black/90 to-transparent text-white';

  return (
    <>
      {/* NAVBAR SUPERIOR */}
      <nav className={`fixed top-0 w-full z-[100] px-4 md:px-12 py-3 flex items-center justify-between ${navThemeClass} pointer-events-none`}>
        <div className="text-xl md:text-2xl font-black text-red-600 tracking-tighter cursor-pointer select-none drop-shadow-md pointer-events-auto" onClick={() => navigate('/clips')}>
          BAZAR <span className={isDay ? 'text-black' : 'text-white'}>TV</span>
        </div>

        {/* Lado Direito do Topo */}
        <div className="flex items-center gap-3 md:gap-6 pointer-events-auto">
          {isProfilePage ? (
            // EXCLUSIVO NO PERFIL: Sino de notificações que atira para a página completa
            <button
              onClick={() => navigate('/notifications')}
              className={`relative p-2 transition-transform active:scale-95 ${isDay ? 'text-zinc-700 hover:text-red-600' : 'text-gray-200 hover:text-red-500'}`}
              title="Notificações"
            >
              <Bell size={20} />
              {unreadCount > 0 && (
                <span className="absolute top-1 right-1 w-2.5 h-2.5 bg-red-600 border-2 border-transparent rounded-full animate-pulse" />
              )}
            </button>
          ) : (
            // NO CLIP FEED E OUTROS ECRÃS: Modais Superiores
            <>
              {/* 1. Grupos */}
              <button type="button" onClick={() => setIsGroupsOpen(true)} className={`p-2 ${isDay ? 'text-zinc-600 hover:text-red-600' : 'text-gray-200 hover:text-red-500'} relative`} title="Grupos e Mensagens">
                <Users size={20} />
                <Plus size={10} className="absolute bottom-1 right-1 bg-red-600 text-white rounded-full p-[1px] font-bold" />
              </button>

              {/* 2. Amigos */}
              <button type="button" onClick={() => setIsFriendsOpen(true)} className={`p-2 ${isDay ? 'text-zinc-600 hover:text-red-600' : 'text-gray-200 hover:text-red-500'}`} title="Adicionar Amigo">
                <UserPlus size={20} />
              </button>

              {/* 3. Pesquisa */}
              <button
                type="button"
                onClick={() => setIsSearchOpen(true)}
                className={`p-2 ${isDay ? 'text-zinc-600 hover:text-red-600' : 'text-gray-200 hover:text-red-500'}`}
                title="Pesquisar"
              >
                <Search size={20} />
              </button>
            </>
          )}
        </div>
      </nav>

      {/* COMPONENTES MODAIS SUPERIORES */}
      <FriendsPage
        isOpen={isFriendsOpen}
        onClose={() => setIsFriendsOpen(false)}
        onShowToast={(msg) => alert(msg)}
      />

      <GroupsPage
        isOpen={isGroupsOpen}
        onClose={() => setIsGroupsOpen(false)}
      />

      {isSearchOpen && (
        <div className="fixed inset-0 z-[500] bg-black/80 backdrop-blur-md overflow-y-auto">
          <div className="relative min-h-screen">
            <button
              onClick={() => setIsSearchOpen(false)}
              className="fixed top-4 right-4 z-[510] p-2.5 rounded-full bg-red-600 text-white shadow-lg active:scale-95"
            >
              <X size={20} />
            </button>
            <SearchPage />
          </div>
        </div>
      )}
    </>
  );
};

export default UserNavbar;