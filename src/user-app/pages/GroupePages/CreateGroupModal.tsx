// components/CreateGroupModal.tsx
import React, { useState } from 'react';
import { X, Plus, Loader2, Globe2, Lock, Check } from 'lucide-react';
import { db } from '../../../shared/services/firebase';
import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { GroupDoc, FALLBACK_CATEGORIES } from '../GroupePages/GroupsHubModal';

interface CreateGroupModalProps {
  isOpen: boolean;
  onClose: () => void;
  myUid: string;
  myName: string;
  myAvatar?: string;
  isDay: boolean;
  showToast: (msg: string) => void;
  onGroupCreated: (group: GroupDoc) => void;
}

export const CreateGroupModal: React.FC<CreateGroupModalProps> = ({
  isOpen,
  onClose,
  myUid,
  isDay,
  showToast,
  onGroupCreated,
}) => {
  const [newName, setNewName] = useState('');
  const [newDescription, setNewDescription] = useState('');
  const [newCategory, setNewCategory] = useState('Geral');
  const [newVisibility, setNewVisibility] = useState<'public' | 'private'>('public');
  const [newJoinPolicy, setNewJoinPolicy] = useState<'open' | 'request'>('request');
  const [creating, setCreating] = useState(false);

  const muted = isDay ? 'text-zinc-500' : 'text-zinc-400';

  const createGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!myUid || !newName.trim() || creating) return;

    setCreating(true);
    try {
      const initialMembers = [myUid];
      const groupRef = await addDoc(collection(db, 'groups'), {
        name: newName.trim(),
        description: newDescription.trim(),
        category: newCategory,
        visibility: newVisibility,
        joinPolicy: newJoinPolicy,
        members: initialMembers,
        memberCount: initialMembers.length,
        adminId: myUid,
        createdBy: myUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      const created: GroupDoc = {
        id: groupRef.id,
        name: newName.trim(),
        description: newDescription.trim(),
        category: newCategory,
        visibility: newVisibility,
        joinPolicy: newJoinPolicy,
        members: initialMembers,
        memberCount: initialMembers.length,
        adminId: myUid,
        createdBy: myUid,
      };

      onClose();
      onGroupCreated(created);
      showToast('Comunidade criada com sucesso!');
    } catch (e) {
      showToast('Erro ao criar comunidade.');
    } finally {
      setCreating(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className={`fixed inset-0 z-[900] flex flex-col ${isDay ? 'bg-white text-zinc-950' : 'bg-[#050505] text-white'}`}>
      <form onSubmit={createGroup} className="w-full h-full flex flex-col">
        <div className={`shrink-0 p-5 border-b flex items-center justify-between ${isDay ? 'border-zinc-200' : 'border-zinc-800'}`}>
          <div>
            <h2 className="font-black text-base">Criar comunidade</h2>
            <p className={`text-[10px] ${muted}`}>Um espaço para pessoas com interesses em comum.</p>
          </div>
          <button type="button" onClick={onClose} className={`p-2 rounded-full ${isDay ? 'bg-zinc-100 text-black' : 'bg-zinc-800 text-white'}`}>
            <X size={16} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4 max-w-2xl w-full mx-auto">
          <input value={newName} onChange={(e) => setNewName(e.target.value)} required placeholder="Nome do grupo" maxLength={40} className={`w-full rounded-2xl border px-4 py-3 text-sm font-bold outline-none ${isDay ? 'bg-zinc-50 border-zinc-200' : 'bg-zinc-900 border-zinc-800'}`} />
          <textarea value={newDescription} onChange={(e) => setNewDescription(e.target.value)} placeholder="Descrição curta..." rows={3} maxLength={150} className={`w-full rounded-2xl border px-4 py-3 text-xs outline-none resize-none ${isDay ? 'bg-zinc-50 border-zinc-200' : 'bg-zinc-900 border-zinc-800'}`} />

          <div className="grid grid-cols-2 gap-3">
            <select value={newCategory} onChange={(e) => setNewCategory(e.target.value)} className={`rounded-2xl border px-3 py-3 text-xs font-bold outline-none ${isDay ? 'bg-zinc-50 border-zinc-200' : 'bg-zinc-900 border-zinc-800'}`}>
              {FALLBACK_CATEGORIES.map((c) => <option key={c}>{c}</option>)}
            </select>
            <select value={newVisibility} onChange={(e) => setNewVisibility(e.target.value as any)} className={`rounded-2xl border px-3 py-3 text-xs font-bold outline-none ${isDay ? 'bg-zinc-50 border-zinc-200' : 'bg-zinc-900 border-zinc-800'}`}>
              <option value="public">Público (Visível)</option>
              <option value="private">Privado (Oculto)</option>
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <button type="button" onClick={() => setNewJoinPolicy('open')} className={`rounded-2xl border p-4 text-left transition ${newJoinPolicy === 'open' ? 'border-red-600 bg-red-600/10' : isDay ? 'border-zinc-200' : 'border-zinc-800'}`}>
              <Globe2 size={20} className="text-red-500 mb-2" />
              <p className="text-xs font-black">Entrada Livre</p>
              <p className={`text-[10px] mt-1 ${muted}`}>Qualquer um entra direto.</p>
            </button>
            <button type="button" onClick={() => setNewJoinPolicy('request')} className={`rounded-2xl border p-4 text-left transition ${newJoinPolicy === 'request' ? 'border-red-600 bg-red-600/10' : isDay ? 'border-zinc-200' : 'border-zinc-800'}`}>
              <Lock size={20} className="text-red-500 mb-2" />
              <p className="text-xs font-black">Com Aprovação</p>
              <p className={`text-[10px] mt-1 ${muted}`}>Administrador aprova.</p>
            </button>
          </div>
        </div>

        <div className={`p-4 border-t ${isDay ? 'border-zinc-200' : 'border-zinc-800'}`}>
          <button disabled={creating || !newName.trim()} className="w-full max-w-2xl mx-auto py-3.5 rounded-full bg-red-600 hover:bg-red-700 text-white text-sm font-black flex items-center justify-center gap-2 disabled:opacity-50 transition">
            {creating ? <Loader2 size={18} className="animate-spin" /> : <Plus size={18} />}
            {creating ? 'A criar...' : 'Criar Comunidade'}
          </button>
        </div>
      </form>
    </div>
  );
};