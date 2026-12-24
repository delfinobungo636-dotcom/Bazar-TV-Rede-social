import React, { useState, useEffect } from 'react';
import Navbar from '../components/layout/Navbar';
import Footer from '../components/layout/Footer';

const useAutoTimeTheme = () => {
  const [isDay, setIsDay] = useState<boolean>(() => new Date().getHours() >= 6 && new Date().getHours() < 18);
  useEffect(() => {
    const checkTime = () => setIsDay(new Date().getHours() >= 6 && new Date().getHours() < 18);
    const interval = setInterval(checkTime, 60000);
    return () => clearInterval(interval);
  }, []);
  return isDay;
};

const PrivacidadePage = () => {
  const l = useAutoTimeTheme();

  return (
    <div className={`min-h-screen flex flex-col transition-colors duration-500 font-sans ${l ? 'bg-[#f4f1ea] text-stone-900' : 'bg-[#050505] text-zinc-100'}`}>
      <Navbar onOpenLogin={() => {}} onOpenPlans={() => {}} />
      <main className="flex-1 max-w-4xl mx-auto px-6 py-16 w-full space-y-8">
        <div>
          <span className="text-[10px] font-black uppercase tracking-[0.3em] text-red-500">Privacidade & Telemetria</span>
          <h1 className="text-3xl sm:text-5xl font-black italic tracking-tighter mt-1 uppercase">POLÍTICA DE PRIVACIDADE</h1>
          <p className="text-xs text-zinc-500 font-mono mt-2">Como protegemos os teus dados de visualização e interações sociais</p>
        </div>
        <div className={`p-8 rounded-[2rem] border space-y-6 text-sm leading-relaxed ${l ? 'bg-white border-stone-300 text-stone-700' : 'bg-zinc-900/40 border-zinc-800 text-zinc-300'}`}>
          <section className="space-y-2">
            <h3 className="font-black text-base uppercase text-red-500">1. Dados Recolhidos</h3>
            <p>Recolhemos identificadores de sessão ativa (`social_active_sessions`), gostos (`likedBy`), visualizações em loop e preferências de visualização para alimentar o motor de descoberta de cortes.</p>
          </section>
          <section className="space-y-2">
            <h3 className="font-black text-base uppercase text-red-500">2. Armazenamento com Firebase</h3>
            <p>A infraestrutura de autenticação e base de dados encriptada garante que o teu perfil, handle e interações não são comercializados a terceiros.</p>
          </section>
        </div>
      </main>
      <Footer />
    </div>
  );
};

export default PrivacidadePage;