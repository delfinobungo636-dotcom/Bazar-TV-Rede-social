// FriendsPage.tsx — Bazar TV Friends / Community
// Full-screen, Firebase-connected friends experience.
// Preserves the original friendship model and adds:
// - live profile/request synchronization
// - paginated suggestions
// - sharper search and filtering
// - professional responsive cards
// - friend/request actions without losing existing behavior
// - full-screen member/profile inspection surface
// - safe optimistic UI with Firebase rollback
// - TELEMETRY PRESENCE TRACKING INTEGRATION (/friends)

import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { db } from '../../../shared/services/firebase';
import { useAuth } from '../../../modules/auth/auth.hooks';
import {
  arrayUnion,
  arrayRemove,
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  startAfter,
  updateDoc,
  writeBatch,
  type DocumentData,
  type QueryDocumentSnapshot,
} from 'firebase/firestore';
import {
  ArrowLeft,
  UserPlus,
  UserCheck,
  UserX,
  Users,
  Search,
  Loader2,
  Clock,
  ChevronRight,
  MoreVertical,
  RefreshCw,
  X,
  Check,
  UserRound,
  Sparkles,
} from 'lucide-react';

interface FriendUser {
  id: string;
  name?: string;
  profileImage?: string;
  username?: string;
  bio?: string;
  verified?: boolean;
  followersCount?: number;
  country?: string;
}

interface FriendsPageProps {
  isOpen: boolean;
  onClose: () => void;
  onShowToast?: (msg: string) => void;
}

type FriendsTab = 'sugestoes' | 'recebidos' | 'enviados' | 'amigos';

const PAGE_SIZE = 20;

const useTimeBasedTheme = (): boolean => {
  const [isDayTime, setIsDayTime] = useState<boolean>(true);

  useEffect(() => {
    const checkTime = () => {
      const hour = new Date().getHours();
      setIsDayTime(hour >= 6 && hour < 19);
    };
    checkTime();
    const interval = setInterval(checkTime, 60000);
    return () => clearInterval(interval);
  }, []);

  return isDayTime;
};

const avatarFallback = (name?: string) =>
  `https://ui-avatars.com/api/?name=${encodeURIComponent(name || 'B')}&background=111827&color=fff&bold=true`;

const normalizeUser = (id: string, data: DocumentData): FriendUser => ({
  id,
  name: data.name || data.displayName || 'Utilizador',
  profileImage: data.profileImage || data.photoURL || undefined,
  username: data.username || undefined,
  bio: data.bio || undefined,
  verified: Boolean(data.verified),
  followersCount: typeof data.followersCount === 'number' ? data.followersCount : 0,
  country: data.country || undefined,
});

