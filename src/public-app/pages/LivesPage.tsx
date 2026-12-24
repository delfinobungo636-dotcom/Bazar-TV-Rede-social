import React, { useState, useEffect } from 'react';
import { Trophy, Radio, Flame, Play, Activity } from 'lucide-react';
import Navbar from '../components/layout/Navbar';
import Footer from '../components/layout/Footer';

const useAutoTimeTheme = () => {
  const [isDay, setIsDay] = useState<boolean>(() => {
    const h = new Date().getHours();
    return h >= 6 && h < 18;
  });

  useEffect(() => {
    const checkTime = () => {
      const h = new Date().getHours();
      setIsDay(h >= 6 && h < 18);
    };
    const interval = setInterval(checkTime, 60000);
    return () => clearInterval(interval);
  }, []);

  return isDay;
};

const DesportoPage = () => {
  const l = useAutoTimeTheme();

  const liveMatches = [
    { id: '1', title: 'Girabola • Destaques da Jornada', viewers: '1.4k a assistir', tag: 'LIVE' },
    { id: '2', title: 'Análise Tática • Selecção Nacional', viewers: '850 a assistir', tag: 'DEBATE' }
  ];

  const sportsClips = [
    { id: 's1', title: 'Golaço de meia-lua na Várzea', author: '@rua_bola', views: '22k' },
    { id: 's2', title: 'Aquecimento e drible estonteante', author: '@esquerdinha_7', views: '18k' },
    { id: 's3', title: 'Resumo rápido 60s • Final de Bairro', author: '@arena_ao', views: '45k' }
  ];

  return (
    <div className={`min-h-screen flex flex-col transition-colors duration-500 font-sans ${l ? 'bg-[#f4f1ea] text-stone-900' : 'bg-[#050505] text-zinc-100'}`}>
      <Navbar onOpenLogin={() => {}} onOpenPlans={() => {}} />

      <main className="flex-1 max-w-7xl mx-auto px-6 py-12 w-full space-y-12">
        
        {/* Header da Secção */}
        <div>
          <span className="text-[10px] font-black uppercase tracking-[0.3em] text-red-500 flex items-center gap-2">
            <Radio size={12} className="animate-pulse" /> Arena de Adrenalina
          </span>
          <h1 className="text-4xl sm:text-6xl font-black italic tracking-tighter mt-1 uppercase">DESPORTO & VIBES</h1>
        </div>

        {/* Lives em Direto Desporto */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {liveMatches.map(m => (
            <div key={m.id} className={`p-6 rounded-[2.5rem] border relative overflow-hidden group cursor-pointer ${l ? 'bg-white border-stone-300' : 'bg-zinc-900/40 border-zinc-800'}`}>
              <div className="flex items-center justify-between mb-4">
                <span className="px-3 py-1 bg-red-600 text-white text-[10px] font-black rounded-full uppercase tracking-wider flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-white animate-ping" /> {m.tag}
                </span>
                <span className="text-xs font-mono text-zinc-500">{m.viewers}</span>
              </div>
              <h3 className="text-xl font-black uppercase tracking-tight group-hover:text-red-500 transition-colors">{m.title}</h3>
              <div className="mt-6 flex items-center gap-2 text-xs font-bold text-red-500">
                <Play size={14} className="fill-red-500" /> Entrar no Direto
              </div>
            </div>
          ))}
        </div>

        {/* Cortes / Reels de Desporto */}
        <div>
          <h2 className="text-xs font-black uppercase tracking-widest text-zinc-500 mb-6 flex items-center gap-2">
            <Flame size={14} className="text-orange-500" /> Melhores Jogadas & Cortes (9:16)
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
            {sportsClips.map(c => (
              <div key={c.id} className={`rounded-3xl border overflow-hidden p-4 flex flex-col justify-between h-72 relative ${l ? 'bg-white border-stone-300' : 'bg-zinc-900/30 border-zinc-800'}`}>
                <div className="flex justify-between items-start">
                  <span className="text-[10px] font-mono opacity-60">{c.author}</span>
                  <span className="text-[10px] font-mono text-emerald-500 font-bold">{c.views} views</span>
                </div>
                <div>
                  <h4 className="font-black text-base uppercase leading-snug">{c.title}</h4>
                </div>
              </div>
            ))}
          </div>
        </div>

      </main>

      <Footer />
    </div>
  );
};

export default DesportoPage;