import React, { useState, useEffect } from 'react';
import { User, Shield, Bell, Sparkles, LogOut } from 'lucide-react';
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

const ContaPage = () => {
  const l = useAutoTimeTheme();
  const [handle, setHandle] = useState('@delfinobungo');
  const [bio, setBio] = useState('Criador de conteúdo • Angola 🇦🇴');

  return (
    <div className={`min-h-screen flex flex-col transition-colors duration-500 font-sans ${l ? 'bg-[#f4f1ea] text-stone-900' : 'bg-[#050505] text-zinc-100'}`}>
      <Navbar onOpenLogin={() => {}} onOpenPlans={() => {}} />

      <main className="flex-1 max-w-4xl mx-auto px-6 py-16 w-full">
        <div className="mb-10">
          <span className="text-[10px] font-black uppercase tracking-[0.3em] text-red-500">Gestão de Identidade</span>
          <h1 className="text-3xl sm:text-5xl font-black italic tracking-tighter mt-1">A MINHA CONTA</h1>
        </div>

        <div className={`border rounded-[2.5rem] p-8 space-y-6 ${l ? 'bg-white border-stone-300 shadow-xl' : 'bg-zinc-900/40 border-zinc-800'}`}>
          <div className="flex items-center gap-6 pb-6 border-b border-zinc-800/50">
            <div className="w-20 h-20 rounded-full bg-gradient-to-tr from-red-600 to-amber-500 flex items-center justify-center text-white text-3xl font-black">
              DB
            </div>
            <div>
              <h2 className="text-xl font-black uppercase">Delfino Bungo</h2>
              <p className="text-xs text-zinc-500 font-mono">ID: user_angola_2026_vip</p>
              <span className="inline-block mt-2 px-3 py-1 bg-red-600/20 text-red-500 text-[10px] font-black uppercase rounded-full">
                Criador Verificado
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label className="block text-[10px] font-black uppercase tracking-widest text-zinc-500 mb-2">Handle / @Username</label>
              <input
                type="text"
                value={handle}
                onChange={(e) => setHandle(e.target.value)}
                className={`w-full border rounded-xl p-3.5 text-sm font-bold ${l ? 'bg-stone-50 border-stone-300' : 'bg-zinc-800 border-zinc-700'}`}
              />
            </div>
            <div>
              <label className="block text-[10px] font-black uppercase tracking-widest text-zinc-500 mb-2">Estatuto Social</label>
              <input
                type="text"
                disabled
                value="Criador de Conteúdo / Live Streamer"
                className={`w-full border rounded-xl p-3.5 text-sm opacity-60 ${l ? 'bg-stone-100 border-stone-200' : 'bg-zinc-900 border-zinc-800'}`}
              />
            </div>
          </div>

          <div>
            <label className="block text-[10px] font-black uppercase tracking-widest text-zinc-500 mb-2">Bio / Perfil Público</label>
            <textarea
              rows={3}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              className={`w-full border rounded-xl p-3.5 text-sm resize-none ${l ? 'bg-stone-50 border-stone-300' : 'bg-zinc-800 border-zinc-700'}`}
            />
          </div>

          <div className="flex justify-between items-center pt-4">
            <button className="text-red-500 text-xs font-bold uppercase tracking-wider flex items-center gap-2 hover:opacity-80">
              <LogOut size={16} /> Terminar Sessão
            </button>
            <button className="bg-red-600 hover:bg-red-500 text-white font-black text-xs uppercase tracking-widest px-8 py-3.5 rounded-2xl shadow-lg">
              Guardar Alterações
            </button>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
};

export default ContaPage;