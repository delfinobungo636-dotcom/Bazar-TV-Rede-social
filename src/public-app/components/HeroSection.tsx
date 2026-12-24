import React from 'react';
import { ArrowUpRight, Flame, Compass } from 'lucide-react';

interface HeroSectionProps {
  onStart: () => void;
}

const HeroSection = ({ onStart }: HeroSectionProps) => {
  return (
    <div className="relative h-[92vh] min-h-[600px] w-full bg-[#050505] overflow-hidden flex flex-col justify-end">
      
      {/* 1. FUNDO COM PROFUNDIDADE CINEMATOGRÁFICA (VIGNETTE + SCALE) */}
      <div className="absolute inset-0 z-0 pointer-events-none">
        <img 
          src="https://firebasestorage.googleapis.com/v0/b/bazar-tv.firebasestorage.app/o/LandingPage%20images%2FIMG_3140.png?alt=media&token=7fbac419-1be1-42c8-9b9b-cfd8c2d3f55b" 
          alt="Bazar TV Imersão" 
          className="w-full h-full object-cover object-center opacity-75 scale-105 filter contrast-125"
          loading="eager"
          fetchPriority="high"
        />
        {/* Camas de sombra OLED pesadas para destaque tipográfico */}
        <div className="absolute inset-0 bg-gradient-to-t from-[#050505] via-[#050505]/50 to-transparent"></div>
        <div className="absolute inset-0 bg-radial from-transparent via-[#050505]/40 to-[#050505]/90"></div>
      </div>

      {/* 2. CONTEÚDO FLUTUANTE DE ALTO IMPACTO (ESTILO EDITORIAL/DIGITAL) */}
      <div className="relative z-10 w-full max-w-7xl mx-auto px-6 md:px-16 pb-14 md:pb-20">
        
        {/* Micro-tag de localização / ecossistema */}
        <div className="flex items-center gap-3 mb-6">
          <span className="w-2 h-2 rounded-full bg-red-600 animate-ping" />
          <span className="text-[11px] font-mono font-black uppercase tracking-[0.3em] text-red-500">
            Angola • Live & Vertical Hub
          </span>
        </div>

        {/* Display Title Assimétrico */}
        <div className="max-w-4xl">
          <h1 className="text-5xl sm:text-7xl md:text-8xl font-black text-white leading-[0.95] tracking-[-0.04em] uppercase">
            O pulso da <br />
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-white via-zinc-200 to-zinc-500">
              tua cultura.
            </span>
          </h1>
          
          <p className="mt-8 text-base md:text-xl text-zinc-400 font-normal max-w-xl leading-relaxed">
            De Cabinda ao sul, os cortes que movem o algoritmo, as vozes que moldam o agora e o palco onde a tua atenção não descansa.
          </p>
        </div>

        {/* Barra de Ação & Métricas visuais rústicas */}
        <div className="mt-10 flex flex-wrap items-center gap-6">
          <button 
            onClick={onStart}
            className="group relative bg-white text-black hover:bg-red-600 hover:text-white text-base font-black uppercase tracking-wider py-5 px-10 rounded-full transition-all duration-300 flex items-center gap-3 shadow-2xl cursor-pointer"
          >
            <span>Explorar Agora</span>
            <ArrowUpRight size={20} className="transition-transform group-hover:translate-x-1 group-hover:-translate-y-1" />
          </button>

          <div className="flex items-center gap-8 pl-4 border-l border-white/15">
            <div>
              <p className="text-[10px] font-mono uppercase text-zinc-500 tracking-widest">Ritmo</p>
              <p className="text-sm font-black text-white uppercase tracking-wider flex items-center gap-1.5 mt-0.5">
                <Flame size={14} className="text-orange-500" /> Virais 24h
              </p>
            </div>
            <div>
              <p className="text-[10px] font-mono uppercase text-zinc-500 tracking-widest">Palco</p>
              <p className="text-sm font-black text-white uppercase tracking-wider mt-0.5">
                Vertical + Live
              </p>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
};

export default HeroSection;