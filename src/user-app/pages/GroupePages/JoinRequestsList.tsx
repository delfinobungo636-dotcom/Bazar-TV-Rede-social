// JoinRequests.tsx — Bazar TV Group Join Requests Manager (Full Firestore Edition)
import React, { useEffect, useState } from 'react';
import { Users, Clock, Check, X } from 'lucide-react';
import { db } from '../../../shared/services/firebase';
import { collectionGroup, query, where, onSnapshot, doc, updateDoc, arrayUnion, serverTimestamp } from 'firebase/firestore';
import { GroupDoc } from './GroupsHubModal';

interface JoinRequestItem {
  id: string;
  groupId: string;
  uid: string;
  userName?: string;
  userAvatar?: string;
  status: 'pending' | 'approved' | 'rejected';
  createdAt?: any;
}

interface JoinRequestsProps {
  groups: GroupDoc[];
  myUid: string;
  isDay: boolean;
  showToast: (msg: string) => void;
}

export const JoinRequests: React.FC<JoinRequestsProps> = ({
  groups,
  myUid,
  isDay,
  showToast,
}) => {
  const [myPendingRequests, setMyPendingRequests] = useState<JoinRequestItem[]>([]);
  const [incomingRequests, setIncomingRequests] = useState<(JoinRequestItem & { groupName?: string })[]>([]);
  const [loadingId, setLoadingId] = useState<string | null>(null);

  const panel = isDay ? 'bg-white border-zinc-200 text-black' : 'bg-[#101010] border-zinc-800 text-white';
  const muted = isDay ? 'text-zinc-500' : 'text-zinc-400';

  // Identificar grupos onde o utilizador atual é o Administrador
  const myAdminGroupIds = groups.filter((g) => g.adminId === myUid).map((g) => g.id);

  // 1. Sincronizar os meus pedidos pendentes enviados a outros grupos
  useEffect(() => {
    if (!myUid) return;
    const q = query(
      collectionGroup(db, 'joinRequests'),
      where('uid', '==', myUid),
      where('status', '==', 'pending')
    );
    return onSnapshot(q, (snap) => {
      const list = snap.docs.map((d) => ({ id: d.id, ...d.data() })) as JoinRequestItem[];
      setMyPendingRequests(list);
    }, (err) => {
      if (err.code !== 'permission-denied') console.warn('Erro ao ouvir pedidos pendentes:', err.message);
    });
  }, [myUid]);

  // 2. Sincronizar pedidos recebidos nos grupos que eu administro
  useEffect(() => {
    if (myAdminGroupIds.length === 0) {
      setIncomingRequests([]);
      return;
    }
    const q = query(
      collectionGroup(db, 'joinRequests'),
      where('status', '==', 'pending')
    );
    return onSnapshot(q, (snap) => {
      const allPending = snap.docs.map((d) => ({ id: d.id, ...d.data() })) as JoinRequestItem[];
      const filtered = allPending.filter((req) => myAdminGroupIds.includes(req.groupId));
      const enriched = filtered.map((req) => {
        const group = groups.find((g) => g.id === req.groupId);
        return { ...req, groupName: group?.name || 'Grupo' };
      });
      setIncomingRequests(enriched);
    }, (err) => {
      if (err.code !== 'permission-denied') console.warn('Erro ao ouvir pedidos recebidos:', err.message);
    });
  }, [groups, myAdminGroupIds]);

  // Aprovar Pedido (Admin action)
  const handleApprove = async (req: JoinRequestItem) => {
    setLoadingId(req.id);
    try {
      // 1. Atualizar o estado do pedido para 'approved'
      await updateDoc(doc(db, `groups/${req.groupId}/joinRequests`, req.id), {
        status: 'approved',
        updatedAt: serverTimestamp(),
      });

      // 2. Adicionar o ID do utilizador diretamente ao array de membros do grupo
      await updateDoc(doc(db, 'groups', req.groupId), {
        members: arrayUnion(req.uid),
        updatedAt: serverTimestamp(),
      });

      showToast('Pedido aprovado! O utilizador já faz parte do grupo.');
    } catch (e) {
      console.error(e);
      showToast('Erro ao aprovar pedido.');
    } finally {
      setLoadingId(null);
    }
  };

  // Rejeitar Pedido (Admin action)
  const handleReject = async (req: JoinRequestItem) => {
    setLoadingId(req.id);
    try {
      await updateDoc(doc(db, `groups/${req.groupId}/joinRequests`, req.id), {
        status: 'rejected',
        updatedAt: serverTimestamp(),
      });
      showToast('Pedido rejeitado.');
    } catch (e) {
      console.error(e);
      showToast('Erro ao rejeitar pedido.');
    } finally {
      setLoadingId(null);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      {/* SEÇÃO 1: Pedidos recebidos para aprovar (visível apenas para Admins) */}
      {incomingRequests.length > 0 && (
        <div>
          <h2 className="font-black text-xs uppercase tracking-wider mb-3 flex items-center gap-2 text-red-500">
            <Users size={16} /> Pedidos pendentes para aprovar nos teus grupos ({incomingRequests.length})
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {incomingRequests.map((req) => (
              <div key={req.id} className={`rounded-3xl border p-4 flex flex-col justify-between gap-3 shadow-sm ${panel}`}>
                <div className="flex items-center gap-3">
                  <img
                    src={req.userAvatar || `https://ui-avatars.com/api/?name=${encodeURIComponent(req.userName || 'U')}&background=111827&color=fff`}
                    alt=""
                    className="w-11 h-11 rounded-2xl object-cover shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="font-black text-xs truncate">{req.userName || 'Utilizador'}</p>
                    <p className={`text-[10px] ${muted} truncate`}>Quer entrar em: <span className="font-bold text-red-500">{req.groupName}</span></p>
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-2 border-t border-inherit">
                  <button
                    onClick={() => void handleApprove(req)}
                    disabled={loadingId === req.id}
                    className="flex-1 py-2 rounded-xl bg-red-600 text-white text-xs font-black flex items-center justify-center gap-1 shadow active:scale-95 transition disabled:opacity-50"
                  >
                    <Check size={14} /> Aprovar
                  </button>
                  <button
                    onClick={() => void handleReject(req)}
                    disabled={loadingId === req.id}
                    className={`flex-1 py-2 rounded-xl border text-xs font-bold flex items-center justify-center gap-1 transition disabled:opacity-50 ${isDay ? 'border-zinc-300 hover:bg-zinc-100' : 'border-zinc-700 hover:bg-zinc-800'}`}
                  >
                    <X size={14} /> Recusar
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* SEÇÃO 2: Os meus próprios pedidos pendentes enviados */}
      <div>
        <h2 className="font-black text-xs uppercase tracking-wider mb-3 flex items-center gap-2 text-amber-500">
          <Clock size={16} /> Os teus pedidos de adesão enviados
        </h2>
        {myPendingRequests.length === 0 ? (
          <div className={`p-8 rounded-3xl border text-center ${panel}`}>
            <Clock size={36} className="text-amber-500 mx-auto mb-2 opacity-80" />
            <p className="font-black text-xs">Sem pedidos pendentes</p>
            <p className={`text-[10px] ${muted} mt-1`}>Quando pedires para entrar em grupos restritos, o estado aparecerá aqui em tempo real.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {myPendingRequests.map((req) => {
              const group = groups.find((g) => g.id === req.groupId);
              return (
                <div key={req.id} className={`rounded-3xl border p-4 flex items-center gap-3 ${panel}`}>
                  <img
                    src={group?.avatarUrl || `https://ui-avatars.com/api/?name=${encodeURIComponent(group?.name || 'G')}&background=111827&color=fff`}
                    alt=""
                    className="w-12 h-12 rounded-2xl object-cover shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <h3 className="font-black text-xs truncate">{group?.name || 'Grupo'}</h3>
                    <p className="text-[10px] text-amber-500 font-bold flex items-center gap-1 mt-0.5">
                      <Clock size={11} /> Aguardando aprovação do admin
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export default JoinRequests;