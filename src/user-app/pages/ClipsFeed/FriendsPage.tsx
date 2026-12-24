// FriendsPage.tsx — Bazar TV Social Relationships & Community Hub
import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { db } from '../../../shared/services/firebase';
import { useAuth } from '../../../modules/auth/auth.hooks';
import { triggerSocialNotification } from '../../../shared/services/NotificationService';
import { useModalBackHandler } from '../../../shared/hook/useModalBackHandler';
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
  setDoc,
  startAfter,
  writeBatch,
  type DocumentData,
  type QueryDocumentSnapshot,
} from 'firebase/firestore';
import {
  ArrowLeft,
  ArrowUpRight,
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
    const check = () => {
      const hour = new Date().getHours();
      setIsDayTime(hour >= 6 && hour < 19);
    };
    check();
    const interval = setInterval(check, 60000);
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
  const navigate = useNavigate();
  const { user, userData } = useAuth();
  const myUid = user?.uid || '';
  const myName = userData?.name || user?.displayName || 'Membro Bazar';
  const myAvatar = userData?.profileImage || user?.photoURL || '';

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

  const requestSyncUnsubscribe = useRef<(() => void) | null>(null);
  const showToast = useCallback((msg: string) => onShowToast?.(msg), [onShowToast]);

  const handleBackNavigation = useCallback(() => {
    if (selectedUser) {
      setSelectedUser(null);
      return;
    }
    onClose();
  }, [selectedUser, onClose]);

  useModalBackHandler(isOpen, handleBackNavigation, 'friends-hub');

  // Presença segura em active_sessions (com setDoc merge para nunca falhar com not-found)
  useEffect(() => {
    if (!isOpen || !myUid) return;
    const sessionRef = doc(db, 'active_sessions', myUid);

    setDoc(
      sessionRef,
      {
        uid: myUid,
        pathName: '/friends',
        currentRoute: '/friends',
        updatedAt: new Date().toISOString(),
      },
      { merge: true }
    ).catch(() => {});

    return () => {
      setDoc(
        sessionRef,
        {
          pathName: window.location.pathname || '/clips',
          currentRoute: window.location.pathname || '/clips',
          updatedAt: new Date().toISOString(),
        },
        { merge: true }
      ).catch(() => {});
    };
  }, [isOpen, myUid]);

  const setBusy = (id: string, busy: boolean) => {
    setBusyIds((prev) => {
      const next = new Set(prev);
      if (busy) next.add(id);
      else next.delete(id);
      return next;
    });
  };

  const fetchUsersByIds = useCallback(async (ids: string[]): Promise<FriendUser[]> => {
    if (!ids.length) return [];
    const uniqueIds = [...new Set(ids)].filter(Boolean);
    const snaps = await Promise.all(uniqueIds.map((id) => getDoc(doc(db, 'users', id))));
    return snaps.filter((s) => s.exists()).map((s) => normalizeUser(s.id, s.data()));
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

  const loadSuggestions = useCallback(
    async (reset = false) => {
      if (!myUid) return;
      if (reset) setRefreshing(true);
      else setLoadingMore(true);

      try {
        const excluded = new Set([myUid, ...myFriendIds, ...incomingIds, ...outgoingIds]);

        let q = query(collection(db, 'users'), orderBy('name'), limit(PAGE_SIZE));
        if (!reset && suggestionCursor) {
          q = query(
            collection(db, 'users'),
            orderBy('name'),
            startAfter(suggestionCursor),
            limit(PAGE_SIZE)
          );
        }

        const snap = await getDocs(q);
        const page = snap.docs
          .map((d) => normalizeUser(d.id, d.data()))
          .filter((u) => !excluded.has(u.id));

        setSuggestions((prev) => {
          if (reset) return page;
          const existing = new Set(prev.map((u) => u.id));
          return [...prev, ...page.filter((u) => !existing.has(u.id))];
        });

        setSuggestionCursor(snap.docs.length ? snap.docs[snap.docs.length - 1] : null);
        setHasMoreSuggestions(snap.docs.length === PAGE_SIZE);
      } catch {
        if (reset) {
          try {
            const fallbackSnap = await getDocs(query(collection(db, 'users'), limit(PAGE_SIZE)));
            const excluded = new Set([myUid, ...myFriendIds, ...incomingIds, ...outgoingIds]);
            setSuggestions(
              fallbackSnap.docs
                .map((d) => normalizeUser(d.id, d.data()))
                .filter((u) => !excluded.has(u.id))
            );
            setSuggestionCursor(null);
            setHasMoreSuggestions(false);
          } catch {
            showToast('Não foi possível carregar sugestões.');
          }
        }
      } finally {
        setRefreshing(false);
        setLoadingMore(false);
      }
    },
    [incomingIds, myFriendIds, myUid, outgoingIds, showToast, suggestionCursor]
  );

  useEffect(() => {
    if (!isOpen || !myUid) return;
    void loadRelationships();
  }, [isOpen, myUid, loadRelationships]);

  useEffect(() => {
    if (!isOpen || !myUid) return;
    setSuggestionCursor(null);
    setHasMoreSuggestions(true);
    void loadSuggestions(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, myUid]);

  useEffect(() => {
    if (!isOpen || !myUid) return;
    const unsubscribe = onSnapshot(
      doc(db, 'users', myUid),
      async (snap) => {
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
      },
      (err) => {
        if (err.code !== 'permission-denied') {
          console.warn('Erro ao sincronizar relações de amizade:', err.message);
        }
      }
    );
    return unsubscribe;
  }, [fetchUsersByIds, isOpen, myUid]);

  useEffect(() => () => requestSyncUnsubscribe.current?.(), []);

  const getRelationLabel = (targetId: string): string => {
    if (myFriendIds.includes(targetId)) return 'Amigos mútuos';
    if (incomingIds.includes(targetId)) return 'Pedido recebido';
    if (outgoingIds.includes(targetId)) return 'Pedido enviado';
    return 'Sugestão';
  };

  const handleSendRequest = async (targetId: string) => {
    if (!myUid || busyIds.has(targetId) || myFriendIds.includes(targetId) || outgoingIds.includes(targetId)) return;
    setBusy(targetId, true);

    const previousSuggestions = suggestions;
    const target = suggestions.find((u) => u.id === targetId);

    setSuggestions((prev) => prev.filter((u) => u.id !== targetId));
    setOutgoingIds((prev) => [...new Set([...prev, targetId])]);
    if (target) setOutgoingUsers((prev) => [...prev.filter((u) => u.id !== targetId), target]);

    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'users', myUid), { outgoingRequests: arrayUnion(targetId) });
      batch.update(doc(db, 'users', targetId), { incomingRequests: arrayUnion(myUid) });
      await batch.commit();

      void triggerSocialNotification(targetId, 'friend_request', myUid, myName, myAvatar, {
        textPreview: 'Enviou-te um pedido de amizade.',
      });

      showToast('Pedido de amizade enviado!');
    } catch (e) {
      console.error(e);
      setSuggestions(previousSuggestions);
      setOutgoingIds((prev) => prev.filter((id) => id !== targetId));
      setOutgoingUsers((prev) => prev.filter((u) => u.id !== targetId));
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
      setOutgoingIds((prev) => prev.filter((id) => id !== targetId));
      setOutgoingUsers((prev) => prev.filter((u) => u.id !== targetId));
      showToast('Pedido cancelado.');
    } catch {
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

      setIncomingIds((prev) => prev.filter((id) => id !== targetId));
      setMyFriendIds((prev) => [...new Set([...prev, targetId])]);
      const acceptedUser = incomingUsers.find((u) => u.id === targetId);
      setIncomingUsers((prev) => prev.filter((u) => u.id !== targetId));
      if (acceptedUser) setFriendUsers((prev) => [...prev.filter((u) => u.id !== targetId), acceptedUser]);

      void triggerSocialNotification(targetId, 'friend_accepted', myUid, myName, myAvatar, {
        textPreview: 'Aceitou o teu pedido de amizade!',
      });

      showToast('Agora são amigos!');
    } catch {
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
      setIncomingIds((prev) => prev.filter((id) => id !== targetId));
      setIncomingUsers((prev) => prev.filter((u) => u.id !== targetId));
      showToast('Pedido recusado.');
    } catch {
      showToast('Não foi possível recusar o pedido.');
    } finally {
      setBusy(targetId, false);
    }
  };

  const handleUnfriend = async (targetId: string) => {
    if (!myUid || busyIds.has(targetId)) return;
    setBusy(targetId, true);
    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'users', myUid), { friends: arrayRemove(targetId) });
      batch.update(doc(db, 'users', targetId), { friends: arrayRemove(myUid) });
      await batch.commit();
      setMyFriendIds((prev) => prev.filter((id) => id !== targetId));
      setFriendUsers((prev) => prev.filter((u) => u.id !== targetId));
      showToast('Amizade removida.');
    } catch {
      showToast('Erro ao remover amizade.');
    } finally {
      setBusy(targetId, false);
    }
  };

  const openFullProfile = (targetId: string) => {
    setSelectedUser(null);
    onClose();
    navigate(`/profile/${targetId}`);
  };

  const filtered = useMemo(() => {
    const source =
      activeTab === 'sugestoes'
        ? suggestions
        : activeTab === 'recebidos'
        ? incomingUsers
        : activeTab === 'enviados'
        ? outgoingUsers
        : friendUsers;

    const term = searchText.trim().toLowerCase();
    if (!term) return source;
    return source.filter(
      (u) =>
        (u.name || '').toLowerCase().includes(term) ||
        (u.username || '').toLowerCase().includes(term) ||
        (u.bio || '').toLowerCase().includes(term)
    );
  }, [activeTab, friendUsers, incomingUsers, outgoingUsers, searchText, suggestions]);

  const counts = useMemo(
    () => ({
      suggestions: suggestions.length,
      incoming: incomingIds.length,
      outgoing: outgoingIds.length,
      friends: myFriendIds.length,
    }),
    [incomingIds.length, myFriendIds.length, outgoingIds.length, suggestions.length]
  );

  if (!isOpen) return null;

  const bgClass = isDay ? 'bg-[#f6f7f9] text-zinc-950' : 'bg-[#08080a] text-white';
  const borderClass = isDay ? 'border-zinc-200' : 'border-white/[0.08]';
  const cardClass = isDay ? 'bg-white border-zinc-200' : 'bg-[#111114] border-white/[0.08]';
  const softClass = isDay ? 'bg-zinc-100' : 'bg-white/[0.07]';
  const mutedClass = isDay ? 'text-zinc-500' : 'text-zinc-400';

  const renderAvatar = (u: FriendUser, size = 'w-14 h-14') => (
    <div className={`${size} rounded-full bg-zinc-800 overflow-hidden shrink-0 border ${borderClass}`}>
      <img
        src={u.profileImage || avatarFallback(u.name)}
        alt={u.name || 'Utilizador'}
        referrerPolicy="no-referrer"
        className="w-full h-full object-cover"
      />
    </div>
  );

  const renderUserCard = (u: FriendUser, action: React.ReactNode) => (
    <article
      key={u.id}
      className={`group relative overflow-hidden rounded-3xl border transition-all duration-200 ${cardClass}`}
    >
      <div className="h-14 bg-gradient-to-r from-red-600/20 via-orange-500/10 to-zinc-500/10" />
      <div className="px-4 pb-4 -mt-6">
        <div className="flex items-end justify-between gap-2">
          <button type="button" onClick={() => setSelectedUser(u)} className="text-left">
            {renderAvatar(u, 'w-14 h-14')}
          </button>
          <div className="flex items-center gap-1.5">
            <span className={`text-[10px] font-bold ${mutedClass}`}>
              {getRelationLabel(u.id)}
            </span>
            <button
              type="button"
              onClick={() => setSelectedUser(u)}
              className={`w-9 h-9 rounded-full flex items-center justify-center ${softClass}`}
              aria-label={`Ver ${u.name || 'utilizador'}`}
            >
              <MoreVertical size={15} />
            </button>
          </div>
        </div>

        <button type="button" onClick={() => setSelectedUser(u)} className="text-left w-full mt-2.5">
          <div className="flex items-center gap-1 min-w-0">
            <h3 className="font-black text-sm truncate">{u.name || 'Utilizador'}</h3>
            {u.verified && <Check size={13} className="text-blue-500 shrink-0" strokeWidth={3} />}
          </div>
          <p className={`text-[11px] ${mutedClass} truncate`}>
            {u.username ? `@${u.username}` : 'Membro Bazar Social'} ·{' '}
            <span className="tabular-nums">{u.followersCount || 0}</span> seguidores
          </p>
          <p className={`text-xs ${mutedClass} line-clamp-2 mt-1.5 min-h-[32px]`}>
            {u.bio || 'Membro da comunidade Bazar Social.'}
          </p>
        </button>

        <div className="flex items-center gap-2 mt-3.5">{action}</div>
      </div>
    </article>
  );

  return (
    <div
      className={`fixed inset-0 z-[500] h-[100dvh] ${bgClass} flex flex-col overflow-hidden`}
      style={{
        paddingTop: 'env(safe-area-inset-top, 0px)',
        paddingBottom: 'env(safe-area-inset-bottom, 0px)',
      }}
    >
      <header
        className={`shrink-0 border-b ${borderClass} ${
          isDay ? 'bg-white/95' : 'bg-[#0b0b0d]/95'
        } backdrop-blur-xl`}
      >
        <div className="max-w-6xl mx-auto w-full px-4 pt-3 pb-3 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={onClose}
                className={`min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center ${softClass}`}
                aria-label="Voltar"
              >
                <ArrowLeft size={19} />
              </button>
              <div className="min-w-0">
                <h1 className="text-lg sm:text-xl font-black flex items-center gap-2 tracking-tight">
                  <Users size={19} className="text-red-500" /> Amigos & Conexões
                </h1>
                <p className={`text-xs ${mutedClass} tabular-nums`}>
                  {counts.friends} amigos · {counts.incoming} recebidos · {counts.outgoing} enviados
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setRefreshing(true);
                void loadRelationships().finally(() => void loadSuggestions(true));
              }}
              disabled={refreshing}
              className={`min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center ${softClass} disabled:opacity-50`}
              title="Atualizar"
            >
              <RefreshCw size={17} className={refreshing ? 'animate-spin' : ''} />
            </button>
          </div>

          <div className={`h-11 rounded-2xl border flex items-center gap-2.5 px-3.5 ${cardClass}`}>
            <Search size={17} className={mutedClass} />
            <input
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder="Pesquisar por nome, @username ou bio..."
              className="flex-1 bg-transparent text-xs sm:text-sm outline-none"
            />
            {searchText && (
              <button type="button" onClick={() => setSearchText('')} className={mutedClass} aria-label="Limpar">
                <X size={16} />
              </button>
            )}
          </div>

          <div className="flex gap-2 overflow-x-auto no-scrollbar">
            {(
              [
                ['sugestoes', `Descobrir · ${counts.suggestions}`],
                ['recebidos', `Recebidos${counts.incoming ? ` · ${counts.incoming}` : ''}`],
                ['enviados', `Enviados${counts.outgoing ? ` · ${counts.outgoing}` : ''}`],
                ['amigos', `Amigos · ${counts.friends}`],
              ] as [FriendsTab, string][]
            ).map(([id, label]) => (
              <button
                type="button"
                key={id}
                onClick={() => setActiveTab(id)}
                className={`px-4 py-2 min-h-[38px] rounded-full text-xs font-black whitespace-nowrap transition tabular-nums ${
                  activeTab === id
                    ? 'bg-red-600 text-white shadow-sm'
                    : `${softClass} ${mutedClass}`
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
            <div className="min-h-[42vh] flex flex-col items-center justify-center text-center px-6">
              <div className={`w-16 h-16 rounded-3xl flex items-center justify-center ${softClass} mb-4`}>
                <Users size={28} className="text-red-500" />
              </div>
              <h2 className="font-black text-base">Nada por aqui ainda</h2>
              <p className={`text-xs ${mutedClass} max-w-sm mt-1`}>
                {activeTab === 'sugestoes'
                  ? 'Novos membros para adicionar aparecerão aqui.'
                  : activeTab === 'recebidos'
                  ? 'Não tens pedidos de amizade pendentes.'
                  : activeTab === 'enviados'
                  ? 'Não tens pedidos enviados a aguardar resposta.'
                  : 'Quando aceitares um pedido, os teus amigos aparecem aqui.'}
              </p>
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between mb-3">
                <div>
                  <p className="text-sm font-black">
                    {activeTab === 'sugestoes'
                      ? 'Pessoas para conectar'
                      : activeTab === 'recebidos'
                      ? 'Pedidos recebidos'
                      : activeTab === 'enviados'
                      ? 'A aguardar resposta'
                      : 'Os teus amigos'}
                  </p>
                  <p className={`text-xs ${mutedClass} tabular-nums`}>{filtered.length} perfis</p>
                </div>
                {activeTab === 'sugestoes' && <Sparkles size={17} className="text-red-500" />}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                {filtered.map((u) => {
                  const busy = busyIds.has(u.id);

                  if (activeTab === 'sugestoes') {
                    return renderUserCard(
                      u,
                      <>
                        <button
                          type="button"
                          onClick={() => void handleSendRequest(u.id)}
                          disabled={busy}
                          className="flex-1 min-h-[40px] rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-black flex items-center justify-center gap-1.5 disabled:opacity-50"
                        >
                          {busy ? <Loader2 size={14} className="animate-spin" /> : <UserPlus size={14} />}
                          Adicionar
                        </button>
                        <button
                          type="button"
                          onClick={() => openFullProfile(u.id)}
                          className={`px-3 min-h-[40px] rounded-xl ${softClass} text-xs font-bold`}
                          title="Abrir perfil"
                        >
                          <ArrowUpRight size={15} />
                        </button>
                      </>
                    );
                  }

                  if (activeTab === 'recebidos') {
                    return renderUserCard(
                      u,
                      <>
                        <button
                          type="button"
                          onClick={() => void handleAcceptRequest(u.id)}
                          disabled={busy}
                          className="flex-1 min-h-[40px] rounded-xl bg-red-600 text-white text-xs font-black flex items-center justify-center gap-1.5 disabled:opacity-50"
                        >
                          {busy ? <Loader2 size={14} className="animate-spin" /> : <UserCheck size={14} />}
                          Aceitar
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDeclineRequest(u.id)}
                          disabled={busy}
                          className={`px-3.5 min-h-[40px] rounded-xl ${softClass} ${mutedClass}`}
                          title="Recusar"
                        >
                          <UserX size={15} />
                        </button>
                      </>
                    );
                  }

                  if (activeTab === 'enviados') {
                    return renderUserCard(
                      u,
                      <button
                        type="button"
                        onClick={() => void handleCancelRequest(u.id)}
                        disabled={busy}
                        className={`flex-1 min-h-[40px] rounded-xl ${softClass} text-xs font-black flex items-center justify-center gap-1.5 disabled:opacity-50`}
                      >
                        {busy ? <Loader2 size={14} className="animate-spin" /> : <Clock size={14} />}
                        Cancelar pedido
                      </button>
                    );
                  }

                  return renderUserCard(
                    u,
                    <>
                      <button
                        type="button"
                        onClick={() => openFullProfile(u.id)}
                        className="flex-1 min-h-[40px] rounded-xl bg-emerald-500/12 text-emerald-500 text-xs font-black flex items-center justify-center gap-1.5"
                      >
                        <UserCheck size={14} /> Ver perfil
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleUnfriend(u.id)}
                        disabled={busy}
                        className={`px-3.5 min-h-[40px] rounded-xl ${softClass} ${mutedClass}`}
                        title="Remover amigo"
                      >
                        <UserX size={15} />
                      </button>
                    </>
                  );
                })}
              </div>

              {activeTab === 'sugestoes' && hasMoreSuggestions && !searchText.trim() && (
                <div className="flex justify-center mt-6">
                  <button
                    type="button"
                    onClick={() => void loadSuggestions(false)}
                    disabled={loadingMore}
                    className={`px-5 py-2.5 min-h-[44px] rounded-full border ${borderClass} ${softClass} text-xs font-black flex items-center gap-2 disabled:opacity-50`}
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

      {/* PERFIL RÁPIDO EM ECRÃ INTEIRO */}
      {selectedUser && (
        <div className="fixed inset-0 z-[900] h-[100dvh] bg-[#08080a] flex flex-col text-white">
          <div className="relative flex-1 overflow-y-auto">
            <div className="h-44 sm:h-60 bg-gradient-to-br from-red-600/60 via-zinc-900 to-black" />
            <button
              type="button"
              onClick={() => setSelectedUser(null)}
              className="absolute top-4 left-4 min-w-[44px] min-h-[44px] rounded-full bg-black/55 text-white backdrop-blur-md flex items-center justify-center"
              style={{ top: 'max(env(safe-area-inset-top), 16px)' }}
              aria-label="Fechar"
            >
              <ArrowLeft size={19} />
            </button>

            <div className="max-w-2xl mx-auto px-5 pb-10 -mt-14 relative">
              <img
                src={selectedUser.profileImage || avatarFallback(selectedUser.name)}
                alt={selectedUser.name || 'Utilizador'}
                referrerPolicy="no-referrer"
                className="w-28 h-28 rounded-full object-cover border-4 border-[#08080a] shadow-2xl"
              />
              <div className="mt-4">
                <div className="flex items-center gap-2">
                  <h2 className="text-2xl font-black">{selectedUser.name || 'Utilizador'}</h2>
                  {selectedUser.verified && <Check size={18} className="text-blue-400" strokeWidth={3} />}
                </div>
                {selectedUser.username && <p className="text-sm text-white/60">@{selectedUser.username}</p>}
              </div>

              <p className="mt-4 text-sm text-white/80 leading-relaxed">
                {selectedUser.bio || 'Membro da comunidade Bazar Social.'}
              </p>

              <div className="grid grid-cols-2 gap-3 mt-6">
                <div className="rounded-2xl bg-white/[0.06] border border-white/10 p-4">
                  <p className="text-[11px] uppercase font-bold text-white/50">Seguidores</p>
                  <p className="text-xl font-black tabular-nums mt-1">{selectedUser.followersCount || 0}</p>
                </div>
                <div className="rounded-2xl bg-white/[0.06] border border-white/10 p-4">
                  <p className="text-[11px] uppercase font-bold text-white/50">Relação</p>
                  <p className="text-sm font-black mt-2">{getRelationLabel(selectedUser.id)}</p>
                </div>
              </div>

              <div className="mt-6 flex flex-col sm:flex-row gap-2.5">
                {myFriendIds.includes(selectedUser.id) ? (
                  <button
                    type="button"
                    onClick={() => void handleUnfriend(selectedUser.id)}
                    className="flex-1 min-h-[46px] rounded-full bg-white/10 hover:bg-white/15 text-white text-xs font-black flex items-center justify-center gap-2"
                  >
                    <UserX size={16} /> Remover amizade
                  </button>
                ) : outgoingIds.includes(selectedUser.id) ? (
                  <button
                    type="button"
                    onClick={() => void handleCancelRequest(selectedUser.id)}
                    className="flex-1 min-h-[46px] rounded-full bg-white text-black text-xs font-black flex items-center justify-center gap-2"
                  >
                    <Clock size={16} /> Cancelar pedido
                  </button>
                ) : incomingIds.includes(selectedUser.id) ? (
                  <button
                    type="button"
                    onClick={() => void handleAcceptRequest(selectedUser.id)}
                    className="flex-1 min-h-[46px] rounded-full bg-red-600 text-white text-xs font-black flex items-center justify-center gap-2"
                  >
                    <UserCheck size={16} /> Aceitar pedido
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => void handleSendRequest(selectedUser.id)}
                    className="flex-1 min-h-[46px] rounded-full bg-red-600 text-white text-xs font-black flex items-center justify-center gap-2"
                  >
                    <UserPlus size={16} /> Adicionar amigo
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => openFullProfile(selectedUser.id)}
                  className="flex-1 min-h-[46px] rounded-full border border-white/20 text-white text-xs font-black flex items-center justify-center gap-2 hover:bg-white/10"
                >
                  Abrir perfil completo <ArrowUpRight size={16} />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default FriendsPage;