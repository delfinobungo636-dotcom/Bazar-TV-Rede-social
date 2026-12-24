import React, { useState } from 'react';
import { LayoutDashboard, Users, Settings, LogOut, Activity, DollarSign, Bot, Film, ShieldCheck, Tv, Sun, Moon } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { auth } from '../../shared/services/firebase';

interface AdminSidebarProps {
  isOpen: boolean;
  setIsOpen: (val: boolean) => void;
}

const AdminSidebar = ({ isOpen, setIsOpen }: AdminSidebarProps) => {
  const location = useLocation();

  // Hook nativo para gerir Dia/Noite diretamente na Sidebar
  const [localLight, setLocalLight] = useState<boolean>(() => {
    const h = new Date().getHours();
    return h >= 6 && h < 18;
  });
  const l = localLight;

  const handleLogout = async () => {
    if (window.confirm("SEGURANÇA: Tem a certeza que deseja terminar a sessão administrativa?")) {
      await auth.signOut();
      window.location.href = '/';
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
      
      {/* Header da Sidebar */}
      <div className="p-8 pb-4 flex-shrink-0">
        <h2 className={`text-2xl font-black italic tracking-tighter ${l ? 'text-stone-900' : 'text-white'}`}>
          BAZAR <span className="text-blue-500">STUDIO</span>
        </h2>
        <p className={`text-[9px] font-mono font-bold uppercase tracking-widest mt-1 flex items-center gap-2 ${l ? 'text-stone-500' : 'text-zinc-600'}`}>
          <span className="w-1.5 h-1.5 bg-green-500 rounded-full animate-pulse" />
          Rede Social Ativa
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

        {/* Bloco do Sistema (Fica sempre empurrado para o fundo de forma nativa e alinhada) */}
        <div className="mt-auto pt-8 pb-6">
          <div className={`h-px w-full mb-6 ${l ? 'bg-stone-300' : 'bg-zinc-900'}`} />
          
          <button 
            onClick={() => setLocalLight(!l)}
            className={`w-full flex items-center gap-4 px-4 py-3.5 rounded-2xl transition-all duration-300 font-bold text-xs uppercase tracking-widest border border-transparent ${
              l ? 'text-stone-600 hover:bg-stone-200 hover:text-stone-900' : 'text-zinc-500 hover:bg-zinc-900 hover:text-zinc-200'
            }`}
          >
            {l ? <Sun size={18} className="text-amber-500" /> : <Moon size={18} />}
            <span>{l ? 'Modo Dia' : 'Modo Escuro'}</span>
          </button>

          <button 
            onClick={handleLogout}
            className={`w-full flex items-center gap-4 px-4 py-3.5 mt-1 rounded-2xl transition-all duration-300 font-bold text-xs uppercase tracking-widest border border-transparent ${
              l ? 'text-red-600 hover:bg-red-100 hover:text-red-700' : 'text-red-500 hover:bg-red-500/10 hover:text-red-400'
            }`}
          >
            <LogOut size={18} />
            <span>Encerrar Sessão</span>
          </button>
        </div>

      </nav>
    </aside>
  );
};

export default AdminSidebar;