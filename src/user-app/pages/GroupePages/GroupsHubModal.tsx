// GroupsHubModal.tsx — Bazar TV Community Hub Orchestrator (Fully Connected Edition)
import React, { useEffect, useMemo, useState } from 'react';
import { collection, onSnapshot, query, limit, where, collectionGroup } from 'firebase/firestore';
import { ArrowLeft, Plus, Search, X } from 'lucide-react';
import { db } from '../../../shared/services/firebase';
import { GroupChatModal, Group } from './GroupChatModal';

// Sub-componentes oficiais da tua árvore de pastas
import { AllGroupsList } from './AllGroupsList';
import { MyGroupsList } from './MyGroupsList';
import { JoinRequests } from './JoinRequestsList';
import { CreateGroupModal } from './CreateGroupModal';

export interface GroupsHubUser {
  id: string;
  name?: string;
  profileImage?: string;
}

interface GroupsHubModalProps {
  isOpen: boolean;
  onClose: () => void;
  myUid: string;
  myName: string;
  myAvatar?: string;
  isDay: boolean;
  showToast: (message: string) => void;
  onOpenDirectMessage?: (member: GroupsHubUser) => void;
}

type GroupTab = 'discover' | 'mine' | 'requests';

export interface GroupDoc extends Group {
  visibility?: 'public' | 'private';
  joinPolicy?: 'open' | 'request';
  description?: string;
  category?: string;
  memberCount?: number;
  createdBy?: string;
  createdAt?: any;
  updatedAt?: any;
}

export const FALLBACK_CATEGORIES = ['Geral', 'Futebol', 'Filmes', 'Novelas', 'Música', 'Criadores', 'Tecnologia', 'Angola'];

