// src/modules/content/ContentModal.tsx
import React, { useEffect } from "react";
import { X, Play, Eye, ThumbsUp, User } from "lucide-react";
import { Content } from "./content.types";

interface Props {
  open: boolean;
  onClose: () => void;
  content: Content | null;
  onPlay?: (content: Content) => void;
}

export default function ContentModal({ open, onClose, content, onPlay }: Props) {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    if (open) {
      window.addEventListener('keydown', handleKeyDown);
    }
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!open || !content) return null;

  return (
    <div 
      className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div 
        className="bg-[#121214] border border-white/10 rounded-3xl w-full max-w-3xl overflow-hidden shadow-2xl relative"
        onClick={(e) => e.stopPropagation()}
      >
        {/* BANNER */}
        <div
          className="h-64 sm:h-80 bg-cover bg-center relative"
          style={{ backgroundImage: `url(${content.banner || 'https://via.placeholder.com/800x400'})` }}
        >
          <div className="absolute inset-0 bg-gradient-to-t from-[#121214] via-transparent to-black/40" />
          <button
            onClick={onClose}
            className="absolute top-4 right-4 bg-black/60 hover:bg-black/80 text-white p-2.5 rounded-full backdrop-blur-md transition-colors cursor-pointer"
            title="Fechar"
          >
            <X size={20} />
          </button>
        </div>

        {/* BODY */}
        <div className="p-6 sm:p-8 space-y-5 -mt-6 relative z-10">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[10px] font-black uppercase tracking-widest px-3 py-1 rounded-full bg-red-600/20 text-red-500 border border-red-500/30">
              {content.category}
            </span>
            {content.authorName && (
              <span className="flex items-center gap-1 text-xs text-zinc-400 bg-white/5 px-3 py-1 rounded-full border border-white/10">
                <User size={12} /> {content.authorName}
              </span>
            )}
          </div>

          <h2 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
            {content.title}
          </h2>

          <p className="text-zinc-400 text-sm leading-relaxed max-w-prose">
            {content.description}
          </p>

          {/* Métricas sociais opcionais */}
          {(content.viewsCount !== undefined || content.likesCount !== undefined) && (
            <div className="flex items-center gap-6 text-xs text-zinc-500 font-mono pt-2">
              {content.viewsCount !== undefined && (
                <span className="flex items-center gap-1.5">
                  <Eye size={14} className="text-zinc-400" /> {content.viewsCount} visualizações
                </span>
              )}
              {content.likesCount !== undefined && (
                <span className="flex items-center gap-1.5">
                  <ThumbsUp size={14} className="text-zinc-400" /> {content.likesCount} gostos
                </span>
              )}
            </div>
          )}

          {content.videoUrl && (
            <div className="pt-4 flex gap-3">
              <button 
                onClick={() => {
                  if (onPlay) onPlay(content);
                  onClose();
                }}
                className="flex items-center justify-center gap-2 bg-red-600 hover:bg-red-700 px-6 py-3 rounded-2xl text-white font-bold text-xs uppercase tracking-wider transition-all shadow-[0_0_20px_rgba(220,38,38,0.4)] cursor-pointer"
              >
                <Play size={16} fill="white" />
                Assistir Conteúdo
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}