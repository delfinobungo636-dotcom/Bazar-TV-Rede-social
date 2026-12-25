import React, { useState, useEffect, useCallback } from 'react';
import { LayoutDashboard, LogIn } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../../modules/auth/auth.hooks';
import PWAInstallButton from '../../../shared/components/PWAInstallButton';
import BazarSocialLogo from '../../../shared/components/BazarSocialLogo';
import { useImmersiveHeader } from '../../../shared/hook/useImmersiveHeader';

// ==========================================
// 1. HOOK AUTOMÁTICO DIA/NOITE
// ==========================================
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

// ==========================================
// 2. NAVBAR PRINCIPAL
// ==========================================
interface NavbarProps {
  onOpenLogin: () => void;
  onOpenPlans: () => void;
  locked?: boolean;
}

const Navbar = ({ onOpenLogin, onOpenPlans, locked = false }: NavbarProps) => {
  const [isScrolled, setIsScrolled] = useState(false);
  const { user } = useAuth();
  const navigate = useNavigate();
  const isDay = useTimeBasedTheme();
  const { isVisible: isHeaderVisible, bindHover } = useImmersiveHeader({
    hideDelayMs: 2000,
    locked,
  });

  const handleScroll = useCallback(() => {
    setIsScrolled(window.scrollY > 10);
  }, []);

  useEffect(() => {
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [handleScroll]);

  // Estilos dinâmicos com base no Scroll e Tema
  const navBackground = isScrolled 
    ? (isDay ? 'bg-white shadow-md border-b border-zinc-200' : 'bg-[#141414] shadow-xl border-b border-white/5') 
    : 'bg-transparent';

  const mutedTextColor = isScrolled && isDay ? 'text-zinc-600 hover:text-red-600' : 'text-white hover:text-red-500';

  return (
    <nav
      {...bindHover}
      aria-hidden={!isHeaderVisible}
      className={`fixed top-0 left-0 w-full z-50 transition-all duration-500 ease-out will-change-transform pointer-events-none ${navBackground} ${
        isHeaderVisible ? 'opacity-100 translate-y-0' : 'opacity-0 -translate-y-full'
      }`}
      style={{ paddingTop: 'env(safe-area-inset-top, 0px)' }}
    >
      <div className="w-full h-16 md:h-20 px-3 md:px-4 flex items-center justify-between max-w-7xl mx-auto">

        {/* LOGO (Esquerda) */}
        <button
          type="button"
          tabIndex={isHeaderVisible ? 0 : -1}
          className={`flex items-center cursor-pointer select-none pl-1 md:pl-2 active:scale-95 transition-transform ${
            isHeaderVisible ? 'pointer-events-auto' : 'pointer-events-none'
          }`}
          onClick={() => navigate('/')}
          aria-label="Bazar Social"
        >
          <BazarSocialLogo variant={isScrolled && isDay ? 'light' : 'dark'} size="md" />
        </button>

        {/* BOTÕES (Direita) */}
        <div
          className={`flex items-center gap-2 md:gap-4 pr-1 md:pr-2 ${
            isHeaderVisible ? 'pointer-events-auto' : 'pointer-events-none'
          }`}
        >

          {/* 1. Seta discreta de download apenas na 1ª visita (quem ainda não baixou a app) */}
          <PWAInstallButton firstVisitOnly={true} />

          {/* 2. Botão de Criar Conta (Corrigido com whitespace-nowrap para não quebrar linha) */}
          <button
            onClick={onOpenPlans}
            className="bg-red-600 hover:bg-red-700 text-white px-3 py-2 md:px-5 md:py-2.5 rounded-full font-bold transition-transform active:scale-95 cursor-pointer shadow-md text-xs md:text-sm whitespace-nowrap"
          >
            Criar Conta Grátis
          </button>

          {/* 3. Botão de Entrar ou Feed */}
          {user ? (
            <button
              onClick={() => navigate('/clips')}
              className={`flex items-center gap-2 border px-3 py-1.5 md:px-4 md:py-2 rounded-full transition-colors cursor-pointer backdrop-blur-md text-xs md:text-sm whitespace-nowrap ${
                isScrolled && isDay 
                  ? 'text-zinc-800 border-zinc-300 hover:bg-zinc-100 bg-white/50' 
                  : 'text-white border-white/20 hover:bg-white/10 bg-black/20'
              }`}
            >
              <LayoutDashboard size={16} />
              <span className="hidden sm:inline">Feed de Cortes</span>
            </button>
          ) : (
            <button
              onClick={onOpenLogin}
              className={`flex items-center gap-1.5 font-bold transition-colors px-2 py-1.5 md:px-3 md:py-2 cursor-pointer bg-black/20 md:bg-transparent rounded-full md:rounded-none backdrop-blur-md text-xs md:text-sm whitespace-nowrap ${mutedTextColor}`}
            >
              <LogIn size={16} />
              <span className="hidden md:inline">Entrar</span>
            </button>
          )}

        </div>
      </div>
    </nav>
  );
};

export default Navbar;