export const GroupsHubModal: React.FC<GroupsHubModalProps> = ({
  isOpen,
  onClose,
  myUid,
  myName,
  myAvatar,
  isDay,
  showToast,
  onOpenDirectMessage,
}) => {
  const [tab, setTab] = useState<GroupTab>('discover');
  const [groups, setGroups] = useState<GroupDoc[]>([]);
  const [myGroups, setMyGroups] = useState<GroupDoc[]>([]);
  const [joinRequestIds, setJoinRequestIds] = useState<string[]>([]);
  
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('Todos');
  const [selectedGroup, setSelectedGroup] = useState<Group | null>(null);
  const [createOpen, setCreateOpen] = useState(false);

  const shell = isDay ? 'bg-[#f6f7f9] text-zinc-950' : 'bg-[#050505] text-white';
  const panel = isDay ? 'bg-white border-zinc-200' : 'bg-[#101010] border-zinc-800';
  const muted = isDay ? 'text-zinc-500' : 'text-zinc-400';

  useEffect(() => {
    if (!isOpen || !myUid) return;
    const q = query(collection(db, 'groups'), limit(150));
    return onSnapshot(q, (snap) => {
      const fetched = snap.docs.map((d) => ({ id: d.id, ...d.data() })) as GroupDoc[];
      setGroups(fetched);
    });
  }, [isOpen, myUid]);

  useEffect(() => {
    if (!isOpen || !myUid) return;
    const q = query(collection(db, 'groups'), where('members', 'array-contains', myUid));
    return onSnapshot(q, (snap) => {
      setMyGroups(snap.docs.map((d) => ({ id: d.id, ...d.data() })) as GroupDoc[]);
    });
  }, [isOpen, myUid]);

  useEffect(() => {
    if (!isOpen || !myUid) return;
    const q = query(collectionGroup(db, 'joinRequests'), where('uid', '==', myUid), where('status', '==', 'pending'));
    return onSnapshot(q, (snap) => {
      const pendingIds = snap.docs.map(d => d.data().groupId);
      setJoinRequestIds([...new Set(pendingIds)]);
    });
  }, [isOpen, myUid]);

  const joinedIds = useMemo(() => new Set(myGroups.map((g) => g.id)), [myGroups]);

  if (!isOpen) return null;

  if (selectedGroup) {
    return (
      <div className={`fixed inset-0 z-[850] ${shell}`}>
        <GroupChatModal
          group={selectedGroup}
          onBack={() => setSelectedGroup(null)}
          myUid={myUid}
          myName={myName}
          myAvatar={myAvatar}
          isDay={isDay}
          showToast={showToast}
          onOpenDirectMessage={(member) => onOpenDirectMessage?.(member)}
        />
      </div>
    );
  }

  return (
    <div className={`fixed inset-0 z-[840] ${shell} flex flex-col`}>
      <header className={`shrink-0 border-b ${isDay ? 'bg-white/95 border-zinc-200' : 'bg-[#070707]/95 border-zinc-800'} backdrop-blur-xl`} style={{ paddingTop: 'max(env(safe-area-inset-top), 0px)' }}>
        <div className="px-4 pt-4 pb-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button onClick={onClose} className={`p-2 rounded-full shrink-0 ${isDay ? 'bg-zinc-100' : 'bg-zinc-900'}`}>
              <ArrowLeft size={19} />
            </button>
            <div className="min-w-0">
              <h1 className="font-black text-lg tracking-tight">Grupos</h1>
              <p className={`text-[10px] ${muted}`}>Comunidades do Bazar TV</p>
            </div>
          </div>
          <button onClick={() => setCreateOpen(true)} className="w-10 h-10 rounded-full bg-red-600 text-white flex items-center justify-center shadow-lg active:scale-95">
            <Plus size={21} />
          </button>
        </div>

        <div className="px-4 pb-3">
          <div className={`h-11 rounded-2xl border flex items-center gap-2 px-3 ${panel}`}>
            <Search size={17} className={muted} />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Pesquisar comunidades..." className="flex-1 bg-transparent outline-none text-xs" />
            {search && <button onClick={() => setSearch('')} className={muted}><X size={15} /></button>}
          </div>
        </div>

        <div className="px-4 pb-2 overflow-x-auto no-scrollbar">
          <div className="flex gap-2 min-w-max">
            {([['discover', 'Todos os grupos'], ['mine', 'Os meus grupos'], ['requests', 'Pedidos']] as [GroupTab, string][]).map(([value, label]) => (
              <button
                key={value}
                onClick={() => setTab(value)}
                className={`px-4 py-2 rounded-full text-[11px] font-black transition ${
                  tab === value ? 'bg-red-600 text-white shadow' : isDay ? 'bg-zinc-100 text-zinc-600' : 'bg-zinc-900 text-zinc-300'
                }`}
              >
                {label}
                {value === 'requests' && joinRequestIds.length > 0 && (
                  <span className="ml-1.5 px-1.5 py-0.5 rounded-full bg-white/20 text-white text-[9px]">{joinRequestIds.length}</span>
                )}
              </button>
            ))}
          </div>
        </div>

        <div className="px-4 pb-3 overflow-x-auto no-scrollbar">
          <div className="flex gap-2 min-w-max">
            {['Todos', ...FALLBACK_CATEGORIES].map((item) => (
              <button
                key={item}
                onClick={() => setCategory(item)}
                className={`px-3 py-1.5 rounded-full text-[10px] font-bold border ${
                  category === item ? 'border-red-600 text-red-500 bg-red-600/10' : isDay ? 'border-zinc-200 text-zinc-500' : 'border-zinc-800 text-zinc-400'
                }`}
              >
                {item}
              </button>
            ))}
          </div>
        </div>
      </header>

      <main className="flex-1 overflow-y-auto p-4">
        <div className="max-w-5xl mx-auto">
          {tab === 'discover' && (
            <AllGroupsList
              groups={groups}
              joinedIds={joinedIds}
              joinRequestIds={joinRequestIds}
              search={search}
              category={category}
              isDay={isDay}
              myUid={myUid}
              myName={myName}
              myAvatar={myAvatar}
              showToast={showToast}
              onOpenGroup={(g) => setSelectedGroup(g)}
            />
          )}

          {tab === 'mine' && (
            <MyGroupsList
              groups={myGroups}
              search={search}
              category={category}
              isDay={isDay}
              showToast={showToast}
              onOpenGroup={(g) => setSelectedGroup(g)}
            />
          )}

          {tab === 'requests' && (
  <JoinRequests
    groups={groups}
    myUid={myUid}
    isDay={isDay}
    showToast={showToast}
  />
)}
        </div>
      </main>

      {createOpen && (
        <CreateGroupModal
          isOpen={createOpen}
          onClose={() => setCreateOpen(false)}
          myUid={myUid}
          myName={myName}
          myAvatar={myAvatar}
          isDay={isDay}
          showToast={showToast}
          onGroupCreated={(g) => setSelectedGroup(g)}
        />
      )}
    </div>
  );
};

export default GroupsHubModal;