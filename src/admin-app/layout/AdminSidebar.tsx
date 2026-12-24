import React, { useState } from 'react';
import { LayoutDashboard, Users, Settings, LogOut, Activity, DollarSign, Bot, Film, ShieldCheck, Tv, Sun, Moon, Loader2 } from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { auth } from '../../shared/services/firebase';
import { useAuthContext } from '../../shared/context/AuthContext';
import BazarSocialLogo from '../../shared/components/BazarSocialLogo';

interface AdminSidebarProps {
  isOpen: boolean;
  setIsOpen: (val: boolean) => void;
}

const AdminSidebar = ({ isOpen, setIsOpen }: AdminSidebarProps) => {
  const location = useLocation();
  const navigate = useNavigate();
  const { logout } = useAuthContext();

  // Hook nativo para gerir Dia/Noite diretamente na Sidebar
  const [localLight, setLocalLight] = useState<boolean>(() => {
    const h = new Date().getHours();
    return h >= 6 && h < 18;
  });
  const [confirmingLogout, setConfirmingLogout] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const l = localLight;

  const handleConfirmLogout = async () => {
    if (isLoggingOut) return;
    setIsLoggingOut(true);
    try {
      await logout();
    } catch {
      await auth.signOut().catch(() => {});
    } finally {
      setIsOpen(false);
      setConfirmingLogout(false);
      setIsLoggingOut(false);
      navigate('/', { replace: true });
    }
  };

  const getLinkClass = (path: string) => {
    const isActive = location.pathname.includes(path);
    return `flex items-center gap-4 px-4 py-3.5 rounded-2xl transition-all duration-300 font-bold text-xs uppercase tracking-widest ${
      isActive 
        ? 'bg-blue-600 text-white shadow-[0_0_15px_rgba(37,99,235,0.35)] scale-[1.02] border border-blue-500/50' 
        : l 
          ? 'text-stone-600 hover:bg-stone-200 hover:text-stone-900 border border-transparent' 
          : 'text-zinc-500 hover:bg-zinc-900 hover:text-zinc-200 border border-transparent'
    }`;
  };

  return (
    <aside className={`
      fixed top-0 left-0 h-full w-72 flex flex-col transition-all duration-500 z-40 shadow-2xl border-r
      ${isOpen ? 'translate-x-0' : '-translate-x-full'} md:translate-x-0
      ${l ? 'bg-[#f4f1ea] border-stone-300' : 'bg-[#050505] border-zinc-900'}
    `}>
      
      <div className="p-7 pb-4 flex-shrink-0">
        <BazarSocialLogo variant={l ? 'light' : 'dark'} size="sm" />
        <p className={`text-[11px] font-medium tracking-wide mt-2 ${l ? 'text-stone-500' : 'text-zinc-500'}`}>
          Administração · Bazar Social
        </p>
      </div>

      {/* Navegação Principal unificada com os controlos de sistema */}
      <nav className="flex-1 flex flex-col px-4 py-2 overflow-y-auto custom-scrollbar">
        
        {/* Bloco de Links de Navegação */}
        <div>
          <p className={`text-[10px] font-black uppercase tracking-widest mt-2 mb-3 px-4 ${l ? 'text-stone-400' : 'text-zinc-700'}`}>Radar & Métricas</p>
          <Link to="/admin/dashboard" onClick={() => setIsOpen(false)} className={getLinkClass('/admin/dashboard')}>
            <LayoutDashboard size={18} /> <span>Painel Central</span>
          </Link>
          <Link to="/admin/telemetry" onClick={() => setIsOpen(false)} className={getLinkClass('/admin/telemetry')}>
            <Activity size={18} /> <span>Telemetria</span>
          </Link>

          <p className={`text-[10px] font-black uppercase tracking-widest mt-8 mb-3 px-4 ${l ? 'text-stone-400' : 'text-zinc-700'}`}>Moderação Social</p>
          <Link to="/admin/content" onClick={() => setIsOpen(false)} className={getLinkClass('/admin/content')}>
            <Film size={18} /> <span>Feed & Cortes</span>
          </Link>
          <Link to="/admin/channels" onClick={() => setIsOpen(false)} className={getLinkClass('/admin/channels')}>
            <Tv size={18} /> <span>Transmissões (Lives)</span>
          </Link>
          <Link to="/admin/studio-ai" onClick={() => setIsOpen(false)} className={getLinkClass('/admin/studio-ai')}>
            <Bot size={18} /> <span>Bazar AI Studio</span>
          </Link>

          <p className={`text-[10px] font-black uppercase tracking-widest mt-8 mb-3 px-4 ${l ? 'text-stone-400' : 'text-zinc-700'}`}>Ecossistema</p>
          <Link to="/admin/users" onClick={() => setIsOpen(false)} className={getLinkClass('/admin/users')}>
            <Users size={18} /> <span>Comunidade</span>
          </Link>
          <Link to="/admin/subscriptions" onClick={() => setIsOpen(false)} className={getLinkClass('/admin/subscriptions')}>
             <ShieldCheck size={18} /> <span>Assinaturas</span>
          </Link>
          <Link to="/admin/payments" onClick={() => setIsOpen(false)} className={getLinkClass('/admin/payments')}>
            <DollarSign size={18} /> <span>Financeiro</span>
          </Link>
          <Link to="/admin/settings" onClick={() => setIsOpen(false)} className={getLinkClass('/admin/settings')}>
            <Settings size={18} /> <span>Definições</span>
          </Link>
        </div>

        {/* Bloco do Sistema */}
        <div className="mt-auto pt-8 pb-6">
          <div className={`h-px w-full mb-5 ${l ? 'bg-stone-300' : 'bg-zinc-900'}`} />

          <Link
            to="/clips"
            onClick={() => setIsOpen(false)}
            className={`w-full flex items-center gap-4 px-4 py-3.5 mb-1 rounded-2xl transition-all duration-300 font-bold text-xs uppercase tracking-widest border ${
              l
                ? 'text-stone-800 bg-stone-200/70 border-stone-300 hover:bg-stone-200'
                : 'text-white bg-white/5 border-white/10 hover:bg-white/10'
            }`}
          >
            <Film size={18} className="text-red-500" />
            <span>Abrir Feed Social</span>
          </Link>
          
          <button
            type="button"
            onClick={() => setLocalLight(!l)}
            className={`w-full flex items-center gap-4 px-4 py-3.5 rounded-2xl transition-all duration-300 font-bold text-xs uppercase tracking-widest border border-transparent cursor-pointer active:scale-[0.98] ${
              l ? 'text-stone-600 hover:bg-stone-200 hover:text-stone-900' : 'text-zinc-500 hover:bg-zinc-900 hover:text-zinc-200'
            }`}
          >
            {l ? <Sun size={18} className="text-amber-500" /> : <Moon size={18} />}
            <span>{l ? 'Modo Dia' : 'Modo Escuro'}</span>
          </button>

          {!confirmingLogout ? (
            <button
              type="button"
              onClick={() => setConfirmingLogout(true)}
              className={`group w-full flex items-center gap-4 px-4 py-3.5 mt-2 rounded-2xl transition-all duration-200 font-bold text-xs uppercase tracking-widest border cursor-pointer active:scale-[0.98] ${
                l
                  ? 'text-red-600 bg-red-50 border-red-200 hover:bg-red-600 hover:text-white hover:border-red-600 shadow-sm'
                  : 'text-red-400 bg-red-500/10 border-red-500/25 hover:bg-red-600 hover:text-white hover:border-red-500 shadow-[0_0_16px_rgba(239,68,68,0.12)]'
              }`}
            >
              <LogOut size={18} className="transition-transform duration-200 group-hover:-translate-x-0.5" />
              <span>Encerrar Sessão</span>
            </button>
          ) : (
            <div
              className={`mt-2 p-3.5 rounded-2xl border transition-all duration-200 ${
                l ? 'bg-red-50 border-red-200' : 'bg-red-950/40 border-red-500/30'
              }`}
            >
              <p className={`text-[11px] font-bold mb-3 leading-snug ${l ? 'text-red-900' : 'text-red-200'}`}>
                Terminar sessão e voltar à página inicial?
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={isLoggingOut}
                  onClick={handleConfirmLogout}
                  className="flex-1 flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-red-600 hover:bg-red-500 text-white font-black text-[11px] uppercase tracking-wider transition-all active:scale-95 cursor-pointer disabled:opacity-60"
                >
                  {isLoggingOut ? (
                    <>
                      <Loader2 size={14} className="animate-spin" />
                      <span>A sair...</span>
                    </>
                  ) : (
                    <>
                      <LogOut size={14} />
                      <span>Sair</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  disabled={isLoggingOut}
                  onClick={() => setConfirmingLogout(false)}
                  className={`py-2.5 px-3 rounded-xl font-bold text-[11px] uppercase tracking-wider transition-all active:scale-95 cursor-pointer disabled:opacity-50 ${
                    l
                      ? 'bg-stone-200 text-stone-700 hover:bg-stone-300'
                      : 'bg-zinc-800 text-zinc-300 hover:bg-zinc-700'
                  }`}
                >
                  Cancelar
                </button>
              </div>
            </div>
          )}
        </div>

      </nav>
    </aside>
  );
};

export default AdminSidebar;