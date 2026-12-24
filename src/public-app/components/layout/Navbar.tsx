import React, { useState, useEffect, useCallback } from 'react';
import { LayoutDashboard, LogIn, Download } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../../modules/auth/auth.hooks';

// ==========================================
// 1. COMPONENTE PWA INLINE (Sem erros de ficheiros em falta!)
// ==========================================
const InstallPWAButton = ({ isScrolled, isDay }: { isScrolled: boolean, isDay: boolean }) => {
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);

  useEffect(() => {
    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };
    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    return () => window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
  }, []);

  const handleInstallClick = async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setDeferredPrompt(null);
    }
  };

  // Se o navegador não suportar instalação ou já estiver instalado, o botão esconde-se
  if (!deferredPrompt) return null;

  const buttonStyle = isScrolled && isDay 
    ? 'text-zinc-800 hover:bg-zinc-100 bg-black/5' 
    : 'text-white hover:bg-white/10 bg-white/10';

  return (
    <button
      onClick={handleInstallClick}
      className={`flex items-center gap-1.5 px-3 py-1.5 md:px-4 md:py-2 rounded-full font-bold transition-all text-[11px] md:text-sm backdrop-blur-md whitespace-nowrap ${buttonStyle}`}
      title="Instalar Bazar TV"
    >
      <Download size={14} />
      <span className="hidden sm:inline">Instalar</span>
    </button>
  );
};

// ==========================================
// 2. HOOK AUTOMÁTICO DIA/NOITE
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
// 3. NAVBAR PRINCIPAL
// ==========================================
interface NavbarProps {
  onOpenLogin: () => void;
  onOpenPlans: () => void;
}

const Navbar = ({ onOpenLogin, onOpenPlans }: NavbarProps) => {
  const [isScrolled, setIsScrolled] = useState(false);
  const { user } = useAuth();
  const navigate = useNavigate();
  const isDay = useTimeBasedTheme();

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

  const textColor = isScrolled && isDay ? 'text-zinc-900' : 'text-white';
  const mutedTextColor = isScrolled && isDay ? 'text-zinc-600 hover:text-red-600' : 'text-white hover:text-red-500';

  return (
    <nav
      className={`fixed top-0 left-0 w-full z-50 transition-all duration-300 pointer-events-none ${navBackground}`}
    >
      <div className="w-full h-16 md:h-20 px-3 md:px-4 flex items-center justify-between max-w-7xl mx-auto">

        {/* LOGO (Esquerda) */}
        <div
          className="flex items-center gap-1 cursor-pointer select-none pointer-events-auto pl-1 md:pl-2"
          onClick={() => navigate('/')}
        >
          <h1 className="text-red-600 text-2xl md:text-3xl font-black tracking-tighter hover:scale-105 transition-transform">
            BAZAR<span className={textColor}>TV</span>
          </h1>
        </div>

        {/* BOTÕES (Direita) */}
        <div className="flex items-center gap-2 md:gap-4 pointer-events-auto pr-1 md:pr-2">

          {/* 1. Botão PWA (Embutido sem erros de importação) */}
          <div className="hidden sm:block">
            <InstallPWAButton isScrolled={isScrolled} isDay={isDay} />
          </div>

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