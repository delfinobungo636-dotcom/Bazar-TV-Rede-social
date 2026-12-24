// ============================================================================
// StoryViewer.tsx — Bazar TV Enterprise Professional Story Viewer
// ============================================================================
import React, { useState, useEffect, useRef, useCallback } from 'react';
import { X, Eye, Trash2, Volume2, VolumeX, Send, Sparkles, Clock, MessageCircle } from 'lucide-react';
import { db } from '../../shared/services/firebase';
import { doc, updateDoc, arrayUnion, deleteDoc } from 'firebase/firestore';

export interface StoryItem {
  id: string;
  userId: string;
  userName: string;
  userAvatar: string;
  mediaUrl?: string;
  mediaType: 'image' | 'video' | 'text';
  caption?: string;
  textContent?: string;
  bgColor?: string;
  rotation?: number;
  filter?: 'none' | 'grayscale' | 'sepia' | 'contrast';
  viewedBy?: string[];
  reactions?: { userId: string; emoji: string }[];
  comments?: { userId: string; userName: string; text: string; createdAt: any }[];
  createdAtFormatted?: string;
  expiresAtFormatted?: string;
}

interface StoryViewerProps {
  stories: StoryItem[];
  initialIndex?: number;
  currentUserId?: string;
  currentUserName?: string;
  onClose: () => void;
  onShowToast?: (msg: string) => void;
  isOwner?: boolean;
  isDay?: boolean;
}

const QUICK_EMOJIS = ['❤️', '🔥', '👏', '😂', '😮'];

