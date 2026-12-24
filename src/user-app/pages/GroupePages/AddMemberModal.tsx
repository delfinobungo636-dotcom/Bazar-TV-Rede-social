// components/AddMemberModal.tsx — Bazar TV Add Member Hub
import React, { useState, useEffect, useMemo } from 'react';
import { X, Search, UserPlus, Check, Loader2 } from 'lucide-react';
import { db } from '../../../shared/services/firebase';
import { collection, getDocs, doc, updateDoc, arrayUnion, increment, serverTimestamp } from 'firebase/firestore';
import { UserProfileMember } from '../GroupePages/GroupChatModal';

interface AddMemberModalProps {
  isOpen: boolean;
  onClose: () => void;
  groupId: string;
  currentMembers: string[];
  isDay: boolean;
  showToast: (msg: string) => void;
}

const avatarFallback = (name?: string) =>
  `https://ui-avatars.com/api/?name=${encodeURIComponent(name || 'B')}&background=111827&color=fff&bold=true`;

export const AddMemberModal: React.FC<AddMemberModalProps> = ({
  isOpen,
  onClose,
  groupId,
  currentMembers,
  isDay,
  showToast,
}) => {
  const [allUsers, setAllUsers] = useState<UserProfileMember[]>([]);
  const [search, setSearch] = useState('');
  const [loadingUid, setLoadingUid] = useState<string | null>(null);
  const [addedIds, setAddedIds] = useState<Set<string>>(new Set(currentMembers));

  const modalBg = isDay ? 'bg-white text-black' : 'bg-[#0a0a0a] text-white';
  const borderClass = isDay ? 'border-zinc-200' : 'border-zinc-800';
  const mutedClass = isDay ? 'text-zinc-500' : 'text-zinc-400';
  const itemBg = isDay ? 'bg-zinc-50 border-zinc-200' : 'bg-zinc-900 border-zinc-800';

  useEffect(() => {
    if (!isOpen) return;
    const fetchUsers = async () => {
      try {
        const snap = await getDocs(collection(db, 'users'));
        const usersList = snap.docs.map((d) => ({ id: d.id, ...d.data() })) as UserProfileMember[];
        setAllUsers(usersList);
      } catch (e) {
        console.error(e);
      }
    };
    fetchUsers();
  }, [isOpen]);

  const filteredUsers = useMemo(() => {
    const term = search.trim().toLowerCase();
    return allUsers.filter((u) => !term || (u.name || '').toLowerCase().includes(term));
  }, [allUsers, search]);

  const handleAddMember = async (user: UserProfileMember) => {
    if (addedIds.has(user.id) || loadingUid) return;

    setLoadingUid(user.id);
    try {
      await updateDoc(doc(db, 'groups', groupId), {
        members: arrayUnion(user.id),
        memberCount: increment(1),
        updatedAt: serverTimestamp(),
      });

      setAddedIds((prev) => new Set([...prev, user.id]));
      showToast(`${user.name || 'Utilizador'} adicionado ao grupo!`);
    } catch (e) {
      console.error(e);
      showToast('Erro ao adicionar membro.');
    } finally {
      setLoadingUid(null);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[1150] bg-black/80 backdrop-blur-xl flex items-center justify-center p-4">
      <div className={`w-full max-w-md max-h-[80vh] rounded-3xl border overflow-hidden shadow-2xl flex flex-col ${modalBg} ${borderClass}`}>
        <div className={`p-4 border-b flex items-center justify-between ${borderClass}`}>
          <div>
            <h2 className="font-black text-sm">Adicionar Membros</h2>
            <p className={`text-[10px] ${mutedClass}`}>Convida pessoas para esta comunidade</p>
          </div>
          <button onClick={onClose} className={`p-2 rounded-full ${isDay ? 'bg-zinc-100' : 'bg-zinc-900'}`}>
            <X size={18} />
          </button>
        </div>

        <div className="p-3">
          <div className={`h-11 rounded-2xl border flex items-center gap-2 px-3 ${isDay ? 'bg-zinc-50 border-zinc-200' : 'bg-zinc-900 border-zinc-800'}`}>
            <Search size={16} className={mutedClass} />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Pesquisar utilizador..."
              className="flex-1 bg-transparent text-xs outline-none"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-3 pb-3 space-y-2">
          {filteredUsers.map((user) => {
            const isAlreadyMember = addedIds.has(user.id);
            const isLoading = loadingUid === user.id;

            return (
              <div key={user.id} className={`p-3 rounded-2xl border flex items-center justify-between ${itemBg}`}>
                <div className="flex items-center gap-3 min-w-0">
                  <img src={user.profileImage || avatarFallback(user.name)} alt="" className="w-9 h-9 rounded-full object-cover shrink-0" />
                  <div className="min-w-0">
                    <p className="font-black text-xs truncate">{user.name || 'Membro'}</p>
                    <p className={`text-[9px] ${mutedClass}`}>Membro Bazar Social</p>
                  </div>
                </div>

                <button
                  onClick={() => handleAddMember(user)}
                  disabled={isAlreadyMember || isLoading}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition ${
                    isAlreadyMember
                      ? 'bg-emerald-500/10 text-emerald-500 cursor-default'
                      : 'bg-red-600 hover:bg-red-700 text-white shadow'
                  }`}
                >
                  {isLoading ? (
                    <Loader2 size={14} className="animate-spin" />
                  ) : isAlreadyMember ? (
                    <>
                      <Check size={14} /> Adicionado
                    </>
                  ) : (
                    <>
                      <UserPlus size={14} /> Adicionar
                    </>
                  )}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};