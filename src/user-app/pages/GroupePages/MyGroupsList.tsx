// components/MyGroupsList.tsx
import React, { useMemo } from 'react';
import { MessageCircle, Users } from 'lucide-react';
import { GroupDoc } from '../GroupePages/GroupsHubModal';

interface MyGroupsListProps {
  groups: GroupDoc[];
  search: string;
  category: string;
  isDay: boolean;
  showToast: (msg: string) => void;
  onOpenGroup: (group: GroupDoc) => void;
}

const avatarFallback = (name?: string) =>
  `https://ui-avatars.com/api/?name=${encodeURIComponent(name || 'B')}&background=111827&color=fff&bold=true`;

export const MyGroupsList: React.FC<MyGroupsListProps> = ({
  groups,
  search,
  category,
  isDay,
  onOpenGroup,
}) => {
  const panel = isDay ? 'bg-white border-zinc-200' : 'bg-[#101010] border-zinc-800';
  const muted = isDay ? 'text-zinc-500' : 'text-zinc-400';

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return groups.filter((g) => {
      const matchesText = !term || (g.name || '').toLowerCase().includes(term);
      const matchesCategory = category === 'Todos' || (g.category || 'Geral') === category;
      return matchesText && matchesCategory;
    });
  }, [groups, search, category]);

  if (filtered.length === 0) {
    return (
      <div className="min-h-[45vh] flex flex-col items-center justify-center text-center">
        <Users size={42} className="text-red-500 mb-3" />
        <h2 className="font-black text-sm">Não fazes parte de nenhum grupo</h2>
        <p className={`text-xs ${muted} mt-1`}>Explora a aba 'Todos os grupos' para entrar em comunidades.</p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
      {filtered.map((group) => (
        <article key={group.id} className={`rounded-3xl border overflow-hidden ${panel}`}>
          <div className="h-28 relative bg-gradient-to-br from-red-600/25 to-blue-600/20 p-3 flex items-end">
            <div className="absolute inset-0 bg-gradient-to-t from-black/80 to-transparent pointer-events-none" />
            <div className="flex items-end gap-3 z-10">
              <img src={group.avatarUrl || avatarFallback(group.name)} alt="" className="w-14 h-14 rounded-full object-cover border-2 border-white shadow-lg" />
              <div className="text-white">
                <h3 className="font-black text-sm">{group.name}</h3>
                <p className="text-[10px] text-white/80">{group.memberCount || group.members?.length || 0} membros</p>
              </div>
            </div>
          </div>
          <div className="p-3 space-y-3">
            <p className={`text-[10px] ${muted} line-clamp-2 min-h-[30px]`}>{group.description || 'O teu grupo no Bazar Social.'}</p>
            <button onClick={() => onOpenGroup(group)} className="w-full py-2.5 rounded-xl bg-red-600 text-white text-[10px] font-black flex items-center justify-center gap-1.5">
              <MessageCircle size={14} /> Abrir Conversa
            </button>
          </div>
        </article>
      ))}
    </div>
  );
};