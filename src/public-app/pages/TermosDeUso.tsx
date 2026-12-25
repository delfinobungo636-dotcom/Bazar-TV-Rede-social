import React, { useState, useEffect } from 'react';
import Navbar from '../components/layout/Navbar';
import Footer from '../components/layout/Footer';

const useAutoTimeTheme = () => {
  const [isDay, setIsDay] = useState<boolean>(() => {
    const h = new Date().getHours();
    return h >= 6 && h < 18;
  });
  useEffect(() => {
    const checkTime = () => setIsDay(new Date().getHours() >= 6 && new Date().getHours() < 18);
    const interval = setInterval(checkTime, 60000);
    return () => clearInterval(interval);
  }, []);
  return isDay;
};

const TermosPage = () => {
  const l = useAutoTimeTheme();

  return (
    <div className={`min-h-screen flex flex-col transition-colors duration-500 font-sans ${l ? 'bg-[#f4f1ea] text-stone-900' : 'bg-[#050505] text-zinc-100'}`}>
      <Navbar onOpenLogin={() => {}} onOpenPlans={() => {}} />
      <main className="flex-1 max-w-4xl mx-auto px-6 py-16 w-full space-y-8">
        <div>
          <span className="text-[10px] font-black uppercase tracking-[0.3em] text-red-500">Legal • Comunidade</span>
          <h1 className="text-3xl sm:text-5xl font-black italic tracking-tighter mt-1 uppercase">TERMOS DE USO</h1>
          <p className="text-xs text-zinc-500 font-mono mt-2">Atualizado para o ecossistema vertical e lives — Bazar Social Angola</p>
        </div>
        <div className={`p-8 rounded-[2rem] border space-y-6 text-sm leading-relaxed ${l ? 'bg-white border-stone-300 text-stone-700' : 'bg-zinc-900/40 border-zinc-800 text-zinc-300'}`}>
          <section className="space-y-2">
            <h3 className="font-black text-base uppercase text-red-500">1. Aceitação do Ecossistema Social</h3>
            <p>Ao aceder aos feeds de cortes verticais (9:16), salas de lives e grupos da comunidade na Bazar Social, concordas em respeitar as normas de convivência digital aplicadas a partir de Cabinda e para todo o território nacional e diáspora.</p>
          </section>
          <section className="space-y-2">
            <h3 className="font-black text-base uppercase text-red-500">2. Propriedade dos Cortes e Moderação</h3>
            <p>Os criadores mantêm os direitos de autor sobre os seus clips originais publicados na plataforma. A administração reserva-se o direito de banir conteúdos ou perfis que violem leis de moderação, assédio ou fraude.</p>
          </section>
          <section className="space-y-2">
            <h3 className="font-black text-base uppercase text-red-500">3. Transmissões em Direto (Lives)</h3>
            <p>As lives públicas estão sujeitas a monitorização automática e comunitária para prevenção de difamação ou desinformação grave.</p>
          </section>
        </div>
      </main>
      <Footer />
    </div>
  );
};

export default TermosPage;