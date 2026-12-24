import React, { useState, useEffect } from 'react';
import { HelpCircle, ChevronDown, MessageSquare, Video, ShieldCheck, Zap } from 'lucide-react';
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

const AjudaPage = () => {
  const l = useAutoTimeTheme();
  const [openIdx, setOpenIdx] = useState<number | null>(0);

  const faqs = [
    {
      q: 'Como publicar um Corte Vertical (Reels/Clips)?',
      a: 'Vai ao teu perfil ou carrega no botão "Publicar Corte" no menu de moderação. Os vídeos verticais 9:16 entram instantaneamente no algoritmo de descoberta de Angola.'
    },
    {
      q: 'As transmissões ao vivo (Lives) têm limite de tempo?',
      a: 'Não. Podes transmitir interações em direto com a tua comunidade sem cortes de tempo, desde que respeites as diretrizes da comunidade.'
    },
    {
      q: 'Como interagir nos comentários e partilhar?',
      a: 'Toque duplo no vídeo para gosto rápido, painel lateral para comentários em tempo real ou partilha directa com os teus amigos na rede.'
    },
    {
      q: 'O ecossistema Bazar Social é pago?',
      a: 'Para fãs e criadores de conteúdo base, a rede social é 100% gratuita. Planos B2B ou patrocínios de marca são opcionais.'
    }
  ];

  return (
    <div className={`min-h-screen flex flex-col transition-colors duration-500 font-sans ${l ? 'bg-[#f4f1ea] text-stone-900' : 'bg-[#050505] text-zinc-100'}`}>
      <Navbar onOpenLogin={() => {}} onOpenPlans={() => {}} />

      <main className="flex-1 max-w-4xl mx-auto px-6 py-16 w-full">
        <div className="mb-10">
          <span className="text-[10px] font-black uppercase tracking-[0.3em] text-red-500">Suporte & Comunidade</span>
          <h1 className="text-3xl sm:text-5xl font-black italic tracking-tighter mt-1">CENTRAL DE AJUDA</h1>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-12">
          <div className={`p-6 rounded-[2rem] border ${l ? 'bg-white border-stone-300' : 'bg-zinc-900/40 border-zinc-800'}`}>
            <Video className="text-red-500 mb-3" size={24} />
            <h3 className="font-bold text-sm uppercase">Criação & Cortes</h3>
            <p className={`text-xs mt-1 ${l ? 'text-stone-500' : 'text-zinc-400'}`}>Dicas de otimização 9:16 e alcance local.</p>
          </div>
          <div className={`p-6 rounded-[2rem] border ${l ? 'bg-white border-stone-300' : 'bg-zinc-900/40 border-zinc-800'}`}>
            <ShieldCheck className="text-blue-500 mb-3" size={24} />
            <h3 className="font-bold text-sm uppercase">Segurança</h3>
            <p className={`text-xs mt-1 ${l ? 'text-stone-500' : 'text-zinc-400'}`}>Proteção de conta e autenticação Firebase.</p>
          </div>
          <div className={`p-6 rounded-[2rem] border ${l ? 'bg-white border-stone-300' : 'bg-zinc-900/40 border-zinc-800'}`}>
            <MessageSquare className="text-emerald-500 mb-3" size={24} />
            <h3 className="font-bold text-sm uppercase">Suporte Direto</h3>
            <p className={`text-xs mt-1 ${l ? 'text-stone-500' : 'text-zinc-400'}`}>Atendimento via assistente IA ou equipa.</p>
          </div>
        </div>

        <div className="space-y-4">
          <h2 className="text-xs font-black uppercase tracking-widest text-zinc-500 mb-6">Perguntas Frequentes</h2>
          {faqs.map((f, i) => (
            <div key={i} className={`border rounded-2xl overflow-hidden ${l ? 'bg-white border-stone-300' : 'bg-zinc-900/30 border-zinc-800'}`}>
              <button
                onClick={() => setOpenIdx(openIdx === i ? null : i)}
                className="w-full p-5 text-left flex justify-between items-center font-bold text-sm"
              >
                <span>{f.q}</span>
                <ChevronDown size={18} className={`transition-transform ${openIdx === i ? 'rotate-180 text-red-500' : ''}`} />
              </button>
              {openIdx === i && (
                <div className={`px-5 pb-5 text-xs leading-relaxed border-t pt-4 ${l ? 'border-stone-200 text-stone-600' : 'border-zinc-800 text-zinc-400'}`}>
                  {f.a}
                </div>
              )}
            </div>
          ))}
        </div>
      </main>

      <Footer />
    </div>
  );
};

export default AjudaPage;