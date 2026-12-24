// GroupHeader.tsx — Bazar TV Group Header Component
import React from 'react';
import { ArrowLeft, Phone, Video, Users, MoreVertical, Sparkles } from 'lucide-react';
import { Group } from './GroupChatModal';

interface GroupHeaderProps {
  liveGroup: Group;
  onBack: () => void;
  isDay: boolean;
  onOpenStoryViewer: () => void;
  onOpenStoryPublisher: () => void;
  onStartCall: (type: 'audio' | 'video') => void;
  onOpenMembers: () => void;
  onToggleMoreMenu: () => void;
  isMoreOpen: boolean;
  onOpenPublisherFromMenu: () => void;
  onLeaveGroup: () => void;
}

export const GroupHeader: React.FC<GroupHeaderProps> = ({
  liveGroup,
  onBack,
  isDay,
  onOpenStoryViewer,
  onOpenStoryPublisher,
  onStartCall,
  onOpenMembers,
  onToggleMoreMenu,
  isMoreOpen,
  onOpenPublisherFromMenu,
  onLeaveGroup,
}) => {
  const borderClass = isDay ? 'border-zinc-200' : 'border-zinc-800';
  const modalBgClass = isDay ? 'bg-white text-black' : 'bg-[#0b0b0b] text-white';
  const mutedClass = isDay ? 'text-zinc-500' : 'text-zinc-400';

  return (
    <header
      className={`shrink-0 border-b ${borderClass} ${isDay ? 'bg-white/95' : 'bg-[#090909]/95'} backdrop-blur-xl relative z-20`}
      style={{ paddingTop: 'max(env(safe-area-inset-top), 0px)' }}
    >
      <div className="px-4 py-3 flex items-center gap-3">
        <button onClick={onBack} className={`p-2 rounded-full ${isDay ? 'bg-zinc-100 hover:bg-zinc-200' : 'bg-zinc-900 hover:bg-zinc-850'}`}>
          <ArrowLeft size={18} />
        </button>

        <button
          onClick={() => liveGroup.groupStory ? onOpenStoryViewer() : onOpenStoryPublisher()}
          className="relative shrink-0 cursor-pointer active:scale-95 transition-transform"
          title={liveGroup.groupStory ? 'Ver Story do grupo' : 'Adicionar Story'}
        >
          <img
            src={liveGroup.avatarUrl || `https://ui-avatars.com/api/?name=${encodeURIComponent(liveGroup.name)}&background=111827&color=fff`}
            alt=""
            className={`w-11 h-11 rounded-2xl object-cover border-2 ${liveGroup.groupStory ? 'border-red-500 ring-2 ring-red-500/20 animate-pulse' : isDay ? 'border-zinc-200' : 'border-zinc-800'}`}
          />
          <span className="absolute -right-1 -bottom-1 w-5 h-5 rounded-full bg-red-600 text-white flex items-center justify-center border-2 border-black text-[10px] font-bold">
            +
          </span>
        </button>

        <div className="min-w-0 flex-1">
          <h1 className="font-black text-sm truncate">{liveGroup.name}</h1>
          <p className={`text-[10px] ${mutedClass}`}>
            {liveGroup.memberCount || liveGroup.members?.length || 0} membros
            {liveGroup.category ? ` · ${liveGroup.category}` : ''}
          </p>
        </div>

        <div className="flex items-center gap-1">
          <button onClick={() => onStartCall('audio')} className={`p-2.5 rounded-full ${isDay ? 'hover:bg-zinc-100' : 'hover:bg-zinc-900'}`} title="Chamada de voz">
            <Phone size={17} />
          </button>
          <button onClick={() => onStartCall('video')} className={`p-2.5 rounded-full ${isDay ? 'hover:bg-zinc-100' : 'hover:bg-zinc-900'}`} title="Chamada de vídeo">
            <Video size={18} />
          </button>
          <button onClick={onOpenMembers} className={`p-2.5 rounded-full ${isDay ? 'hover:bg-zinc-100' : 'hover:bg-zinc-900'}`} title="Membros">
            <Users size={18} />
          </button>
          <button onClick={onToggleMoreMenu} className={`p-2.5 rounded-full ${isDay ? 'hover:bg-zinc-100' : 'hover:bg-zinc-900'}`}>
            <MoreVertical size={18} />
          </button>
        </div>
      </div>

      {liveGroup.groupStory && (
        <button
          onClick={onOpenStoryViewer}
          className={`mx-4 mb-3 rounded-2xl p-2.5 flex items-center gap-3 text-left w-[calc(100%-2rem)] ${isDay ? 'bg-red-50 hover:bg-red-100' : 'bg-red-950/20 hover:bg-red-950/40'} transition-colors`}
        >
          <Sparkles size={16} className="text-red-500 shrink-0" />
          <div className="min-w-0 flex-1">
            <p className="text-[10px] font-black truncate">Story de {liveGroup.groupStory.senderName}</p>
            <p className={`text-[9px] truncate ${mutedClass}`}>{liveGroup.groupStory.caption || 'Mídia partilhada no grupo'}</p>
          </div>
          <span className="text-xs font-bold text-red-500">Ver →</span>
        </button>
      )}

      {isMoreOpen && (
        <div className={`absolute right-4 top-16 w-56 rounded-2xl border p-2 shadow-2xl z-50 ${modalBgClass} ${borderClass} animate-fade-in`}>
          <button onClick={onOpenPublisherFromMenu} className="w-full flex items-center gap-3 p-3 rounded-xl hover:bg-zinc-500/10 text-left font-bold text-xs">
            <Sparkles size={16} className="text-red-500" /> Publicar Story do grupo
          </button>
          <button onClick={onOpenMembers} className="w-full flex items-center gap-3 p-3 rounded-xl hover:bg-zinc-500/10 text-left font-bold text-xs">
            <Users size={16} /> Ver lista de membros
          </button>
          <button onClick={() => onStartCall('video')} className="w-full flex items-center gap-3 p-3 rounded-xl hover:bg-zinc-500/10 text-left font-bold text-xs">
            <Video size={16} /> Sala de vídeo em direto
          </button>
          <div className={`w-full h-px my-1 ${isDay ? 'bg-zinc-200' : 'bg-zinc-800'}`} />
          <button onClick={onLeaveGroup} className="w-full flex items-center gap-3 p-3 rounded-xl hover:bg-red-500/10 text-left font-bold text-xs text-red-500">
            Sair do grupo
          </button>
        </div>
      )}
    </header>
  );
};