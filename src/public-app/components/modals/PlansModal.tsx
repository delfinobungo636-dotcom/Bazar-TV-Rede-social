// plans.tsx — Versão Definitiva FullScreen Glassmorphism (Desktop 3 Colunas + Mobile Stack)
import React, { useState, useEffect } from 'react';
import { X, Check, Sparkles } from 'lucide-react';

interface PlansProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectPlan?: (planName: string) => void;
}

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

const PlansModal: React.FC<PlansProps> = ({ isOpen, onClose, onSelectPlan }) => {
  const [selectedPlan, setSelectedPlan] = useState<string>('Criador de Conteúdo');
  const isDay = useTimeBasedTheme();

  if (!isOpen) return null;

  const plansList = [
    {
      id: 'viewer',
      name: 'Membro Bazar',
      price: 'Grátis',
      subtitle: 'Para Sempre',
      popular: false,
      features: [
        'Assistir a Cortes infinitos',
        'Gostar, Comentar e Partilhar',
        'Seguir os teus criadores favoritos'
      ],
      buttonText: 'SELECIONAR'
    },
    {
      id: 'creator',
      name: 'Criador de Conteúdo',
      price: 'Grátis',
      subtitle: 'Para Sempre',
      popular: true,
      features: [
        'Publicar Cortes e Stories (24h)',
        'Criar a tua própria Comunidade',
        'Acesso para fazer Lives'
      ],
      buttonText: 'SELECIONAR'
    },
    {
      id: 'partner',
      name: 'Marca Parceira',
      price: 'Patrocínio',
      subtitle: 'Contrato',
      popular: false,
      isSpecial: true,
      features: [
        'Anúncios e Visibilidade',
        'Selo de Verificação',
        'Suporte Dedicado B2B'
      ],
      buttonText: 'SELECIONAR'
    }
  ];

  const overlayBg = isDay ? 'bg-[#f8f7f4] text-stone-900' : 'bg-[#0f0f11] text-white';
  const mutedText = isDay ? 'text-stone-500' : 'text-zinc-400';
  
  // Estilo Glassmorphism refinado nos cartões
  const cardGlass = isDay 
    ? 'bg-white/80 backdrop-blur-xl border border-stone-200/80 shadow-[0_10px_30px_rgb(0,0,0,0.03)] hover:shadow-xl' 
    : 'bg-zinc-900/60 backdrop-blur-xl border border-white/10 shadow-[0_10px_30px_rgb(0,0,0,0.4)] hover:border-white/20';
  
  const popularGlass = isDay
    ? 'bg-white/95 backdrop-blur-2xl border-2 border-red-600 shadow-[0_15px_40px_rgba(220,38,38,0.12)]'
    : 'bg-zinc-900/9ode backdrop-blur-2xl border-2 border-red-500 shadow-[0_15px_40px_rgba(239,68,68,0.25)]';

  const closeButtonBg = isDay 
    ? 'bg-stone-200/70 hover:bg-stone-300 text-stone-800' 
    : 'bg-white/10 hover:bg-white/20 text-zinc-200';

  return (
    <div 
      className={`fixed inset-0 z-[600] ${overlayBg} w-full min-h-screen flex flex-col justify-between overflow-y-auto px-6 py-8 transition-colors duration-500`}
      style={{ paddingTop: 'calc(env(safe-area-inset-top, 20px) + 24px)', paddingBottom: 'env(safe-area-inset-bottom, 24px)' }}
    >
      {/* Topo limpo com cabeçalho à esquerda e fechar à direita */}
      <div className="w-full max-w-6xl mx-auto flex items-start justify-between mb-12">
        <div>
          <h1 className="text-2xl sm:text-4xl font-black tracking-tight">Escolha o plano ideal</h1>
          <p className={`text-xs sm:text-sm ${mutedText} mt-1`}>Apoia criadores ou impulsiona a tua marca</p>
        </div>
        <button 
          onClick={onClose}
          className={`p-3 rounded-full transition-all active:scale-95 ${closeButtonBg}`}
          aria-label="Fechar"
        >
          <X size={20} />
        </button>
      </div>

      {/* Grid de 3 Cartões em Desktop / Stack em Mobile com Glassmorphism */}
      <div className="w-full max-w-6xl mx-auto grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch my-auto pb-8">
        {plansList.map((plan) => {
          const isSelected = selectedPlan === plan.name;
          return (
            <div
              key={plan.id}
              onClick={() => setSelectedPlan(plan.name)}
              className={`relative flex flex-col justify-between p-7 sm:p-8 rounded-[2rem] transition-all duration-300 ease-out cursor-pointer group transform hover:-translate-y-1 active:translate-y-0 ${
                plan.popular ? popularGlass : cardGlass
              }`}
            >
              {plan.popular && (
                <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 bg-red-600 text-white text-[10px] font-black uppercase tracking-widest px-4 py-1.5 rounded-full shadow-lg flex items-center gap-1.5 animate-pulse">
                  <Sparkles size={11} /> Mais Popular
                </div>
              )}

              <div>
                <h3 className={`text-sm font-bold uppercase tracking-wider ${mutedText} mb-2`}>
                  {plan.name}
                </h3>

                <div className="flex items-baseline gap-2 mb-6">
                  <span className="text-4xl sm:text-5xl font-black tracking-tight">
                    {plan.price}
                  </span>
                  <span className={`text-xs font-medium ${mutedText}`}>
                    {plan.subtitle}
                  </span>
                </div>

                <ul className={`space-y-3.5 border-t ${isDay ? 'border-stone-200' : 'border-white/10'} pt-6`}>
                  {plan.features.map((feat, idx) => (
                    <li key={idx} className="flex items-center gap-3 text-xs sm:text-sm">
                      <div className="p-1 rounded-full text-red-500 shrink-0">
                        <Check size={14} strokeWidth={3} />
                      </div>
                      <span className="leading-snug">{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setSelectedPlan(plan.name);
                  if (onSelectPlan) onSelectPlan(plan.name);
                  onClose();
                }}
                className={`mt-10 w-full py-3.5 rounded-2xl font-black text-xs uppercase tracking-widest transition-all duration-300 active:scale-95 ${
                  plan.popular
                    ? 'bg-red-600 hover:bg-red-500 text-white shadow-lg shadow-red-600/30'
                    : isDay ? 'bg-stone-900 hover:bg-stone-800 text-white' : 'bg-white/10 hover:bg-white/20 text-white'
                }`}
              >
                {plan.buttonText}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default PlansModal;