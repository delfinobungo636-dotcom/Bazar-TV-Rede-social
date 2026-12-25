// components/AllGroupsList.tsx
import React, { useMemo } from 'react';
import { MessageCircle, Users, Check, Camera, PlayCircle } from 'lucide-react';
import { GroupDoc } from '../GroupePages/GroupsHubModal';
import { db } from '../../../shared/services/firebase';
import { doc, setDoc, updateDoc, serverTimestamp, increment } from 'firebase/firestore';

interface AllGroupsListProps {
  groups: GroupDoc[];
  joinedIds: Set<string>;
  joinRequestIds: string[];
  search: string;
  category: string;
  isDay: boolean;
  myUid: string;
  myName: string;
  myAvatar?: string;
  showToast: (msg: string) => void;
  onOpenGroup: (group: GroupDoc) => void;
}

const avatarFallback = (name?: string) =>
  `https://ui-avatars.com/api/?name=${encodeURIComponent(name || 'B')}&background=111827&color=fff&bold=true`;

export const AllGroupsList: React.FC<AllGroupsListProps> = ({
  groups,
  joinedIds,
  joinRequestIds,
  search,
  category,
  isDay,
  myUid,
  myName,
  myAvatar,
  showToast,
  onOpenGroup,
}) => {
  const panel = isDay ? 'bg-white border-zinc-200' : 'bg-[#101010] border-zinc-800';
  const muted = isDay ? 'text-zinc-500' : 'text-zinc-400';

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return groups.filter((g) => {
      const matchesText = !term || (g.name || '').toLowerCase().includes(term) || (g.description || '').toLowerCase().includes(term);
      const matchesCategory = category === 'Todos' || (g.category || 'Geral') === category;
      return matchesText && matchesCategory;
    });
  }, [groups, search, category]);

  const requestJoin = async (group: GroupDoc) => {
    if (!myUid || joinedIds.has(group.id)) {
      if (joinedIds.has(group.id)) onOpenGroup(group);
      return;
    }

    try {
      if (group.joinPolicy === 'open') {
        await updateDoc(doc(db, 'groups', group.id), {
          members: Array.from(new Set([...(group.members || []), myUid])),
          memberCount: increment(1),
          updatedAt: serverTimestamp(),
        });
        onOpenGroup({ ...group, members: [...(group.members || []), myUid] });
        showToast('Entraste no grupo.');
        return;
      }

      await setDoc(doc(db, `groups/${group.id}/joinRequests/${myUid}`), {
        uid: myUid,
        name: myName,
        avatar: myAvatar || '',
        groupId: group.id,
        status: 'pending',
        createdAt: serverTimestamp(),
      }, { merge: true });

      showToast('Pedido de entrada enviado!');
    } catch (e) {
      showToast('Erro ao enviar pedido.');
    }
  };

  if (filtered.length === 0) {
    return (
      <div className="min-h-[45vh] flex flex-col items-center justify-center text-center">
        <Users size={42} className="text-red-500 mb-3" />
        <h2 className="font-black text-sm">Nenhum grupo encontrado</h2>
        <p className={`text-xs ${muted} mt-1`}>Cria uma comunidade ou muda a pesquisa.</p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
      {filtered.map((group) => {
        const isMember = joinedIds.has(group.id);
        const requested = joinRequestIds.includes(group.id);
        const hasStory = !!group.groupStory?.mediaUrl;

        return (
          <article key={group.id} className={`rounded-3xl border overflow-hidden ${panel}`}>
            <div className="h-28 relative bg-gradient-to-br from-red-600/25 via-purple-600/15 to-blue-600/20 block w-full text-left cursor-pointer" onClick={() => isMember ? onOpenGroup(group) : undefined}>
              {hasStory && (
                group.groupStory!.mediaType === 'video'
                  ? <video src={group.groupStory!.mediaUrl} muted loop autoPlay playsInline className="absolute inset-0 w-full h-full object-cover opacity-70" />
                  : <img src={group.groupStory!.mediaUrl} alt="" className="absolute inset-0 w-full h-full object-cover opacity-70" />
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-black/80 to-transparent pointer-events-none" />
              
              <div className="absolute bottom-3 left-3 flex items-end gap-3 z-10">
                <div className={`w-14 h-14 rounded-full p-[2px] ${hasStory ? 'bg-gradient-to-tr from-red-500 via-fuchsia-500 to-orange-400' : 'bg-transparent'}`}>
                  <span className="w-full h-full rounded-full block p-[2px] bg-white relative">
                    <img src={group.avatarUrl || avatarFallback(group.name)} alt="" className="w-full h-full rounded-full object-cover shadow-lg" />
                    {hasStory && (
                      <span className="absolute inset-0 flex items-center justify-center bg-black/30 rounded-full">
                        <PlayCircle size={20} className="text-white" />
                      </span>
                    )}
                  </span>
                </div>
                
                <div className="text-white">
                  <h3 className="font-black text-sm drop-shadow-md">{group.name || 'Comunidade'}</h3>
                  <p className="text-[10px] text-white/90 drop-shadow-md">{group.memberCount || group.members?.length || 0} membros</p>
                </div>
              </div>
            </div>

            <div className="p-3 space-y-3">
              <div>
                <p className={`text-[10px] ${muted} line-clamp-2 min-h-[30px]`}>{group.description || 'Comunidade Bazar Social.'}</p>
                <div className="flex items-center gap-2 mt-2">
                  <span className="text-[9px] font-bold px-2 py-1 rounded-full bg-red-600/10 text-red-500">{group.category || 'Geral'}</span>
                  <span className={`text-[9px] ${muted}`}>{group.visibility === 'private' ? 'Privado' : 'Público'}</span>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <button
                  onClick={() => isMember ? onOpenGroup(group) : requestJoin(group)}
                  disabled={requested && !isMember}
                  className={`col-span-2 py-2.5 rounded-xl text-[10px] font-black flex items-center justify-center gap-1 transition ${
                    isMember ? 'bg-red-600 text-white' : requested ? 'bg-zinc-500/20 text-zinc-500' : 'bg-zinc-800 text-white hover:bg-zinc-700'
                  }`}
                >
                  {isMember ? <><MessageCircle size={14} /> Abrir conversa</> :
                   requested ? <><Check size={14} /> Pedido em análise</> :
                   <><Users size={14} /> {group.joinPolicy === 'open' ? 'Entrar Agora' : 'Pedir entrada'}</>}
                </button>
                
                <button
                  onClick={() => isMember ? onOpenGroup(group) : showToast('Entra no grupo para interagir.')}
                  className={`rounded-xl border flex items-center justify-center transition ${isDay ? 'border-zinc-200' : 'border-zinc-800'} ${muted}`}
                  title="Ver grupo"
                >
                  <Camera size={15} />
                </button>
              </div>
            </div>
          </article>
        );
      })}
    </div>
  );
};