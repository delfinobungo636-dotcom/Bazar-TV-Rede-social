import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Home, Plus, User } from 'lucide-react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../../modules/auth/auth.hooks';
import { ImmersivePublishModal } from '../../pages/Profile/ImmersivePublishModal';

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

export const BottomNavBar: React.FC = React.memo(() => {
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuth();
  const isDay = useTimeBasedTheme();

  const [isPublishOpen, setIsPublishOpen] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // --- ARRASTE DA BARRA DOCK ---
  const [navOffset, setNavOffset] = useState({ x: 0, y: 0 });
  const [isNavDragging, setIsNavDragging] = useState(false);
  const navDragRef = useRef<{ dragging: boolean; startX: number; startY: number; originX: number; originY: number } | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3000);
  }, []);

  // REGRA DE OCULTAÇÃO EXCLUSIVA: Apenas Feed (/ e /clips) e Perfil (/profile)
  const currentPath = location.pathname;
  const isFeedPage = currentPath === '/' || currentPath === '/clips';
  const isProfilePage = currentPath.startsWith('/profile');
  const shouldRender = isFeedPage || isProfilePage;

  if (!shouldRender) return null;

  // HANDLERS DO DOCK
  const handleNavPointerDown = (e: React.PointerEvent) => {
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    setIsNavDragging(true);
    navDragRef.current = { dragging: true, startX: e.clientX, startY: e.clientY, originX: navOffset.x, originY: navOffset.y };
  };

  const handleNavPointerMove = (e: React.PointerEvent) => {
    const state = navDragRef.current;
    if (!state?.dragging) return;
    const DAMPING = 0.65;
    setNavOffset({
      x: state.originX + (e.clientX - state.startX) * DAMPING,
      y: Math.min(0, state.originY + (e.clientY - state.startY) * DAMPING)
    });
  };

  const handleNavPointerUp = () => {
    if (navDragRef.current) navDragRef.current.dragging = false;
    setIsNavDragging(false);
    if (Math.abs(navOffset.x) > 130 || Math.abs(navOffset.y) > 90) setNavOffset({ x: 0, y: 0 });
  };

  const glassStyle = isDay
    ? 'bg-white/50 backdrop-blur-3xl border border-white/80 text-zinc-900 shadow-[0_12px_40px_rgba(0,0,0,0.1),inset_0_1px_1px_rgba(255,255,255,0.9)]'
    : 'bg-zinc-950/50 backdrop-blur-3xl border border-white/15 text-white shadow-[0_16px_45px_rgba(0,0,0,0.7),inset_0_1px_1px_rgba(255,255,255,0.25)]';

  return (
    <>
      {toastMsg && (
        <div className="fixed top-12 left-1/2 -translate-x-1/2 z-[1000] bg-white/95 backdrop-blur-md text-black px-5 py-2.5 rounded-full shadow-2xl font-bold text-xs animate-fade-in pointer-events-none border border-black/10">
          {toastMsg}
        </div>
      )}

      {/* DOCK FLUTUANTE DE NAVEGAÇÃO LIMPO */}
      <div
        onPointerDown={handleNavPointerDown}
        onPointerMove={handleNavPointerMove}
        onPointerUp={handleNavPointerUp}
        onPointerCancel={handleNavPointerUp}
        style={{
          transform: `translate(calc(-50% + ${navOffset.x}px), ${navOffset.y}px)`,
          touchAction: 'none',
          transition: isNavDragging ? 'none' : 'transform 0.45s cubic-bezier(0.34, 1.56, 0.64, 1)'
        }}
        className={`fixed bottom-[calc(env(safe-area-inset-bottom)+1rem)] left-1/2 w-max rounded-full z-40 flex items-center justify-between gap-5 sm:gap-7 px-6 py-2 cursor-grab active:cursor-grabbing select-none ${glassStyle}`}
      >
        <button
          onClick={() => navigate('/clips')}
          className={`relative flex items-center justify-center p-2.5 rounded-full transition-all duration-300 active:scale-90 ${
            isFeedPage
              ? isDay
                ? 'bg-red-600/15 border border-red-500/30 text-red-600 shadow-[0_0_15px_rgba(220,38,38,0.2)]'
                : 'bg-red-500/20 border border-red-500/40 text-red-500 shadow-[0_0_20px_rgba(239,68,68,0.35)]'
              : 'opacity-70 hover:opacity-100 text-current'
          }`}
        >
          <Home size={22} strokeWidth={isFeedPage ? 2.5 : 2} />
        </button>

        <button
          onClick={() => {
            if (!user) { showToast("Inicia sessão para publicar."); return; }
            setIsPublishOpen(true);
          }}
          className="relative group w-11 h-11 bg-gradient-to-tr from-red-600 via-red-500 to-red-600 rounded-full flex items-center justify-center text-white shadow-[0_6px_22px_rgba(220,38,38,0.5)] hover:scale-110 active:scale-90 transition-all duration-300 border-2 border-white/20 shrink-0 my-0.5 cursor-pointer"
        >
          <Plus size={24} strokeWidth={3} className="group-hover:rotate-90 transition-transform duration-300" />
          <div className="absolute inset-0 rounded-full bg-red-500/30 blur-md -z-10 group-hover:scale-125 transition-transform" />
        </button>

        <button
          onClick={() => navigate(`/profile/${user?.uid || 'me'}`)}
          className={`relative flex items-center justify-center p-2.5 rounded-full transition-all duration-300 active:scale-90 ${
            isProfilePage
              ? isDay
                ? 'bg-red-600/15 border border-red-500/30 text-red-600 shadow-[0_0_15px_rgba(220,38,38,0.2)]'
                : 'bg-red-500/20 border border-red-500/40 text-red-500 shadow-[0_0_20px_rgba(239,68,68,0.35)]'
              : 'opacity-70 hover:opacity-100 text-current'
          }`}
        >
          <User size={22} strokeWidth={isProfilePage ? 2.5 : 2} />
        </button>
      </div>

      {isPublishOpen && (
        <ImmersivePublishModal
          isOpen={isPublishOpen}
          onClose={() => setIsPublishOpen(false)}
          currentUser={user}
          onShowToast={showToast}
        />
      )}
    </>
  );
});