export const FriendsPage: React.FC<FriendsPageProps> = ({ isOpen, onClose, onShowToast }) => {
  const isDay = useTimeBasedTheme();
  const { user } = useAuth();
  const myUid = user?.uid || '';

  const [activeTab, setActiveTab] = useState<FriendsTab>('sugestoes');
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [searchText, setSearchText] = useState('');

  const [myFriendIds, setMyFriendIds] = useState<string[]>([]);
  const [incomingIds, setIncomingIds] = useState<string[]>([]);
  const [outgoingIds, setOutgoingIds] = useState<string[]>([]);

  const [suggestions, setSuggestions] = useState<FriendUser[]>([]);
  const [incomingUsers, setIncomingUsers] = useState<FriendUser[]>([]);
  const [outgoingUsers, setOutgoingUsers] = useState<FriendUser[]>([]);
  const [friendUsers, setFriendUsers] = useState<FriendUser[]>([]);

  const [selectedUser, setSelectedUser] = useState<FriendUser | null>(null);
  const [busyIds, setBusyIds] = useState<Set<string>>(new Set());
  const [suggestionCursor, setSuggestionCursor] = useState<QueryDocumentSnapshot<DocumentData> | null>(null);
  const [hasMoreSuggestions, setHasMoreSuggestions] = useState(true);
  const [showSearchOnly, setShowSearchOnly] = useState(false);

  const requestSyncUnsubscribe = useRef<(() => void) | null>(null);

  const showToast = useCallback((msg: string) => onShowToast?.(msg), [onShowToast]);

  // ============================================================================
  // HOOK DE SINCRONIZAÇÃO DE PRESENÇA EM TEMPO REAL PARA A TELEMETRIA (/friends)
  // ============================================================================
  useEffect(() => {
    if (!isOpen || !myUid) return;

    const sessionRef = doc(db, 'social_active_sessions', myUid);

    // Quando a modal de amigos abre, força a rota na telemetria para /friends
    updateDoc(sessionRef, {
      pathName: '/friends',
      updatedAt: new Date().toISOString(),
    }).catch((err) => console.warn('Atualização de presença /friends (não crítico):', err));

    // Quando fecha ou desmonta a modal, devolve a rota para o caminho atual ou /clips
    return () => {
      if (myUid) {
        updateDoc(sessionRef, {
          pathName: window.location.pathname || '/clips',
          updatedAt: new Date().toISOString(),
        }).catch(() => {});
      }
    };
  }, [isOpen, myUid]);

  const setBusy = (id: string, busy: boolean) => {
    setBusyIds(prev => {
      const next = new Set(prev);
      if (busy) next.add(id);
      else next.delete(id);
      return next;
    });
  };

  const fetchUsersByIds = useCallback(async (ids: string[]): Promise<FriendUser[]> => {
    if (!ids.length) return [];
    const uniqueIds = [...new Set(ids)].filter(Boolean);
    const snaps = await Promise.all(uniqueIds.map(id => getDoc(doc(db, 'users', id))));
    return snaps
      .filter(s => s.exists())
      .map(s => normalizeUser(s.id, s.data()));
  }, []);

  const loadRelationships = useCallback(async () => {
    if (!myUid) return;
    setLoading(true);
    try {
      const meSnap = await getDoc(doc(db, 'users', myUid));
      const data = meSnap.exists() ? meSnap.data() : {};
      const friends: string[] = Array.isArray(data.friends) ? data.friends : [];
      const inReq: string[] = Array.isArray(data.incomingRequests) ? data.incomingRequests : [];
      const outReq: string[] = Array.isArray(data.outgoingRequests) ? data.outgoingRequests : [];

      setMyFriendIds(friends);
      setIncomingIds(inReq);
      setOutgoingIds(outReq);

      const [incomingList, outgoingList, friendsList] = await Promise.all([
        fetchUsersByIds(inReq),
        fetchUsersByIds(outReq),
        fetchUsersByIds(friends),
      ]);

      setIncomingUsers(incomingList);
      setOutgoingUsers(outgoingList);
      setFriendUsers(friendsList);
    } catch (e) {
      console.error('Erro ao carregar amigos:', e);
      showToast('Não foi possível atualizar os teus amigos.');
    } finally {
      setLoading(false);
    }
  }, [fetchUsersByIds, myUid, showToast]);

  const loadSuggestions = useCallback(async (reset = false) => {
    if (!myUid) return;

    if (reset) setRefreshing(true);
    else setLoadingMore(true);

    try {
      const excluded = new Set([
        myUid,
        ...myFriendIds,
        ...incomingIds,
        ...outgoingIds,
      ]);

      let q = query(
        collection(db, 'users'),
        orderBy('name'),
        limit(PAGE_SIZE),
      );

      if (!reset && suggestionCursor) {
        q = query(
          collection(db, 'users'),
          orderBy('name'),
          startAfter(suggestionCursor),
          limit(PAGE_SIZE),
        );
      }

      const snap = await getDocs(q);
      const page = snap.docs
        .map(d => normalizeUser(d.id, d.data()))
        .filter(u => !excluded.has(u.id));

      setSuggestions(prev => {
        if (reset) return page;
        const existing = new Set(prev.map(u => u.id));
        return [...prev, ...page.filter(u => !existing.has(u.id))];
      });

      setSuggestionCursor(snap.docs.length ? snap.docs[snap.docs.length - 1] : null);
      setHasMoreSuggestions(snap.docs.length === PAGE_SIZE);
    } catch (e) {
      console.error('Erro ao carregar sugestões:', e);
      if (reset) {
        try {
          const fallbackSnap = await getDocs(query(collection(db, 'users'), limit(PAGE_SIZE)));
          const excluded = new Set([myUid, ...myFriendIds, ...incomingIds, ...outgoingIds]);
          const page = fallbackSnap.docs
            .map(d => normalizeUser(d.id, d.data()))
            .filter(u => !excluded.has(u.id));
          setSuggestions(page);
          setSuggestionCursor(null);
          setHasMoreSuggestions(false);
        } catch (fallbackError) {
          console.error('Fallback de sugestões:', fallbackError);
          showToast('Não foi possível carregar sugestões.');
        }
      }
    } finally {
      setRefreshing(false);
      setLoadingMore(false);
    }
  }, [incomingIds, myFriendIds, myUid, outgoingIds, showToast, suggestionCursor]);

  useEffect(() => {
    if (!isOpen || !myUid) return;
    void loadRelationships();
  }, [isOpen, myUid, loadRelationships]);

  useEffect(() => {
    if (!isOpen || !myUid) return;
    setSuggestionCursor(null);
    setHasMoreSuggestions(true);
    void loadSuggestions(true);
  }, [isOpen, myUid]);

  // Sincronização em tempo real das coleções do utilizador atual.
  useEffect(() => {
    if (!isOpen || !myUid) return;

    const unsubscribe = onSnapshot(doc(db, 'users', myUid), async snap => {
      if (!snap.exists()) return;
      const data = snap.data();
      const friends: string[] = Array.isArray(data.friends) ? data.friends : [];
      const incoming: string[] = Array.isArray(data.incomingRequests) ? data.incomingRequests : [];
      const outgoing: string[] = Array.isArray(data.outgoingRequests) ? data.outgoingRequests : [];

      setMyFriendIds(friends);
      setIncomingIds(incoming);
      setOutgoingIds(outgoing);

      try {
        const [incomingList, outgoingList, friendsList] = await Promise.all([
          fetchUsersByIds(incoming),
          fetchUsersByIds(outgoing),
          fetchUsersByIds(friends),
        ]);
        setIncomingUsers(incomingList);
        setOutgoingUsers(outgoingList);
        setFriendUsers(friendsList);
      } catch (e) {
        console.error('Erro na sincronização dos amigos:', e);
      }
    });

    return unsubscribe;
  }, [fetchUsersByIds, isOpen, myUid]);

  useEffect(() => {
    return () => requestSyncUnsubscribe.current?.();
  }, []);

  const handleSendRequest = async (targetId: string) => {
    if (!myUid || busyIds.has(targetId) || myFriendIds.includes(targetId) || outgoingIds.includes(targetId)) return;
    setBusy(targetId, true);

    const previousSuggestions = suggestions;
    const target = suggestions.find(u => u.id === targetId);

    setSuggestions(prev => prev.filter(u => u.id !== targetId));
    setOutgoingIds(prev => [...new Set([...prev, targetId])]);
    if (target) setOutgoingUsers(prev => [...prev.filter(u => u.id !== targetId), target]);

    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'users', myUid), { outgoingRequests: arrayUnion(targetId) });
      batch.update(doc(db, 'users', targetId), { incomingRequests: arrayUnion(myUid) });
      await batch.commit();
      showToast('Pedido de amizade enviado!');
    } catch (e) {
      console.error(e);
      setSuggestions(previousSuggestions);
      setOutgoingIds(prev => prev.filter(id => id !== targetId));
      setOutgoingUsers(prev => prev.filter(u => u.id !== targetId));
      showToast('Erro ao enviar pedido.');
    } finally {
      setBusy(targetId, false);
    }
  };

  const handleCancelRequest = async (targetId: string) => {
    if (!myUid || busyIds.has(targetId)) return;
    setBusy(targetId, true);
    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'users', myUid), { outgoingRequests: arrayRemove(targetId) });
      batch.update(doc(db, 'users', targetId), { incomingRequests: arrayRemove(myUid) });
      await batch.commit();
      setOutgoingIds(prev => prev.filter(id => id !== targetId));
      setOutgoingUsers(prev => prev.filter(u => u.id !== targetId));
      showToast('Pedido cancelado.');
    } catch (e) {
      console.error(e);
      showToast('Não foi possível cancelar o pedido.');
    } finally {
      setBusy(targetId, false);
    }
  };

  const handleAcceptRequest = async (targetId: string) => {
    if (!myUid || busyIds.has(targetId)) return;
    setBusy(targetId, true);
    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'users', myUid), {
        incomingRequests: arrayRemove(targetId),
        friends: arrayUnion(targetId),
      });
      batch.update(doc(db, 'users', targetId), {
        outgoingRequests: arrayRemove(myUid),
        friends: arrayUnion(myUid),
      });
      await batch.commit();

      setIncomingIds(prev => prev.filter(id => id !== targetId));
      setMyFriendIds(prev => [...new Set([...prev, targetId])]);
      const acceptedUser = incomingUsers.find(u => u.id === targetId);
      setIncomingUsers(prev => prev.filter(u => u.id !== targetId));
      if (acceptedUser) setFriendUsers(prev => [...prev.filter(u => u.id !== targetId), acceptedUser]);
      showToast('Agora são amigos!');
    } catch (e) {
      console.error(e);
      showToast('Erro ao aceitar pedido.');
    } finally {
      setBusy(targetId, false);
    }
  };

  const handleDeclineRequest = async (targetId: string) => {
    if (!myUid || busyIds.has(targetId)) return;
    setBusy(targetId, true);
    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'users', myUid), { incomingRequests: arrayRemove(targetId) });
      batch.update(doc(db, 'users', targetId), { outgoingRequests: arrayRemove(myUid) });
      await batch.commit();
      setIncomingIds(prev => prev.filter(id => id !== targetId));
      setIncomingUsers(prev => prev.filter(u => u.id !== targetId));
      showToast('Pedido recusado.');
    } catch (e) {
      console.error(e);
      showToast('Não foi possível recusar o pedido.');
    } finally {
      setBusy(targetId, false);
    }
  };

  const filtered = useMemo(() => {
    const source = activeTab === 'sugestoes'
      ? suggestions
      : activeTab === 'recebidos'
        ? incomingUsers
        : activeTab === 'enviados'
          ? outgoingUsers
          : friendUsers;

    const term = searchText.trim().toLowerCase();
    if (!term) return source;

    return source.filter(u =>
      (u.name || '').toLowerCase().includes(term) ||
      (u.username || '').toLowerCase().includes(term) ||
      (u.bio || '').toLowerCase().includes(term)
    );
  }, [activeTab, friendUsers, incomingUsers, outgoingUsers, searchText, suggestions]);

  const counts = useMemo(() => ({
    suggestions: suggestions.length,
    incoming: incomingIds.length,
    outgoing: outgoingIds.length,
    friends: myFriendIds.length,
  }), [incomingIds.length, myFriendIds.length, outgoingIds.length, suggestions.length]);

  if (!isOpen) return null;

  const bgClass = isDay ? 'bg-white text-zinc-950' : 'bg-black text-white';
  const borderClass = isDay ? 'border-zinc-200' : 'border-zinc-800';
  const cardClass = isDay ? 'bg-white border-zinc-200' : 'bg-[#0b0b0b] border-zinc-800';
  const softClass = isDay ? 'bg-zinc-100' : 'bg-zinc-900';
  const mutedClass = isDay ? 'text-zinc-500' : 'text-zinc-400';

  const renderAvatar = (u: FriendUser, size = 'w-12 h-12') => (
    <div className={`${size} rounded-full bg-zinc-800 overflow-hidden shrink-0 border ${isDay ? 'border-zinc-200' : 'border-zinc-800'}`}>
      <img src={u.profileImage || avatarFallback(u.name)} alt="" className="w-full h-full object-cover" />
    </div>
  );

  const renderUserCard = (u: FriendUser, action: React.ReactNode) => (
    <article
      key={u.id}
      className={`group relative overflow-hidden rounded-3xl border transition-all duration-200 ${cardClass} hover:shadow-xl hover:-translate-y-0.5`}
    >
      <div className="h-16 bg-gradient-to-r from-red-600/20 via-purple-600/10 to-blue-600/20" />
      <div className="px-4 pb-4 -mt-6">
        <div className="flex items-end justify-between gap-2">
          <button onClick={() => setSelectedUser(u)} className="text-left">
            <div className="ring-4 ring-inherit rounded-full">{renderAvatar(u, 'w-14 h-14')}</div>
          </button>
          <button
            onClick={() => setSelectedUser(u)}
            className={`w-9 h-9 rounded-full flex items-center justify-center ${softClass}`}
            aria-label={`Abrir ${u.name || 'utilizador'}`}
          >
            <MoreVertical size={16} />
          </button>
        </div>

        <button onClick={() => setSelectedUser(u)} className="text-left w-full mt-2">
          <div className="flex items-center gap-1 min-w-0">
            <h3 className="font-black text-sm truncate">{u.name || 'Utilizador'}</h3>
            {u.verified && <Check size={13} className="text-blue-500 shrink-0" strokeWidth={3} />}
          </div>
          {u.username && <p className={`text-[10px] ${mutedClass}`}>@{u.username}</p>}
          <p className={`text-[10px] ${mutedClass} line-clamp-2 mt-1 min-h-[28px]`}>
            {u.bio || 'Membro da comunidade Bazar TV.'}
          </p>
        </button>

        <div className="flex items-center gap-2 mt-3">
          {action}
        </div>
      </div>
    </article>
  );

  const emptyState = () => (
    <div className="min-h-[42vh] flex flex-col items-center justify-center text-center px-6">
      <div className={`w-16 h-16 rounded-3xl flex items-center justify-center ${softClass} mb-4`}>
        <Users size={30} className="text-red-500" />
      </div>
      <h2 className="font-black text-sm">Nada por aqui ainda</h2>
      <p className={`text-xs ${mutedClass} max-w-sm mt-1`}>
        {activeTab === 'sugestoes'
          ? 'Quando houver novas pessoas para conhecer, elas aparecerão aqui.'
          : activeTab === 'recebidos'
            ? 'Não tens pedidos de amizade pendentes.'
            : activeTab === 'enviados'
              ? 'Não tens pedidos de amizade enviados.'
              : 'Os teus novos amigos aparecerão aqui.'}
      </p>
    </div>
  );

  return (
    <div
      className={`fixed inset-0 z-[500] ${bgClass} flex flex-col overflow-hidden`}
      style={{ paddingTop: 'env(safe-area-inset-top, 0px)', paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
    >
      <header className={`shrink-0 border-b ${borderClass} bg-inherit`}>
        <div className="max-w-6xl mx-auto w-full px-4 pt-4 pb-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <button onClick={onClose} className={`p-2.5 rounded-full ${softClass}`} aria-label="Voltar">
                <ArrowLeft size={18} />
              </button>
              <div className="min-w-0">
                <h1 className="text-lg font-black flex items-center gap-2 tracking-tight">
                  <Users size={19} className="text-red-500" /> Amigos
                </h1>
                <p className={`text-[10px] ${mutedClass}`}>A tua rede social no Bazar TV</p>
              </div>
            </div>

            <button
              onClick={() => { setRefreshing(true); void loadRelationships().finally(() => { void loadSuggestions(true); }); }}
              disabled={refreshing}
              className={`w-10 h-10 rounded-full flex items-center justify-center ${softClass} disabled:opacity-50`}
              title="Atualizar"
            >
              <RefreshCw size={16} className={refreshing ? 'animate-spin' : ''} />
            </button>
          </div>

          <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-2">
            {[
              ['Amigos', counts.friends],
              ['Recebidos', counts.incoming],
              ['Enviados', counts.outgoing],
              ['Sugestões', counts.suggestions],
            ].map(([label, value]) => (
              <div key={label as string} className={`rounded-2xl border px-3 py-2.5 ${cardClass}`}>
                <p className={`text-[9px] font-bold uppercase tracking-wider ${mutedClass}`}>{label}</p>
                <p className="text-lg font-black mt-0.5">{value}</p>
              </div>
            ))}
          </div>

          <div className={`mt-3 h-11 rounded-2xl border flex items-center gap-2 px-3 ${cardClass}`}>
            <Search size={17} className={mutedClass} />
            <input
              value={searchText}
              onChange={e => setSearchText(e.target.value)}
              placeholder="Pesquisar nome, @username ou perfil..."
              className="flex-1 bg-transparent text-xs outline-none"
              onFocus={() => setShowSearchOnly(true)}
            />
            {searchText && (
              <button onClick={() => setSearchText('')} className={mutedClass} aria-label="Limpar pesquisa">
                <X size={15} />
              </button>
            )}
          </div>
        </div>

        <div className={`max-w-6xl mx-auto w-full px-4 pb-3 overflow-x-auto ${showSearchOnly ? 'hidden sm:block' : ''}`}>
          <div className="flex gap-2 min-w-max">
            {([
              ['sugestoes', 'Sugestões'],
              ['recebidos', `Recebidos${counts.incoming ? ` · ${counts.incoming}` : ''}`],
              ['enviados', `Enviados${counts.outgoing ? ` · ${counts.outgoing}` : ''}`],
              ['amigos', `Amigos · ${counts.friends}`],
            ] as [FriendsTab, string][]).map(([id, label]) => (
              <button
                key={id}
                onClick={() => { setActiveTab(id); setShowSearchOnly(false); }}
                className={`px-4 py-2 rounded-full text-[11px] font-black whitespace-nowrap transition-all ${
                  activeTab === id
                    ? 'bg-red-600 text-white shadow-lg shadow-red-600/20'
                    : `${softClass}${mutedClass}`
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </header>

      <main className="flex-1 overflow-y-auto">
        <div className="max-w-6xl mx-auto w-full p-4 pb-10">
          {loading && !filtered.length ? (
            <div className="min-h-[45vh] flex items-center justify-center">
              <Loader2 size={24} className="animate-spin text-red-500" />
            </div>
          ) : filtered.length === 0 ? (
            emptyState()
          ) : (
            <>
              <div className="flex items-center justify-between mb-3">
                <div>
                  <p className="text-sm font-black">
                    {activeTab === 'sugestoes' ? 'Pessoas que podes conhecer' :
                     activeTab === 'recebidos' ? 'Pedidos recebidos' :
                     activeTab === 'enviados' ? 'Pedidos enviados' : 'Os teus amigos'}
                  </p>
                  <p className={`text-[10px] ${mutedClass}`}>{filtered.length} resultados visíveis</p>
                </div>
                {activeTab === 'sugestoes' && <Sparkles size={18} className="text-red-500" />}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {filtered.map(u => {
                  const busy = busyIds.has(u.id);

                  if (activeTab === 'sugestoes') {
                    return renderUserCard(u,
                      <button
                        onClick={() => void handleSendRequest(u.id)}
                        disabled={busy}
                        className="flex-1 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-[10px] font-black flex items-center justify-center gap-1.5 disabled:opacity-50"
                      >
                        {busy ? <Loader2 size={14} className="animate-spin" /> : <UserPlus size={14} />}
                        Adicionar amigo
                      </button>
                    );
                  }

                  if (activeTab === 'recebidos') {
                    return renderUserCard(u,
                      <>
                        <button
                          onClick={() => void handleAcceptRequest(u.id)}
                          disabled={busy}
                          className="flex-1 py-2.5 rounded-xl bg-red-600 text-white text-[10px] font-black flex items-center justify-center gap-1.5 disabled:opacity-50"
                        >
                          {busy ? <Loader2 size={14} className="animate-spin" /> : <UserCheck size={14} />}
                          Aceitar
                        </button>
                        <button
                          onClick={() => void handleDeclineRequest(u.id)}
                          disabled={busy}
                          className={`px-3 py-2.5 rounded-xl ${softClass} ${mutedClass}`}
                          title="Recusar"
                        >
                          <UserX size={15} />
                        </button>
                      </>
                    );
                  }

                  if (activeTab === 'enviados') {
                    return renderUserCard(u,
                      <button
                        onClick={() => void handleCancelRequest(u.id)}
                        disabled={busy}
                        className={`flex-1 py-2.5 rounded-xl ${softClass} text-[10px] font-black flex items-center justify-center gap-1.5 disabled:opacity-50`}
                      >
                        {busy ? <Loader2 size={14} className="animate-spin" /> : <Clock size={14} />}
                        Cancelar pedido
                      </button>
                    );
                  }

                  return renderUserCard(u,
                    <div className="flex-1 py-2.5 rounded-xl bg-green-500/10 text-green-500 text-[10px] font-black flex items-center justify-center gap-1.5">
                      <UserCheck size={14} /> Amigos
                    </div>
                  );
                })}
              </div>

              {activeTab === 'sugestoes' && hasMoreSuggestions && !searchText.trim() && (
                <div className="flex justify-center mt-6">
                  <button
                    onClick={() => void loadSuggestions(false)}
                    disabled={loadingMore}
                    className={`px-5 py-2.5 rounded-full border ${borderClass} ${softClass} text-xs font-black flex items-center gap-2 disabled:opacity-50`}
                  >
                    {loadingMore ? <Loader2 size={15} className="animate-spin" /> : <ChevronRight size={15} />}
                    Carregar mais pessoas
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </main>

      {selectedUser && (
        <div className="fixed inset-0 z-[900] bg-black flex flex-col text-white">
          <div className="relative flex-1 overflow-y-auto">
            <div className="h-48 sm:h-64 bg-gradient-to-br from-red-600/70 via-purple-700/50 to-blue-700/50" />
            <button
              onClick={() => setSelectedUser(null)}
              className="absolute top-4 left-4 p-3 rounded-full bg-black/50 text-white backdrop-blur-md"
              aria-label="Fechar perfil"
            >
              <ArrowLeft size={19} />
            </button>

            <div className="max-w-2xl mx-auto px-5 pb-10 -mt-14 relative">
              <img
                src={selectedUser.profileImage || avatarFallback(selectedUser.name)}
                alt=""
                className="w-28 h-28 rounded-full object-cover border-4 border-black shadow-2xl"
              />
              <div className="mt-4 flex items-start justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-2xl font-black">{selectedUser.name || 'Utilizador'}</h2>
                    {selectedUser.verified && <Check size={18} className="text-blue-400" strokeWidth={3} />}
                  </div>
                  {selectedUser.username && <p className="text-sm text-white/55">@{selectedUser.username}</p>}
                </div>
                <UserRound size={22} className="text-white/50" />
              </div>

              <p className="mt-5 text-sm text-white/75 leading-relaxed">
                {selectedUser.bio || 'Membro da comunidade Bazar TV.'}
              </p>

              <div className="grid grid-cols-2 gap-3 mt-6">
                <div className="rounded-2xl bg-white/10 border border-white/10 p-4">
                  <p className="text-[9px] uppercase font-bold text-white/45">Seguidores</p>
                  <p className="text-xl font-black mt-1">{selectedUser.followersCount || 0}</p>
                </div>
                <div className="rounded-2xl bg-white/10 border border-white/10 p-4">
                  <p className="text-[9px] uppercase font-bold text-white/45">Estado</p>
                  <p className="text-sm font-black mt-2">
                    {myFriendIds.includes(selectedUser.id) ? 'Amigo' : outgoingIds.includes(selectedUser.id) ? 'Pedido enviado' : 'Não conectado'}
                  </p>
                </div>
              </div>

              <div className="mt-6 flex gap-2">
                {myFriendIds.includes(selectedUser.id) ? (
                  <div className="flex-1 py-3 rounded-full bg-green-500 text-white text-xs font-black flex items-center justify-center gap-2">
                    <UserCheck size={16} /> Já são amigos
                  </div>
                ) : outgoingIds.includes(selectedUser.id) ? (
                  <button onClick={() => void handleCancelRequest(selectedUser.id)} className="flex-1 py-3 rounded-full bg-white text-black text-xs font-black flex items-center justify-center gap-2">
                    <Clock size={16} /> Cancelar pedido
                  </button>
                ) : incomingIds.includes(selectedUser.id) ? (
                  <button onClick={() => void handleAcceptRequest(selectedUser.id)} className="flex-1 py-3 rounded-full bg-red-600 text-white text-xs font-black flex items-center justify-center gap-2">
                    <UserCheck size={16} /> Aceitar pedido
                  </button>
                ) : (
                  <button onClick={() => void handleSendRequest(selectedUser.id)} className="flex-1 py-3 rounded-full bg-red-600 text-white text-xs font-black flex items-center justify-center gap-2">
                    <UserPlus size={16} /> Adicionar amigo
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default FriendsPage;