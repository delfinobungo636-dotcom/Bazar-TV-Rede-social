// UserNavbar.tsx — Cabeçalho Limpo Bazar Social com Back Button sincronizado
import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../../modules/auth/auth.hooks';
import { db } from '../../../shared/services/firebase';
import { collection, query, where, onSnapshot } from 'firebase/firestore';
import { Bell, UserPlus, Users, X, Search, Plus, ShieldCheck } from 'lucide-react';
import FriendsPage from '../../pages/ClipsFeed/FriendsPage';
import GroupsPage from '../../pages/GroupePages/GroupsPage';
import SearchPage from '../../pages/ClipsFeed/SearchPage';
import { useAuthContext } from '../../../shared/context/AuthContext';
import BazarSocialLogo from '../../../shared/components/BazarSocialLogo';
import { useModalBackHandler } from '../../../shared/hook/useModalBackHandler';
import { useImmersiveHeader } from '../../../shared/hook/useImmersiveHeader';

const UserNavbar = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuth();
  const { isAdmin } = useAuthContext();

  const [isFriendsOpen, setIsFriendsOpen] = useState(false);
  const [isGroupsOpen, setIsGroupsOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [unreadCount, setUnreadCount] = useState(0);

  const isProfilePage = location.pathname.includes('/profile');
  const { isVisible: isHeaderVisible, bindHover } = useImmersiveHeader({
    hideDelayMs: 2000,
    locked: isFriendsOpen || isGroupsOpen || isSearchOpen,
  });

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => setToastMsg(null), 2800);
  }, []);

  // Sincronização do botão Recuar do telemóvel/browser para fechar cada modal no lugar exato
  useModalBackHandler(isFriendsOpen, () => setIsFriendsOpen(false), 'nav-friends');
  useModalBackHandler(isGroupsOpen, () => setIsGroupsOpen(false), 'nav-groups');
  useModalBackHandler(isSearchOpen, () => setIsSearchOpen(false), 'nav-search');

  useEffect(() => {
    if (!user || !isProfilePage) return;

    const q = query(
      collection(db, 'notifications'),
      where('recipientId', '==', user.uid),
      where('read', '==', false)
    );

    const unsubscribe = onSnapshot(
      q,
      (snap) => {
        setUnreadCount(snap.docs.length);
      },
      (err) => {
        if (err.code !== 'permission-denied') {
          console.warn('Erro ao ouvir notificações:', err.message);
        }
      }
    );

    return () => unsubscribe();
  }, [user, isProfilePage]);

  const navThemeClass = 'bg-gradient-to-b from-black/80 via-black/35 to-transparent text-white';

  return (
    <>
      <nav
        {...bindHover}
        aria-hidden={!isHeaderVisible}
        className={`fixed top-0 left-0 w-full z-[100] px-4 md:px-10 pb-3 flex items-center justify-between ${navThemeClass} transition-all duration-500 ease-out will-change-transform ${
          isHeaderVisible
            ? 'opacity-100 translate-y-0 pointer-events-none'
            : 'opacity-0 -translate-y-full pointer-events-none'
        }`}
        style={{ paddingTop: 'calc(0.65rem + env(safe-area-inset-top, 0px))' }}
      >
        <button
          type="button"
          tabIndex={isHeaderVisible ? 0 : -1}
          className={`cursor-pointer select-none drop-shadow-md flex items-center active:scale-95 transition-transform ${
            isHeaderVisible ? 'pointer-events-auto' : 'pointer-events-none'
          }`}
          onClick={() => navigate('/clips')}
          aria-label="Bazar Social — Início"
        >
          <BazarSocialLogo variant="dark" size="sm" />
        </button>

        <div
          className={`flex items-center gap-1.5 md:gap-3 ${
            isHeaderVisible ? 'pointer-events-auto' : 'pointer-events-none'
          }`}
        >
          {isAdmin && (
            <button
              type="button"
              onClick={() => navigate('/admin/dashboard')}
              className="min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center text-white/90 hover:text-red-400 drop-shadow-md transition-transform active:scale-95"
              title="Bazar Social Admin"
              aria-label="Abrir Painel Admin"
            >
              <ShieldCheck size={20} />
            </button>
          )}

          {isProfilePage ? (
            <button
              type="button"
              onClick={() => navigate('/notifications')}
              className="relative min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center transition-transform active:scale-95 text-white hover:text-red-500 drop-shadow-md"
              title="Notificações"
              aria-label="Notificações"
            >
              <Bell size={20} />
              {unreadCount > 0 && (
                <span className="absolute top-1.5 right-1.5 min-w-[16px] h-4 px-1 bg-red-600 text-white text-[9px] font-black rounded-full flex items-center justify-center tabular-nums">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={() => setIsGroupsOpen(true)}
                className="min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center text-white hover:text-red-500 drop-shadow-md relative active:scale-95 transition-transform"
                title="Grupos e Comunidades"
                aria-label="Grupos e Comunidades"
              >
                <Users size={20} />
                <Plus size={10} className="absolute bottom-2 right-2 bg-red-600 text-white rounded-full p-[1px] font-bold" />
              </button>

              <button
                type="button"
                onClick={() => setIsFriendsOpen(true)}
                className="min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center text-white hover:text-red-500 drop-shadow-md active:scale-95 transition-transform"
                title="Amigos e Pedidos"
                aria-label="Amigos e Pedidos"
              >
                <UserPlus size={20} />
              </button>

              <button
                type="button"
                onClick={() => setIsSearchOpen(true)}
                className="min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center text-white hover:text-red-500 drop-shadow-md active:scale-95 transition-transform"
                title="Pesquisar"
                aria-label="Pesquisar"
              >
                <Search size={20} />
              </button>
            </>
          )}
        </div>
      </nav>

      <FriendsPage
        isOpen={isFriendsOpen}
        onClose={() => setIsFriendsOpen(false)}
        onShowToast={showToast}
      />

      <GroupsPage
        isOpen={isGroupsOpen}
        onClose={() => setIsGroupsOpen(false)}
        onShowToast={showToast}
      />

      {isSearchOpen && (
        <div
          className="fixed inset-0 z-[500] h-[100dvh] bg-black/95 backdrop-blur-md overflow-y-auto"
          style={{ paddingTop: 'env(safe-area-inset-top, 0px)' }}
        >
          <div className="relative min-h-full">
            <button
              type="button"
              onClick={() => setIsSearchOpen(false)}
              className="fixed right-4 z-[510] min-w-[44px] min-h-[44px] rounded-full bg-red-600 text-white shadow-lg flex items-center justify-center active:scale-95"
              style={{ top: 'calc(0.9rem + env(safe-area-inset-top, 0px))' }}
              aria-label="Fechar pesquisa"
            >
              <X size={20} />
            </button>
            <SearchPage />
          </div>
        </div>
      )}

      {toastMsg && (
        <div
          className="fixed bottom-24 left-1/2 -translate-x-1/2 z-[950] px-5 py-3 rounded-full bg-zinc-950 text-white text-xs font-bold shadow-2xl border border-white/10 max-w-[90vw] truncate"
          role="status"
        >
          {toastMsg}
        </div>
      )}
    </>
  );
};

export default UserNavbar;