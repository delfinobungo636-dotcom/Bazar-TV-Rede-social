// ==========================================
// AudioDetailsModal — Bazar TV (Versão Ultra Interativa & Exportação Blindada)
// ==========================================

import React, { useState, useEffect, useRef } from 'react';
import { X, Music, Sparkles, Play, Pause, Volume2 } from 'lucide-react';
import { collection, getDocs, query, limit, orderBy } from 'firebase/firestore';
import { db } from '../../../shared/services/firebase';

interface AudioDetailsModalProps {
  isOpen: boolean;
  onClose: () => void;
  audioInfo?: {
    title: string;
    artist?: string;
    url?: string;
    coverUrl?: string; // miniatura do vídeo/foto original
  };
  onUseSound: (audioUrl: string, audioTitle: string) => void;
  isDay?: boolean;
}

interface RelatedTrack {
  id: string;
  name: string;
  artist: string;
  url: string;
  cover: string;
}

export const AudioDetailsModal: React.FC<AudioDetailsModalProps> = ({
  isOpen, onClose, audioInfo, onUseSound, isDay = true
}) => {
  const [relatedTracks, setRelatedTracks] = useState<RelatedTrack[]>([]);
  const [playingTrackId, setPlayingTrackId] = useState<string | null>(null);
  const audioPreviewRef = useRef<HTMLAudioElement | null>(null);

  // Buscar faixas reais baseadas nas publicações da própria app (Algoritmo Dinâmico)
  useEffect(() => {
    if (!isOpen) return;
    const fetchAppAudioTracks = async () => {
      try {
        const q = query(collection(db, 'clips'), orderBy('createdAt', 'desc'), limit(10));
        const snap = await getDocs(q);
        const tracks: RelatedTrack[] = [];
        
        snap.docs.forEach(docSnap => {
          const data = docSnap.data();
          const trackUrl = data.audioTrackUrl || data.videoUrl;
          const coverUrl = data.imageUrls?.[0] || data.authorImage || 'https://images.unsplash.com/photo-1514525253161-7a46d19cd819';
          
          if (trackUrl && tracks.length < 6) {
            tracks.push({
              id: docSnap.id,
              name: data.title || 'Som Original Bazar',
              artist: data.authorName || 'Membro Bazar',
              url: trackUrl,
              cover: coverUrl
            });
          }
        });

        setRelatedTracks(tracks);
      } catch (err) {
        console.error("Erro ao carregar áudios dinâmicos:", err);
      }
    };

    fetchAppAudioTracks();
  }, [isOpen]);

  // Controlo de pré-escuta das faixas relacionadas
  const handlePreviewPlay = (track: RelatedTrack) => {
    if (audioPreviewRef.current) {
      audioPreviewRef.current.pause();
    }
    if (playingTrackId === track.id) {
      setPlayingTrackId(null);
      return;
    }
    const audio = new Audio(track.url);
    audioPreviewRef.current = audio;
    audio.play().catch(() => {});
    setPlayingTrackId(track.id);
    audio.onended = () => setPlayingTrackId(null);
  };

  useEffect(() => {
    if (!isOpen && audioPreviewRef.current) {
      audioPreviewRef.current.pause();
      setPlayingTrackId(null);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const modalBg = isDay ? 'bg-white text-black' : 'bg-zinc-950 text-white';
  const borderCol = isDay ? 'border-zinc-200' : 'border-white/10';
  const cardBg = isDay ? 'bg-zinc-50 border-zinc-200 hover:bg-zinc-100' : 'bg-zinc-900 border-white/10 hover:bg-zinc-800';

  const trackTitle = audioInfo?.title || 'Som Original Bazar';
  const trackArtist = audioInfo?.artist || 'Membro Bazar';
  const trackUrl = audioInfo?.url || 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3';
  const trackCover = audioInfo?.coverUrl || 'https://images.unsplash.com/photo-1514525253161-7a46d19cd819';

  return (
    <div className={`fixed inset-0 z-[2000] ${modalBg} flex flex-col animate-fade-in overflow-hidden`}>
      
      {/* Cabeçalho Fixo */}
      <div className={`p-4 pt-12 flex items-center justify-between border-b ${borderCol} shrink-0 backdrop-blur-md`}>
        <button onClick={onClose} className={`p-2.5 rounded-full ${isDay ? 'bg-zinc-100 text-black hover:bg-zinc-200' : 'bg-white/10 text-white'} active:scale-95 cursor-pointer`}>
          <X size={20} />
        </button>
        <h2 className="font-bold text-sm tracking-wide">Detalhes do Som & Música</h2>
        <div className="w-9" />
      </div>

      {/* Conteúdo com Scroll Flexível */}
      <div className="flex-1 overflow-y-auto px-6 py-8 space-y-8 pb-36">
        
        {/* Bloco Superior: Miniatura interativa do vídeo à esquerda + Título à direita */}
        <div className="flex items-center gap-4 max-w-lg mx-auto w-full p-4 rounded-3xl border shadow-sm bg-gradient-to-r from-red-600/10 via-transparent to-transparent border-red-500/20">
          <div className="relative w-20 h-24 rounded-2xl overflow-hidden shadow-lg shrink-0 border border-white/20 bg-black">
            <img src={trackCover} alt="" className="w-full h-full object-cover" />
            <div className="absolute inset-0 bg-black/30 flex items-center justify-center text-white">
              <Music size={22} className="animate-pulse text-red-500" />
            </div>
          </div>
          
          <div className="flex-1 space-y-1">
            <div className="flex items-center gap-1.5 text-[10px] font-bold text-red-500 uppercase tracking-wider">
              <Sparkles size={12} /> Áudio Oficial
            </div>
            <h3 className="font-black text-base tracking-tight leading-snug line-clamp-1">{trackTitle}</h3>
            <p className="text-xs text-zinc-400 font-medium">Por <span className={isDay ? 'text-black font-bold' : 'text-white font-bold'}>{trackArtist}</span></p>
          </div>
        </div>

        {/* Caixa descritiva de Ação */}
        <div className={`w-full max-w-lg mx-auto border rounded-2xl p-4 text-left shadow-sm ${cardBg}`}>
          <p className="text-xs text-zinc-400 leading-relaxed">
            Este som está a ser utilizado em várias publicações na Bazar Social. Podes usá-lo para impulsionar o teu próximo corte ou criar um slideshow.
          </p>
        </div>

        {/* Secção de Músicas & Temas Relacionados */}
        <div className="space-y-3 max-w-lg mx-auto w-full">
          <div className="flex items-center justify-between">
            <h4 className="text-[11px] font-black tracking-wider uppercase text-red-600">Mais Tocadas na App</h4>
            <span className="text-[10px] text-zinc-500">Desliza para ver mais</span>
          </div>

          <div className="grid grid-cols-3 gap-3">
            {relatedTracks.length === 0 ? (
              <p className="text-xs text-zinc-500 col-span-3 text-center py-4">A carregar sons da comunidade...</p>
            ) : (
              relatedTracks.map(track => {
                const isPlaying = playingTrackId === track.id;
                return (
                  <div 
                    key={track.id}
                    className={`border rounded-2xl p-2.5 flex flex-col items-center text-center gap-2 relative group overflow-hidden transition-all shadow-sm ${cardBg}`}
                  >
                    <div className="relative w-14 h-14 rounded-xl overflow-hidden shadow-md shrink-0">
                      <img src={track.cover} alt="" className="w-full h-full object-cover" />
                      <button 
                        onClick={(e) => { e.stopPropagation(); handlePreviewPlay(track); }}
                        className="absolute inset-0 bg-black/50 flex items-center justify-center text-white opacity-90 transition-opacity active:scale-90"
                      >
                        {isPlaying ? <Pause size={18} className="text-red-500 animate-pulse" /> : <Play size={16} className="ml-0.5" />}
                      </button>
                    </div>

                    <div className="w-full">
                      <p className="font-bold text-[11px] truncate">{track.name}</p>
                      <p className="text-[9px] text-zinc-400 truncate">{track.artist}</p>
                    </div>

                    <button 
                      onClick={() => {
                        onUseSound(track.url, track.name);
                        onClose();
                      }}
                      className="w-full mt-1 bg-red-600/20 hover:bg-red-600 text-red-500 hover:text-white font-bold text-[10px] py-1.5 rounded-lg transition-all active:scale-95 cursor-pointer"
                    >
                      Usar Som
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </div>

      </div>

      {/* Rodapé Fixo com Botão de Ação */}
      <div className={`p-5 ${modalBg} border-t ${borderCol} shrink-0 absolute bottom-0 inset-x-0 z-30 pb-10 sm:pb-6 flex justify-center`}>
        <button 
          onClick={() => {
            onUseSound(trackUrl, trackTitle);
            onClose();
          }}
          className="w-full max-w-lg bg-red-600 hover:bg-red-700 text-white font-black py-4 rounded-2xl flex items-center justify-center gap-2 shadow-xl shadow-red-600/30 active:scale-95 transition-all cursor-pointer uppercase text-xs tracking-wider"
        >
          <Sparkles size={18} /> Usar este Som no Meu Corte
        </button>
      </div>

    </div>
  );
};

export default AudioDetailsModal;