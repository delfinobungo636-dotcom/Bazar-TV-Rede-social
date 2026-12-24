// ============================================================================
// ClipShareModal.tsx — Componente Isolado de Partilha (Ultra-Leve / Zero-Buffer Edition)
// ============================================================================

import React, { useState, memo } from 'react';
import { 
  Flag, Download, PlusCircle, Clock, Maximize, Type, Cast, 
  Link2, ChevronDown, Repeat, X, Loader2, Share2, MessageSquare, Sparkles 
} from 'lucide-react';
import { db } from '../../../shared/services/firebase';
import { collection, addDoc, serverTimestamp } from 'firebase/firestore';

interface ShareModalProps {
  isOpen: boolean;
  onClose: () => void;
  clip: any;
  currentUserId?: string;
  onDownload: (clip: any) => void;
  isDownloading: boolean;
  downloadProgress: number;
  onCopyLink: (clip: any) => void;
  onNativeShare: (clip: any) => void;
  onShowToast?: (msg: string) => void;
  friendsList?: Array<{ id: string; name: string; profileImage?: string; avatar?: string }>;
}

export const ClipShareModal: React.FC<ShareModalProps> = memo(({
  isOpen, onClose, clip, currentUserId, onDownload, isDownloading, downloadProgress, onCopyLink, onNativeShare, onShowToast, friendsList = []
}) => {
  const [sendingFriendId, setSendingFriendId] = useState<string | null>(null);

  if (!isOpen || !clip) return null;

  const triggerToast = (msg: string) => {
    if (onShowToast) onShowToast(msg);
  };

  const handleSendToFriend = async (friend: { id: string; name: string }) => {
    if (!currentUserId || !clip) {
      triggerToast("Inicie sessão para enviar mensagens.");
      return;
    }
    setSendingFriendId(friend.id);
    try {
      const chatRoomId = [currentUserId, friend.id].sort().join('_');
      await addDoc(collection(db, `chats/${chatRoomId}/messages`), {
        senderId: currentUserId,
        text: `Partilhou um corte contigo: ${clip.title || 'Ver vídeo'} - ${clip.videoUrl}`,
        clipId: clip.id,
        clipUrl: clip.videoUrl,
        createdAt: serverTimestamp(),
        read: false
      });
      triggerToast(`Corte enviado para ${friend.name} com sucesso!`);
    } catch (error) {
      console.error("Erro ao enviar mensagem:", error);
      triggerToast("Erro ao enviar corte por mensagem.");
    } finally {
      setSendingFriendId(null);
    }
  };

  return (
    <div 
      className="fixed inset-0 z-[300] bg-black/75 backdrop-blur-xs flex items-end justify-center pointer-events-auto transition-all will-change-transform"
      onClick={() => !isDownloading && onClose()}
    >
      <div 
        className="bg-white text-zinc-900 w-full max-w-md rounded-t-[32px] flex flex-col overflow-hidden shadow-2xl animate-slide-up will-change-transform"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Barra de fecho */}
        <div className="flex items-center justify-between px-4 pt-3 pb-2 relative border-b border-zinc-100">
          <div className="w-12 h-1.5 bg-zinc-300 rounded-full mx-auto absolute left-1/2 -translate-x-1/2" />
          <span className="text-xs font-black tracking-wider uppercase text-zinc-400 mx-auto pt-1 flex items-center gap-1">
            <Sparkles size={12} className="text-red-500" /> Partilhar com Vinheta
          </span>
          <button disabled={isDownloading} onClick={onClose} className="p-2 bg-zinc-100 rounded-full text-zinc-600 hover:bg-zinc-200 active:scale-95 transition-transform absolute right-4 cursor-pointer">
            <X size={16} />
          </button>
        </div>

        <div className="overflow-y-auto max-h-[82vh] pb-8 custom-scrollbar">
          
          {/* 1. LINHA DE AÇÕES */}
          <div className="flex gap-4 overflow-x-auto px-4 py-4 scrollbar-none snap-x">
            <ActionBtn icon={<Flag size={20}/>} label="Denunciar" onClick={() => { triggerToast("Conteúdo reportado."); onClose(); }} />
            
            <button 
              disabled={isDownloading || !clip.videoUrl} 
              onClick={() => onDownload(clip)}
              className="flex flex-col items-center min-w-[72px] gap-2 snap-start group disabled:opacity-70 cursor-pointer"
            >
              <div className="w-14 h-14 bg-zinc-100 rounded-full flex items-center justify-center text-zinc-900 group-active:scale-95 transition-transform relative overflow-hidden shadow-sm border border-zinc-200/60">
                {isDownloading ? (
                  <div className="flex flex-col items-center justify-center inset-0 absolute bg-zinc-900/95 text-white">
                    <Loader2 size={18} className="animate-spin text-red-500 mb-0.5" />
                    <span className="text-[9px] font-black tracking-tighter text-red-400">{downloadProgress.toFixed(0)}%</span>
                  </div>
                ) : <Download size={20} className="text-red-600" />}
              </div>
              <span className="text-[11px] font-bold text-zinc-700 text-center leading-tight">
                {isDownloading ? 'A gerar...' : 'Transferir'}
              </span>
            </button>

            <ActionBtn icon={<PlusCircle size={20}/>} label="Story" onClick={() => { triggerToast("Atalho de Story ativado."); onClose(); }} />
            <ActionBtn icon={<Clock size={20}/>} label="Velocidade" onClick={() => { triggerToast("Velocidade 1.0x"); }} />
            <ActionBtn icon={<Maximize size={20}/>} label="Ecrã Cheio" onClick={() => { triggerToast("Modo imersivo ativo"); }} />
            <ActionBtn icon={<Type size={20}/>} label="Legendas" onClick={() => { triggerToast("Legendas carregadas"); }} />
            <ActionBtn icon={<Cast size={20}/>} label="Projetar" onClick={() => { triggerToast("A procurar ecrãs..."); }} />
          </div>

          {/* 2. REDES SOCIAIS */}
          <div className="flex items-center px-4 py-3 border-t border-zinc-100 bg-zinc-50/50">
            <span className="text-[13px] font-black text-zinc-800 mr-4 whitespace-nowrap">Apps externas</span>
            <div className="flex gap-3 overflow-x-auto scrollbar-none flex-1 items-center">
              <SocialBtn 
                color="bg-[#25D366]" 
                label="WhatsApp" 
                icon="W" 
                onClick={() => {
                  const text = encodeURIComponent(`Vê este corte incrível na Bazar Social: ${clip.videoUrl}`);
                  window.open(`https://api.whatsapp.com/send?text=${text}`, '_blank');
                }} 
              />
              <button 
                onClick={() => onCopyLink(clip)} 
                className="w-10 h-10 rounded-full bg-blue-600 flex items-center justify-center text-white flex-shrink-0 active:scale-95 shadow-sm transition-transform cursor-pointer" 
                title="Copiar Link"
              >
                <Link2 size={18} />
              </button>
              <SocialBtn 
                color="bg-[#1877F2]" 
                label="Facebook" 
                icon="F" 
                onClick={() => {
                  window.open(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(clip.videoUrl)}`, '_blank');
                }} 
              />
              <button 
                onClick={() => onNativeShare(clip)} 
                className="w-10 h-10 rounded-full bg-zinc-200 flex items-center justify-center text-zinc-700 flex-shrink-0 active:scale-95 transition-transform cursor-pointer" 
                title="Mais opções"
              >
                <Share2 size={18} />
              </button>
            </div>
          </div>

          <div className="w-full h-2 bg-zinc-100" />

          {/* 3. AMIGOS & CHAT */}
          <div className="px-4 py-3">
            <button 
              onClick={() => { triggerToast("Corte republicado no teu perfil!"); onClose(); }}
              className="w-full flex items-center justify-between py-3 px-2 active:bg-zinc-100 rounded-2xl transition-colors group cursor-pointer"
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-amber-500 flex items-center justify-center text-white shadow-md group-hover:scale-105 transition-transform">
                  <Repeat size={18} />
                </div>
                <div className="text-left">
                  <p className="font-black text-sm text-zinc-900">Republicar na Bazar Social</p>
                  <p className="text-[11px] text-zinc-500 font-medium">Partilhar instantaneamente no feed</p>
                </div>
              </div>
              <ChevronDown size={18} className="text-zinc-400 -rotate-90" />
            </button>

            <div className="space-y-1.5 mt-3">
              <p className="text-[11px] font-black uppercase text-zinc-400 tracking-wider mb-2 px-1">Enviar via Chat</p>
              
              {friendsList.length === 0 ? (
                <p className="text-xs text-zinc-400 py-4 text-center">Nenhum amigo conectado no momento.</p>
              ) : (
                friendsList.map(friend => {
                  const avatarImg = friend.profileImage || friend.avatar || 'https://ui-avatars.com/api/?name=Utilizador&background=random';
                  const isSending = sendingFriendId === friend.id;

                  return (
                    <div key={friend.id} className="w-full flex items-center justify-between py-2 px-2 hover:bg-zinc-50 rounded-2xl transition-colors">
                      <div className="flex items-center gap-3">
                        <img src={avatarImg} alt={friend.name} className="w-11 h-11 rounded-full object-cover border border-zinc-200 shadow-sm" loading="lazy" />
                        <span className="font-bold text-xs text-zinc-900">{friend.name}</span>
                      </div>
                      <button 
                        disabled={isSending}
                        onClick={() => handleSendToFriend(friend)} 
                        className="bg-[#FF2459] hover:bg-[#E01E4D] text-white text-xs font-black px-5 py-2 rounded-full transition-all active:scale-95 shadow-sm cursor-pointer disabled:opacity-50 flex items-center gap-1.5"
                      >
                        {isSending ? <Loader2 size={13} className="animate-spin" /> : <MessageSquare size={13} />}
                        <span>{isSending ? 'A enviar...' : 'Enviar'}</span>
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </div>

        </div>
      </div>
    </div>
  );
});

const ActionBtn = memo(({ icon, label, onClick }: { icon: React.ReactNode, label: string, onClick?: () => void }) => (
  <button onClick={onClick} className="flex flex-col items-center min-w-[72px] gap-2 snap-start group cursor-pointer">
    <div className="w-14 h-14 bg-zinc-100 rounded-full flex items-center justify-center text-zinc-800 group-active:scale-95 transition-transform shadow-sm border border-zinc-200/60">
      {icon}
    </div>
    <span className="text-[11px] font-bold text-zinc-700 text-center leading-tight line-clamp-2 px-1">{label}</span>
  </button>
));

const SocialBtn = memo(({ color, icon, label, onClick }: { color: string, icon: string, label: string, onClick: () => void }) => (
  <button onClick={onClick} className={`w-10 h-10 rounded-full ${color} flex items-center justify-center text-white font-black text-sm flex-shrink-0 active:scale-95 shadow-sm transition-transform cursor-pointer`} title={label}>
    {icon}
  </button>
));