// GroupMembersModal.tsx — Bazar TV Community Members Management (Enterprise Edition)
import React, { useState, useMemo } from 'react';
import { X, Search, UserMinus, UserPlus, ShieldCheck, Camera, Calendar, MessageSquare, ShieldAlert } from 'lucide-react';
import { db } from '../../../shared/services/firebase';
import { doc, updateDoc, arrayRemove, serverTimestamp } from 'firebase/firestore';
import { UserProfileMember } from './GroupChatModal';

interface GroupMembersModalProps {
  isOpen: boolean;
  onClose: () => void;
  groupId: string;
  adminId?: string;
  myUid: string;
  members: UserProfileMember[];
  isDay: boolean;
  showToast: (msg: string) => void;
  onOpenDirectMessage: (member: UserProfileMember) => void;
  onOpenAddMember: () => void;
  onOpenPhotoChange: () => void;
}

const avatarFallback = (name?: string) =>
  `https://ui-avatars.com/api/?name=${encodeURIComponent(name || 'B')}&background=111827&color=fff&bold=true`;

export const GroupMembersModal: React.FC<GroupMembersModalProps> = ({
  isOpen,
  onClose,
  groupId,
  adminId,
  myUid,
  members,
  isDay,
  showToast,
  onOpenDirectMessage,
  onOpenAddMember,
  onOpenPhotoChange,
}) => {
  const [search, setSearch] = useState('');
  const [loadingAction, setLoadingAction] = useState<string | null>(null);

  const modalBg = isDay ? 'bg-white text-black' : 'bg-[#050505] text-white';
  const borderClass = isDay ? 'border-zinc-200' : 'border-zinc-800';
  const mutedClass = isDay ? 'text-zinc-500' : 'text-zinc-400';
  const itemBg = isDay ? 'bg-zinc-50 border-zinc-200' : 'bg-zinc-900 border-zinc-800';

  const isAdmin = myUid === adminId;

  const filteredMembers = useMemo(() => {
    const term = search.trim().toLowerCase();
    return members.filter((m) => !term || (m.name || '').toLowerCase().includes(term));
  }, [members, search]);

  const handleRemoveMember = async (memberId: string, memberName: string) => {
    if (!isAdmin || memberId === adminId) return;
    if (!window.confirm(`Tens a certeza que pretendes remover ${memberName} do grupo?`)) return;

    setLoadingAction(memberId);
    try {
      await updateDoc(doc(db, 'groups', groupId), {
        members: arrayRemove(memberId),
        memberCount: Math.max(0, members.length - 1),
        updatedAt: serverTimestamp(),
      });
      showToast(`${memberName} foi removido do grupo.`);
    } catch (e) {
      console.error(e);
      showToast('Erro ao remover membro.');
    } finally {
      setLoadingAction(null);
    }
  };

  const handleMakeAdmin = async (newAdminId: string, memberName: string) => {
    if (!isAdmin) return;
    if (!window.confirm(`Tornar ${memberName} o novo Administrador deste grupo?`)) return;

    setLoadingAction(newAdminId);
    try {
      await updateDoc(doc(db, 'groups', groupId), {
        adminId: newAdminId,
        updatedAt: serverTimestamp(),
      });
      showToast(`${memberName} é agora o Administrador do grupo.`);
    } catch (e) {
      console.error(e);
      showToast('Erro ao atualizar administrador.');
    } finally {
      setLoadingAction(null);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[1200] bg-black/9onda backdrop-blur-2xl flex flex-col w-full h-full">
      {/* Cabeçalho em Ecrã Inteiro */}
      <header className={`px-6 py-4 border-b flex items-center justify-between ${borderClass} ${isDay ? 'bg-white' : 'bg-[#090909]'}`}>
        <div className="flex items-center gap-3">
          <button onClick={onClose} className={`p-2.5 rounded-full ${isDay ? 'bg-zinc-100' : 'bg-zinc-900'}`}>
            <X size={20} />
          </button>
          <div>
            <h1 className="font-black text-base">Gestão de Membros e Definições</h1>
            <p className={`text-xs ${mutedClass}`}>{members.length} participantes registados</p>
          </div>
        </div>

        {isAdmin && (
          <div className="flex items-center gap-2">
            <button
              onClick={onOpenAddMember}
              className="px-4 py-2 rounded-full bg-red-600 text-white text-xs font-black flex items-center gap-1.5 shadow active:scale-95"
            >
              <UserPlus size={16} /> Adicionar
            </button>
            <button
              onClick={onOpenPhotoChange}
              className={`px-4 py-2 rounded-full border text-xs font-bold flex items-center gap-1.5 ${isDay ? 'border-zinc-300 hover:bg-zinc-100' : 'border-zinc-700 hover:bg-zinc-800'}`}
            >
              <Camera size={16} /> Foto
            </button>
          </div>
        )}
      </header>

      {/* Corpo da Gestão */}
      <div className={`flex-1 overflow-y-auto p-6 max-w-4xl mx-auto w-full ${modalBg}`}>
        <div className="mb-6">
          <div className={`h-12 rounded-2xl border flex items-center gap-3 px-4 ${isDay ? 'bg-zinc-50 border-zinc-200' : 'bg-zinc-900 border-zinc-800'}`}>
            <Search size={18} className={mutedClass} />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Pesquisar membro pelo nome..."
              className="flex-1 bg-transparent text-sm outline-none"
            />
          </div>
        </div>

        <div className="space-y-3">
          {filteredMembers.map((member) => {
            const isGroupAdmin = member.id === adminId;
            const isMe = member.id === myUid;

            return (
              <div key={member.id} className={`p-4 rounded-3xl border flex items-center justify-between ${itemBg}`}>
                <div className="flex items-center gap-3.5 min-w-0">
                  <img
                    src={member.profileImage || avatarFallback(member.name)}
                    alt=""
                    className="w-12 h-12 rounded-2xl object-cover shrink-0"
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="font-black text-sm truncate">{member.name || 'Membro'}</p>
                      {isMe && <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-red-600/10 text-red-500">Tu</span>}
                    </div>
                    <p className={`text-xs flex items-center gap-1 mt-0.5 ${mutedClass}`}>
                      {isGroupAdmin ? <span className="text-blue-500 font-bold flex items-center gap-1"><ShieldCheck size={13} /> Administrador do Grupo</span> : 'Membro ativo'}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {!isMe && (
                    <button
                      onClick={() => {
                        onClose();
                        onOpenDirectMessage(member);
                      }}
                      className={`p-2.5 rounded-2xl border ${isDay ? 'border-zinc-200 hover:bg-zinc-100' : 'border-zinc-700 hover:bg-zinc-800'}`}
                      title="Enviar Mensagem Direta"
                    >
                      <MessageSquare size={16} className="text-blue-500" />
                    </button>
                  )}

                  {isAdmin && !isGroupAdmin && (
                    <>
                      <button
                        onClick={() => void handleMakeAdmin(member.id, member.name || 'Membro')}
                        disabled={loadingAction === member.id}
                        className="px-3 py-2 rounded-2xl bg-blue-600/10 hover:bg-blue-600/20 text-blue-500 text-xs font-bold transition"
                        title="Tornar Administrador"
                      >
                        Promover Admin
                      </button>
                      <button
                        onClick={() => void handleRemoveMember(member.id, member.name || 'Membro')}
                        disabled={loadingAction === member.id}
                        className="p-2.5 rounded-2xl bg-red-600/10 hover:bg-red-600/20 text-red-500 transition"
                        title="Remover do Grupo"
                      >
                        <UserMinus size={16} />
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export default GroupMembersModal;