// GroupsHubModal.tsx — Bazar TV Comunidades & Grupos (Expanded Social Edition)
import React, { useEffect, useMemo, useState } from 'react';
import { collection, onSnapshot, query, limit, where, collectionGroup } from 'firebase/firestore';
import {
  ArrowLeft,
  Flame,
  Globe,
  Lock,
  Plus,
  Search,
  Users,
  X,
} from 'lucide-react';
import { db } from '../../../shared/services/firebase';
import { GroupChatModal, Group } from './GroupChatModal';
import { AllGroupsList } from './AllGroupsList';
import { MyGroupsList } from './MyGroupsList';
import { JoinRequests } from './JoinRequestsList';
import { CreateGroupModal } from './CreateGroupModal';
import { useModalBackHandler } from '../../../shared/hook/useModalBackHandler';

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

export const FALLBACK_CATEGORIES = [
  'Geral',
  'Música & Kuduro',
  'Futebol',
  'Negócios & Kwanza',
  'Criadores',
  'Filmes & Novelas',
  'Humor',
  'Tecnologia',
  'Províncias',
];

const avatarFallback = (name?: string) =>
  `https://ui-avatars.com/api/?name=${encodeURIComponent(name || 'B')}&background=dc2626&color=fff&bold=true`;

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

  const shell = isDay ? 'bg-[#f6f7f9] text-zinc-950' : 'bg-[#08080a] text-white';
  const panel = isDay ? 'bg-white border-zinc-200' : 'bg-[#111114] border-white/[0.08]';
  const muted = isDay ? 'text-zinc-500' : 'text-zinc-400';

  useModalBackHandler(isOpen && !selectedGroup && !createOpen, onClose, 'groups-hub');

  useEffect(() => {
    if (!isOpen || !myUid) return;
    const q = query(collection(db, 'groups'), limit(150));
    return onSnapshot(
      q,
      (snap) => {
        const fetched = snap.docs.map((d) => ({ id: d.id, ...d.data() })) as GroupDoc[];
        setGroups(fetched);
      },
      (err) => {
        if (err.code !== 'permission-denied') console.warn('Erro ao carregar grupos:', err.message);
      }
    );
  }, [isOpen, myUid]);

  useEffect(() => {
    if (!isOpen || !myUid) return;
    const q = query(collection(db, 'groups'), where('members', 'array-contains', myUid));
    return onSnapshot(
      q,
      (snap) => {
        setMyGroups(snap.docs.map((d) => ({ id: d.id, ...d.data() })) as GroupDoc[]);
      },
      (err) => {
        if (err.code !== 'permission-denied') console.warn('Erro ao carregar os meus grupos:', err.message);
      }
    );
  }, [isOpen, myUid]);

  useEffect(() => {
    if (!isOpen || !myUid) return;
    const q = query(
      collectionGroup(db, 'joinRequests'),
      where('uid', '==', myUid),
      where('status', '==', 'pending')
    );
    return onSnapshot(
      q,
      (snap) => {
        const pendingIds = snap.docs.map((d) => d.data().groupId);
        setJoinRequestIds([...new Set(pendingIds)]);
      },
      (err) => {
        if (err.code !== 'permission-denied') console.warn('Erro ao ouvir pedidos:', err.message);
      }
    );
  }, [isOpen, myUid]);

  const joinedIds = useMemo(() => new Set(myGroups.map((g) => g.id)), [myGroups]);

  // Comunidades em destaque reais (ordenadas por nº de membros)
  const featuredGroups = useMemo(() => {
    return [...groups]
      .sort(
        (a, b) =>
          (b.memberCount || b.members?.length || 0) - (a.memberCount || a.members?.length || 0)
      )
      .slice(0, 6);
  }, [groups]);

  // Categorias dinâmicas combinando as existentes na BD + curadoria Bazar TV
  const allCategories = useMemo(() => {
    const dynamic = groups
      .map((g) => g.category)
      .filter((c): c is string => Boolean(c && c.trim()));
    return ['Todos', ...Array.from(new Set([...FALLBACK_CATEGORIES, ...dynamic]))];
  }, [groups]);

  if (!isOpen) return null;

  if (selectedGroup) {
    return (
      <div className={`fixed inset-0 z-[850] h-[100dvh] ${shell}`}>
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
    <div className={`fixed inset-0 z-[840] h-[100dvh] ${shell} flex flex-col overflow-hidden`}>
      <header
        className={`shrink-0 border-b ${
          isDay ? 'bg-white/95 border-zinc-200' : 'bg-[#0b0b0d]/95 border-white/[0.08]'
        } backdrop-blur-xl`}
        style={{ paddingTop: 'max(env(safe-area-inset-top), 10px)' }}
      >
        <div className="max-w-6xl mx-auto px-4 pt-2 pb-3 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={onClose}
                aria-label="Voltar"
                className={`min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center shrink-0 transition ${
                  isDay ? 'bg-zinc-100 hover:bg-zinc-200' : 'bg-white/[0.07] hover:bg-white/12'
                }`}
              >
                <ArrowLeft size={19} />
              </button>
              <div className="min-w-0">
                <h1 className="font-black text-lg sm:text-xl tracking-tight truncate">
                  Comunidades Bazar Social
                </h1>
                <p className={`text-xs ${muted} tabular-nums`}>
                  {groups.length} comunidades · {myGroups.length} ativas
                  {joinRequestIds.length > 0 ? ` · ${joinRequestIds.length} pedidos` : ''}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="h-11 px-4 rounded-full bg-red-600 hover:bg-red-700 text-white text-xs font-black flex items-center gap-1.5 shadow-lg shadow-red-600/20 active:scale-95 transition shrink-0"
            >
              <Plus size={18} />
              <span className="hidden sm:inline">Criar comunidade</span>
            </button>
          </div>

          {/* PESQUISA */}
          <div className={`h-11 rounded-2xl border flex items-center gap-2.5 px-3.5 ${panel}`}>
            <Search size={17} className={muted} />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Pesquisar comunidades, temas ou províncias..."
              className="flex-1 bg-transparent outline-none text-xs sm:text-sm"
            />
            {search && (
              <button type="button" onClick={() => setSearch('')} className={muted} aria-label="Limpar">
                <X size={16} />
              </button>
            )}
          </div>

          {/* TABS PRINCIPAIS */}
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
            {(
              [
                ['discover', `Explorar · ${groups.length}`],
                ['mine', `Os meus grupos · ${myGroups.length}`],
                ['requests', `Pedidos${joinRequestIds.length > 0 ? ` · ${joinRequestIds.length}` : ''}`],
              ] as [GroupTab, string][]
            ).map(([value, label]) => (
              <button
                type="button"
                key={value}
                onClick={() => setTab(value)}
                className={`px-4 py-2 min-h-[38px] rounded-full text-xs font-black whitespace-nowrap transition tabular-nums ${
                  tab === value
                    ? 'bg-red-600 text-white shadow-sm'
                    : isDay
                    ? 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200'
                    : 'bg-white/[0.06] text-zinc-300 hover:bg-white/10'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {/* CATEGORIAS TEMÁTICAS */}
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
            {allCategories.map((item) => (
              <button
                type="button"
                key={item}
                onClick={() => setCategory(item)}
                className={`px-3 py-1.5 rounded-full text-[11px] font-bold whitespace-nowrap border transition ${
                  category === item
                    ? 'border-red-600 text-red-500 bg-red-600/10'
                    : isDay
                    ? 'border-zinc-200 text-zinc-600 hover:border-zinc-300'
                    : 'border-white/10 text-zinc-400 hover:border-white/20'
                }`}
              >
                {item}
              </button>
            ))}
          </div>
        </div>
      </header>

      <main
        className="flex-1 overflow-y-auto px-4 py-5"
        style={{ paddingBottom: 'max(env(safe-area-inset-bottom), 28px)' }}
      >
        <div className="max-w-6xl mx-auto space-y-6">
          {/* CARROSSEL EM ALTA (apenas na aba Explorar quando sem filtro de pesquisa) */}
          {tab === 'discover' && !search.trim() && category === 'Todos' && featuredGroups.length > 0 && (
            <section>
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <Flame size={16} className="text-red-500" />
                  <h2 className="text-sm font-black tracking-tight">Comunidades em Destaque</h2>
                </div>
                <span className={`text-[11px] ${muted}`}>Mais ativas</span>
              </div>

              <div className="flex gap-3 overflow-x-auto no-scrollbar pb-1">
                {featuredGroups.map((group) => {
                  const isMember = joinedIds.has(group.id);
                  const hasStory = Boolean(group.groupStory?.mediaUrl);
                  const count = group.memberCount || group.members?.length || 0;
                  return (
                    <button
                      type="button"
                      key={group.id}
                      onClick={() => {
                        if (isMember) setSelectedGroup(group);
                        else showToast('Entra nesta comunidade na lista abaixo para participar no chat.');
                      }}
                      className={`w-56 shrink-0 rounded-3xl border p-3.5 text-left transition active:scale-[0.98] ${panel}`}
                    >
                      <div className="flex items-center gap-3">
                        <div
                          className={`w-12 h-12 rounded-full p-[2px] shrink-0 ${
                            hasStory
                              ? 'bg-gradient-to-tr from-red-600 via-orange-500 to-amber-400'
                              : isDay
                              ? 'bg-zinc-200'
                              : 'bg-white/15'
                          }`}
                        >
                          <img
                            src={group.avatarUrl || avatarFallback(group.name)}
                            alt={group.name || 'Comunidade'}
                            referrerPolicy="no-referrer"
                            className="w-full h-full rounded-full object-cover"
                          />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-black truncate">{group.name || 'Comunidade'}</p>
                          <p className={`text-[11px] ${muted} flex items-center gap-1 mt-0.5 tabular-nums`}>
                            <Users size={11} />
                            {count} {count === 1 ? 'membro' : 'membros'}
                          </p>
                        </div>
                      </div>
                      <div className="mt-3 flex items-center justify-between text-[10px] font-bold">
                        <span className="text-red-500 truncate">{group.category || 'Geral'}</span>
                        <span className={`inline-flex items-center gap-1 ${muted}`}>
                          {group.visibility === 'private' ? <Lock size={10} /> : <Globe size={10} />}
                          {isMember ? 'Membro' : group.visibility === 'private' ? 'Privado' : 'Aberto'}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>
          )}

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
            <JoinRequests groups={groups} myUid={myUid} isDay={isDay} showToast={showToast} />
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