import React from 'react';
import { X, Music, Sparkles } from 'lucide-react';

interface AudioSourceModalProps {
  isOpen: boolean;
  onClose: () => void;
  audioInfo?: {
    title: string;
    artist?: string;
    url?: string;
  };
  onUseSound: (audioUrl: string, audioTitle: string) => void;
  isDay?: boolean;
}

export const AudioSourceModal: React.FC<AudioSourceModalProps> = ({
  isOpen, onClose, audioInfo, onUseSound, isDay = false
}) => {
  if (!isOpen) return null;

  const modalBg = isDay ? 'bg-white text-black' : 'bg-zinc-950 text-white';
  const borderCol = isDay ? 'border-zinc-200' : 'border-white/10';

  const trackTitle = audioInfo?.title || 'Música Comercial / Original';
  const trackArtist = audioInfo?.artist || 'Áudio da Publicação';
  const trackUrl = audioInfo?.url || 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3';

  return (
    <div className="fixed inset-0 z-[1200] bg-black/80 backdrop-blur-md flex flex-col justify-end animate-fade-in">
      <div className={`w-full rounded-t-[32px] p-6 flex flex-col shadow-2xl animate-slide-up border-t ${modalBg} ${borderCol}`}>
        
        {/* Cabeçalho do Modal */}
        <div className="flex items-center justify-between pb-4 border-b border-white/10">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-full bg-red-600/20 text-red-500 flex items-center justify-center">
              <Music size={16} />
            </div>
            <h3 className="font-bold text-sm">Detalhes do Áudio</h3>
          </div>
          <button onClick={onClose} className="p-2 rounded-full bg-zinc-800/40 hover:bg-zinc-800 text-zinc-300 cursor-pointer">
            <X size={18} />
          </button>
        </div>

        {/* Corpo com a Detecção Inteligente do Som */}
        <div className="py-6 space-y-4 text-center">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-gradient-to-tr from-red-600 to-amber-500 flex items-center justify-center text-white shadow-xl animate-pulse">
            <Music size={28} />
          </div>
          
          <div>
            <h4 className="font-black text-base">{trackTitle}</h4>
            <p className="text-xs text-zinc-400 mt-0.5">{trackArtist}</p>
          </div>

          <p className="text-xs text-zinc-500 max-w-xs mx-auto leading-relaxed">
            Podes utilizar este mesmo som para criar um novo corte ou slideshow de fotografias na tua conta.
          </p>
        </div>

        {/* Botão de Ação: Usar este Som no Immersive Modal */}
        <button 
          onClick={() => {
            onUseSound(trackUrl, trackTitle);
            onClose();
          }}
          className="w-full bg-red-600 hover:bg-red-700 text-white font-bold py-3.5 px-6 rounded-2xl flex items-center justify-center gap-2 shadow-lg active:scale-95 transition-all cursor-pointer"
        >
          <Sparkles size={18} /> Usar este Som
        </button>
      </div>
    </div>
  );
};