export const StoryViewer: React.FC<StoryViewerProps> = ({
  stories,
  initialIndex = 0,
  currentUserId,
  currentUserName = 'Membro Bazar',
  onClose,
  onShowToast,
  isOwner = false,
  isDay = true,
}) => {
  const [currentIndex, setCurrentIndex] = useState(initialIndex);
  const [progress, setProgress] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [commentText, setCommentText] = useState('');
  const [showInsights, setShowInsights] = useState(false);
  
  const videoRef = useRef<HTMLVideoElement>(null);
  const story = stories[currentIndex];
  const IMAGE_DURATION = 6000;

  // Registo de visualização automático
  useEffect(() => {
    if (story && currentUserId && !story.viewedBy?.includes(currentUserId) && !isOwner) {
      updateDoc(doc(db, 'stories', story.id), {
        viewedBy: arrayUnion(currentUserId),
      }).catch(err => console.error("Erro view:", err));
    }
  }, [currentIndex, story, currentUserId, isOwner]);

  const handleNext = useCallback(() => {
    if (currentIndex < stories.length - 1) {
      setCurrentIndex(prev => prev + 1);
      setProgress(0);
    } else {
      onClose();
    }
  }, [currentIndex, stories.length, onClose]);

  const handlePrev = useCallback(() => {
    if (currentIndex > 0) {
      setCurrentIndex(prev => prev - 1);
      setProgress(0);
    }
  }, [currentIndex]);

  useEffect(() => {
    if (!story || story.mediaType === 'video' || isPaused) return;
    
    let startTime = Date.now() - (progress / 100) * IMAGE_DURATION;
    let animationFrameId: number;

    const updateProgress = () => {
      if (isPaused) return;
      const elapsed = Date.now() - startTime;
      const newProgress = (elapsed / IMAGE_DURATION) * 100;

      if (newProgress >= 100) {
        handleNext();
      } else {
        setProgress(newProgress);
        animationFrameId = requestAnimationFrame(updateProgress);
      }
    };

    animationFrameId = requestAnimationFrame(updateProgress);
    return () => cancelAnimationFrame(animationFrameId);
  }, [currentIndex, story, isPaused, handleNext]);

  const handleTimeUpdate = () => {
    if (videoRef.current && !isPaused) {
      const current = videoRef.current.currentTime;
      const total = videoRef.current.duration;
      if (total > 0) setProgress((current / total) * 100);
    }
  };

  const pauseStory = () => { setIsPaused(true); if (videoRef.current) videoRef.current.pause(); };
  const resumeStory = () => { setIsPaused(false); if (videoRef.current) videoRef.current.play().catch(() => {}); };

  const handleSendReaction = async (emoji: string) => {
    if (!story || !currentUserId) return;
    try {
      await updateDoc(doc(db, 'stories', story.id), {
        reactions: arrayUnion({ userId: currentUserId, emoji })
      });
      onShowToast?.(`Reação ${emoji} enviada!`);
    } catch (e) { console.error(e); }
  };

  const handleSendComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentText.trim() || !story || !currentUserId) return;
    try {
      const newComment = {
        userId: currentUserId,
        userName: currentUserName,
        text: commentText.trim(),
        createdAt: new Date().toISOString()
      };
      await updateDoc(doc(db, 'stories', story.id), {
        comments: arrayUnion(newComment)
      });
      setCommentText('');
      onShowToast?.("Mensagem enviada com sucesso!");
    } catch (e) { onShowToast?.("Erro ao enviar mensagem."); }
  };

  const handleDeleteStory = async () => {
    if (!story) return;
    pauseStory();
    if (!window.confirm("Pretende eliminar permanentemente este story?")) {
      resumeStory();
      return;
    }
    try {
      await deleteDoc(doc(db, 'stories', story.id));
      onShowToast?.("Story eliminado com sucesso.");
      onClose();
    } catch (e) {
      onShowToast?.("Erro ao eliminar o story.");
      resumeStory();
    }
  };

  const getFilterClass = () => {
    switch (story?.filter) {
      case 'grayscale': return 'grayscale';
      case 'sepia': return 'sepia';
      case 'contrast': return 'contrast-125';
      default: return '';
    }
  };

  if (!story) return null;

  return (
    <div className={`fixed inset-0 z-[2200] flex items-center justify-center select-none overflow-hidden ${isDay ? 'bg-black/90' : 'bg-black'} backdrop-blur-2xl`}>
      <div 
        className="relative w-full max-w-[420px] h-full md:h-[95vh] md:rounded-[40px] overflow-hidden bg-zinc-950 shadow-2xl flex flex-col border border-white/10"
        onPointerDown={pauseStory}
        onPointerUp={resumeStory}
        onPointerLeave={resumeStory}
      >
        
        {/* Top Gradient Overlay */}
        <div className="absolute top-0 inset-x-0 h-36 bg-gradient-to-b from-black/80 via-black/40 to-transparent z-20 pointer-events-none" />

        {/* Progress Bars */}
        <div className="absolute top-4 inset-x-2 z-30 flex gap-1.5 px-2">
          {stories.map((s, idx) => (
            <div key={s.id} className="flex-1 bg-white/20 h-[3px] rounded-full overflow-hidden backdrop-blur-sm">
              <div 
                className="bg-white h-full transition-all ease-linear"
                style={{
                  width: idx < currentIndex ? '100%' : idx === currentIndex ? `${progress}%` : '0%',
                  transitionDuration: (story.mediaType !== 'video' && !isPaused && idx === currentIndex) ? '100ms' : '0ms'
                }}
              />
            </div>
          ))}
        </div>

        {/* Header (Avatar, Author & Controls) */}
        <div className="absolute top-8 inset-x-4 z-30 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <img src={story.userAvatar || `https://ui-avatars.com/api/?name=${story.userName}`} alt="Avatar" className="w-10 h-10 rounded-full object-cover border-2 border-white/80 shadow-md" />
            <div>
              <span className="text-sm font-black text-white drop-shadow-md block">{story.userName}</span>
              {story.createdAtFormatted && <span className="text-[10px] text-zinc-300 block font-medium flex items-center gap-1"><Clock size={10} /> {story.createdAtFormatted}</span>}
            </div>
          </div>
          
          <div className="flex items-center gap-2 text-white">
            {story.mediaType === 'video' && (
              <button onClick={(e) => { e.stopPropagation(); setIsMuted(!isMuted); }} className="p-2.5 bg-black/40 backdrop-blur-md rounded-full hover:bg-black/70 transition">
                {isMuted ? <VolumeX size={18} /> : <Volume2 size={18} />}
              </button>
            )}
            
            {/* Botão Dedicado de Apagar para o Dono */}
            {isOwner && (
              <button onClick={(e) => { e.stopPropagation(); handleDeleteStory(); }} className="p-2.5 bg-red-600/80 backdrop-blur-md rounded-full hover:bg-red-600 transition shadow-lg" title="Eliminar Story">
                <Trash2 size={18} />
              </button>
            )}

            <button onClick={(e) => { e.stopPropagation(); onClose(); }} className="p-2.5 bg-black/40 backdrop-blur-md rounded-full hover:bg-white/20 transition">
              <X size={20} />
            </button>
          </div>
        </div>

        {/* Media / Typography Content Body */}
        <div className="w-full h-full flex items-center justify-center bg-black relative">
          {story.mediaType === 'text' ? (
            <div className={`w-full h-full ${story.bgColor || 'bg-zinc-900'} p-8 flex items-center justify-center text-center`}>
              <p className="text-white font-black text-2xl md:text-3xl drop-shadow-2xl leading-snug">{story.textContent}</p>
            </div>
          ) : story.mediaType === 'video' ? (
            <video ref={videoRef} src={story.mediaUrl} autoPlay muted={isMuted} playsInline onEnded={handleNext} onTimeUpdate={handleTimeUpdate} style={{ transform: `rotate(${story.rotation || 0}deg)` }} className={`w-full h-full object-cover ${getFilterClass()}`} />
          ) : (
            <img src={story.mediaUrl} alt="Story" style={{ transform: `rotate(${story.rotation || 0}deg)` }} className={`w-full h-full object-cover ${getFilterClass()}`} />
          )}

          {story.caption && (
            <div className="absolute bottom-28 inset-x-6 z-20 text-center">
              <span className="text-white text-xs font-bold px-4 py-2.5 bg-black/50 backdrop-blur-md rounded-2xl inline-block border border-white/10 shadow-lg">{story.caption}</span>
            </div>
          )}

          {/* Touch Zones for Navigation */}
          <div onClick={(e) => { e.stopPropagation(); handlePrev(); }} className="absolute inset-y-0 left-0 w-[35%] z-20 cursor-pointer" />
          <div onClick={(e) => { e.stopPropagation(); handleNext(); }} className="absolute inset-y-0 right-0 w-[65%] z-20 cursor-pointer" />
        </div>

        {/* Bottom Reactions & Direct Chat Bar */}
        <div className="absolute bottom-4 inset-x-3 z-30 flex flex-col gap-2.5">
          <div className="flex items-center justify-center gap-2">
            {QUICK_EMOJIS.map((emoji, idx) => (
              <button key={idx} onClick={() => handleSendReaction(emoji)} className="w-11 h-11 rounded-full bg-black/60 backdrop-blur-md border border-white/15 flex items-center justify-center text-xl hover:scale-125 transition-transform active:scale-95 shadow-xl">
                {emoji}
              </button>
            ))}
          </div>

          <form onSubmit={handleSendComment} className="flex items-center gap-2 bg-black/70 backdrop-blur-md p-1.5 rounded-full border border-white/15 shadow-2xl">
            <input type="text" placeholder="Responder ao story..." value={commentText} onChange={(e) => setCommentText(e.target.value)} className="flex-1 bg-transparent px-4 py-2.5 text-xs text-white placeholder-zinc-400 outline-none" />
            <button type="submit" className="p-3 bg-red-600 hover:bg-red-700 text-white rounded-full transition-transform active:scale-95 shadow-md"><Send size={15} /></button>
          </form>
        </div>

        {/* Insights Button for Owner */}
        {isOwner && (
          <div className="absolute top-20 left-4 z-30">
            <button onClick={() => setShowInsights(true)} className="flex items-center gap-1.5 bg-black/70 backdrop-blur-md text-white text-xs font-bold px-4 py-2 rounded-full border border-white/15 shadow-xl hover:bg-black transition">
              <Eye size={15} className="text-red-500" />
              <span>{story.viewedBy?.length || 0} visualizações</span>
            </button>
          </div>
        )}

        {/* Insights & Analytics Modal */}
        {showInsights && (
          <div className="absolute inset-0 bg-black/95 backdrop-blur-2xl z-[3000] flex flex-col p-6 animate-fade-in text-white">
            <div className="flex items-center justify-between pb-4 border-b border-white/10 pt-8">
              <h3 className="font-black text-sm flex items-center gap-2"><Eye size={18} className="text-red-500" /> Estatísticas do Story</h3>
              <button onClick={() => setShowInsights(false)} className="p-2.5 bg-white/10 rounded-full hover:bg-white/20"><X size={18} /></button>
            </div>
            <div className="flex-1 overflow-y-auto py-6 space-y-4">
              <div className="p-4 rounded-2xl bg-zinc-900 border border-white/10 flex items-center justify-between">
                <div>
                  <p className="text-xs text-zinc-400">Total de visualizações</p>
                  <p className="text-2xl font-black text-white">{story.viewedBy?.length || 0}</p>
                </div>
                <div className="p-3 bg-red-600/20 text-red-500 rounded-xl"><Eye size={24} /></div>
              </div>

              {story.reactions && story.reactions.length > 0 && (
                <div>
                  <h4 className="text-xs font-bold text-zinc-400 mb-3">Reações recebidas ({story.reactions.length})</h4>
                  <div className="flex flex-wrap gap-2">
                    {story.reactions.map((r, i) => (
                      <span key={i} className="bg-zinc-900 border border-white/10 px-3.5 py-1.5 rounded-full text-sm">Utilizador: {r.emoji}</span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

      </div>
    </div>
  );
};