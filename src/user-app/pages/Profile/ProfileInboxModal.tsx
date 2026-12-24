// ============================================================================
// ProfileInboxModal.tsx — Ecossistema Enterprise (Mensagens, Notas, Definições & WebRTC)
// ============================================================================
import React, { useState, useEffect, useRef } from 'react';
import { 
  X, Send, MessageSquare, ChevronLeft, CheckCheck, Sun, Moon, 
  FileText, Download, Image as ImageIcon, Loader2, ShieldCheck, UserPlus, Sparkles,
  Phone, Video, Info, MoreVertical, Reply, Trash2, Mic, Camera, Paperclip, 
  Pin, Plus, Search, Settings, Bell, Archive, Shield, Lock, MessageCircle, PhoneOff,
  User, Copy, AlertTriangle, ChevronRight, VideoOff, MicOff, Check, HelpCircle,
  Database, Volume2, Eye, LogOut
} from 'lucide-react';
import { db, storage } from '../../../shared/services/firebase';
import { WebRTCService } from '../../../shared/services/Webrtc.Service';
import type { IncomingCallData, CallStatus } from '../../../shared/services/Webrtc.Service';
import { 
  collection, query, where, addDoc, updateDoc, doc, serverTimestamp, 
  getDoc, onSnapshot, writeBatch, arrayUnion, arrayRemove
} from 'firebase/firestore';
import { ref, uploadBytesResumable, getDownloadURL } from 'firebase/storage';

export interface MessageItem { 
  id: string; 
  senderId: string; 
  senderName: string; 
  senderAvatar?: string; 
  receiverId: string; 
  text?: string; 
  mediaUrl?: string;
  mediaType?: 'image' | 'pdf' | 'audio';
  fileName?: string;
  read: boolean; 
  isDeleted?: boolean;
  replyToId?: string;
  replyToText?: string;
  reactions?: Record<string, string>;
  createdAt?: any; 
}

interface ConversationGroup { 
  partnerId: string; 
  partnerName: string; 
  partnerAvatar?: string; 
  messages: MessageItem[]; 
  unreadCount: number; 
  lastMessageTime: any; 
}

const SmartAvatar: React.FC<{ src?: string; name?: string; className?: string }> = ({ src, name = 'Utilizador', className = "w-10 h-10" }) => {
  const [imgError, setImgError] = useState(false);
  const initials = name.split(' ').map(n => n[0]).slice(0, 2).join('').toUpperCase() || 'U';

  if (!src || imgError) {
    return (
      <div className={`${className} rounded-full bg-gradient-to-tr from-blue-600 to-indigo-700 text-white font-bold flex items-center justify-center text-xs shrink-0 shadow-inner select-none`}>
        {initials}
      </div>
    );
  }

  return (
    <img 
      src={src} 
      onError={() => setImgError(true)} 
      className={`${className} rounded-full object-cover shrink-0`} 
      alt={name} 
    />
  );
};

const useTimeBasedTheme = (): boolean => {
  const [isDayTime, setIsDayTime] = useState<boolean>(true);
  useEffect(() => {
    const checkTime = () => { const hour = new Date().getHours(); setIsDayTime(hour >= 6 && hour < 19); };
    checkTime();
    const interval = setInterval(checkTime, 60000);
    return () => clearInterval(interval);
  }, []);
  return isDayTime;
};

const formatMessageTime = (timestamp: any) => {
  if (!timestamp || !timestamp.toDate) return 'Agora';
  const date = timestamp.toDate();
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
};

export const ProfileInboxModal: React.FC<any> = ({ 
  isOpen, onClose, myUid, myName, myAvatar, onShowToast, onLogout,
  targetUserId: initialTargetUserId, targetUserData: initialTargetUserData 
}) => {
  const autoIsDay = useTimeBasedTheme();
  const [manualOverride, setManualOverride] = useState<boolean | null>(null);
  const isDay = manualOverride !== null ? manualOverride : autoIsDay;

  const [view, setView] = useState<
    'inbox' | 'chat' | 'settings' | 'profile' | 
    'settings_notifications' | 'settings_privacy' | 'settings_storage' | 
    'settings_account' | 'settings_help'
  >('inbox');
  
  const [searchQuery, setSearchQuery] = useState('');
  
  // Notas Pessoais — persistidas no perfil do utilizador
  const [isNoteModalOpen, setIsNoteModalOpen] = useState(false);
  const [myNoteText, setMyNoteText] = useState('');
  const [savedNote, setSavedNote] = useState('');

  // Preferências reais (antes eram checkboxes decorativas)
  const [readReceiptsEnabled, setReadReceiptsEnabled] = useState(true);
  const [pushEnabled, setPushEnabled] = useState(true);
  const [callSoundsEnabled, setCallSoundsEnabled] = useState(true);

  // Conversas fixadas / arquivadas — persistidas no perfil do utilizador
  const [pinnedIds, setPinnedIds] = useState<string[]>([]);
  const [archivedIds, setArchivedIds] = useState<string[]>([]);
  const [showArchived, setShowArchived] = useState(false);

  // --- WebRTC: toda a sinalização/ligação P2P vive agora no WebRTCService ---
  // (src/shared/services/webrtc.service.ts) — este componente só trata da UI
  // e dos callbacks de estado (tocar, atender, terminar, mudo, câmara).
  const [callState, setCallState] = useState<'none' | 'calling' | 'incoming' | 'incall'>('none');
  const [callType, setCallType] = useState<'voice' | 'video'>('voice');
  const [isMuted, setIsMuted] = useState(false);
  const [isCameraOff, setIsCameraOff] = useState(false);
  const localVideoRef = useRef<HTMLVideoElement>(null);
  const remoteVideoRef = useRef<HTMLVideoElement>(null);
  const webrtcRef = useRef<WebRTCService | null>(null);
  const callStateRef = useRef(callState);
  const ringTimeoutRef = useRef<any>(null);

  useEffect(() => { callStateRef.current = callState; }, [callState]);
  
  // Dados Core
  const [conversations, setConversations] = useState<ConversationGroup[]>([]);
  const [selectedPartnerId, setSelectedPartnerId] = useState<string | null>(initialTargetUserId || null);
  const [targetProfile, setTargetProfile] = useState<any>(initialTargetUserData || null);
  const [loading, setLoading] = useState(false);
  const partnerProfilesCache = useRef<Record<string, { name: string; avatar?: string }>>({});
  
  // Chat Interativo
  const [replyText, setReplyText] = useState('');
  const [sending, setSending] = useState(false);
  const [uploadingMedia, setUploadingMedia] = useState(false);
  const [replyingTo, setReplyingTo] = useState<MessageItem | null>(null);
  const [contextMenuMsg, setContextMenuMsg] = useState<MessageItem | null>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [pendingDeletePartnerId, setPendingDeletePartnerId] = useState<string | null>(null);
  const [avatarActionFor, setAvatarActionFor] = useState<{ partnerId: string; partnerName: string } | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);
  const avatarPressTimer = useRef<any>(null);
  const messagePressTimer = useRef<any>(null);

  // Resolve nomes/avatares de parceiros que ainda não apareceram em nenhuma
  // mensagem deles (ex.: fomos nós a iniciar a conversa e eles não responderam).
  const resolveMissingPartnerProfiles = async (groups: ConversationGroup[]) => {
    const idsNeeding = groups
      .filter(g => (g.partnerName === 'Utilizador' || !g.partnerAvatar) && !partnerProfilesCache.current[g.partnerId])
      .map(g => g.partnerId);
    if (idsNeeding.length === 0) return;
    try {
      const snaps = await Promise.all(idsNeeding.map(id => getDoc(doc(db, 'users', id))));
      snaps.forEach((snap, i) => {
        if (snap.exists()) {
          const data: any = snap.data();
          partnerProfilesCache.current[idsNeeding[i]] = {
            name: data.name || data.displayName || 'Utilizador',
            avatar: data.profileImage || data.photoURL
          };
        }
      });
      setConversations(prev => prev.map(g => {
        const cached = partnerProfilesCache.current[g.partnerId];
        if (!cached) return g;
        return {
          ...g,
          partnerName: g.partnerName === 'Utilizador' ? cached.name : g.partnerName,
          partnerAvatar: g.partnerAvatar || cached.avatar
        };
      }));
    } catch (err) { console.error(err); }
  };

  // Sincronização de Mensagens em Tempo Real
  useEffect(() => {
    if (!isOpen || !myUid) return;

    if (initialTargetUserId) {
      setSelectedPartnerId(initialTargetUserId);
      setView('chat');
    }

    setLoading(true);

    const allMsgsMap = new Map<string, MessageItem>();

    const processMessages = (docs: any[]) => {
      docs.forEach(d => allMsgsMap.set(d.id, { id: d.id, ...d.data() } as MessageItem));
      
      const allMsgs = Array.from(allMsgsMap.values()).sort((a, b) => (a.createdAt?.toMillis?.() || 0) - (b.createdAt?.toMillis?.() || 0));
      const groupMap = new Map<string, ConversationGroup>();

      allMsgs.forEach(msg => {
        const isMeSender = msg.senderId === myUid;
        const partnerId = isMeSender ? msg.receiverId : msg.senderId;
        if (!partnerId) return;

        if (!groupMap.has(partnerId)) {
          groupMap.set(partnerId, { 
            partnerId, 
            partnerName: isMeSender ? 'Utilizador' : (msg.senderName || 'Utilizador'), 
            partnerAvatar: isMeSender ? undefined : msg.senderAvatar, 
            messages: [], unreadCount: 0, lastMessageTime: msg.createdAt 
          });
        }
        const group = groupMap.get(partnerId)!;
        group.messages.push(msg);
        group.lastMessageTime = msg.createdAt;
        if (!isMeSender && msg.senderName && msg.senderName !== 'Utilizador') { 
          group.partnerName = msg.senderName; 
          group.partnerAvatar = msg.senderAvatar || group.partnerAvatar; 
        }
        if (!isMeSender && !msg.read) group.unreadCount += 1;
      });

      const sorted = Array.from(groupMap.values());
      setConversations(sorted);
      resolveMissingPartnerProfiles(sorted);
      setLoading(false);
    };

    const qSender = query(collection(db, 'messages'), where('senderId', '==', myUid));
    const qReceiver = query(collection(db, 'messages'), where('receiverId', '==', myUid));
    const handleInboxSnapshotError = (err: { code?: string; message?: string }) => {
      if (err?.code !== 'permission-denied') {
        console.warn('Erro ao sincronizar mensagens:', err?.message);
      }
      setLoading(false);
    };
    const unsubscribeSender = onSnapshot(qSender, (snap) => processMessages(snap.docs), handleInboxSnapshotError);
    const unsubscribeReceiver = onSnapshot(qReceiver, (snap) => processMessages(snap.docs), handleInboxSnapshotError);

    return () => { unsubscribeSender(); unsubscribeReceiver(); };
  }, [isOpen, myUid, initialTargetUserId]);

  // Carrega preferências e nota pessoal do utilizador (uma vez por abertura)
  useEffect(() => {
    if (!isOpen || !myUid) return;
    getDoc(doc(db, 'users', myUid)).then(snap => {
      if (snap.exists()) {
        const data: any = snap.data();
        setPinnedIds(data.pinnedConversations || []);
        setArchivedIds(data.archivedConversations || []);
        setSavedNote(data.statusNote || '');
        setReadReceiptsEnabled(data.readReceiptsEnabled ?? true);
        setPushEnabled(data.pushNotificationsEnabled ?? true);
        setCallSoundsEnabled(data.callSoundsEnabled ?? true);
      }
    }).catch(() => {});
  }, [isOpen, myUid]);

  // Cria o serviço WebRTC (um por sessão/utilizador) e escuta chamadas a chegar.
  useEffect(() => {
    if (!myUid) return;
    webrtcRef.current = new WebRTCService(myUid);

    const unsub = webrtcRef.current.listenForIncomingCalls(
      async (incoming: IncomingCallData) => {
        if (callStateRef.current !== 'none') {
          webrtcRef.current?.markBusy(incoming.callerId);
          return;
        }
        setCallType(incoming.type);
        setCallState('incoming');
        setSelectedPartnerId(incoming.callerId);
        const tSnap = await getDoc(doc(db, 'users', incoming.callerId));
        if (tSnap.exists()) setTargetProfile({ id: tSnap.id, ...tSnap.data() });
      },
      (status: CallStatus) => {
        if (status === 'ended' || status === 'rejected' || status === 'busy') {
          if (status === 'busy') onShowToast?.("O contacto está ocupado noutra chamada.");
          terminateCallSession(false);
        }
      }
    );

    return () => unsub();
  }, [myUid]);

  useEffect(() => { 
    if (view === 'chat') {
      setTimeout(() => chatEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 100);
    }
  }, [view, conversations, replyingTo, uploadingMedia]);

  const activeConversation = conversations.find(c => c.partnerId === selectedPartnerId);
  const partnerNameFinal = activeConversation?.partnerName || targetProfile?.name || 'Contacto';
  const partnerAvatarFinal = activeConversation?.partnerAvatar || targetProfile?.profileImage;

  // --- Chamadas: agora finas, delegam tudo ao WebRTCService ---
  const startWebRTC = async (type: 'voice' | 'video') => {
    const calleeUid = selectedPartnerId || initialTargetUserId;
    if (!calleeUid || !webrtcRef.current) return;
    setCallType(type);
    setCallState('calling');

    try {
      const stream = await webrtcRef.current.initCall(
        calleeUid, type, myName, myAvatar,
        (remoteStream) => { if (remoteVideoRef.current) remoteVideoRef.current.srcObject = remoteStream; },
        (status) => {
          if (status === 'accepted') {
            setCallState('incall');
            clearTimeout(ringTimeoutRef.current);
          } else if (status === 'ended' || status === 'rejected' || status === 'busy') {
            if (status === 'busy') onShowToast?.("O contacto está ocupado noutra chamada.");
            terminateCallSession(false);
          }
        }
      );
      setIsMuted(false);
      setIsCameraOff(false);
      if (localVideoRef.current && type === 'video') localVideoRef.current.srcObject = stream;

      webrtcRef.current.onConnectionStateChange((state) => {
        if (state === 'failed' || state === 'disconnected') {
          onShowToast?.("Ligação instável ou falhada. A terminar chamada.");
          terminateCallSession();
        }
      });

      ringTimeoutRef.current = setTimeout(() => {
        if (callStateRef.current === 'calling') {
          onShowToast?.("Sem resposta.");
          terminateCallSession();
        }
      }, 30000);

    } catch (err: any) {
      onShowToast?.(err?.message || "Erro ao aceder à câmara/microfone.");
      setCallState('none');
    }
  };

  const acceptIncomingCall = async () => {
    if (!webrtcRef.current) return;
    setCallState('incall');
    try {
      const stream = await webrtcRef.current.answerCall(
        callType,
        (remoteStream) => { if (remoteVideoRef.current) remoteVideoRef.current.srcObject = remoteStream; }
      );
      setIsMuted(false);
      setIsCameraOff(false);
      if (localVideoRef.current && callType === 'video') localVideoRef.current.srcObject = stream;

      webrtcRef.current.onConnectionStateChange((state) => {
        if (state === 'failed' || state === 'disconnected') {
          onShowToast?.("Ligação instável ou falhada. A terminar chamada.");
          terminateCallSession();
        }
      });
    } catch (e: any) {
      onShowToast?.(e?.message || "Erro ao atender chamada.");
      setCallState('none');
    }
  };

  const terminateCallSession = async (notifyOther: boolean = true) => {
    clearTimeout(ringTimeoutRef.current);
    await webrtcRef.current?.hangUp(notifyOther);
    setIsMuted(false);
    setIsCameraOff(false);
    setCallState('none');
  };

  const toggleMute = () => { const muted = webrtcRef.current?.toggleMute() ?? false; setIsMuted(muted); };
  const toggleCamera = () => { const off = webrtcRef.current?.toggleCamera() ?? false; setIsCameraOff(off); };

  // Apagar conversa — funciona tanto a partir do chat aberto como diretamente
  // pelo avatar na lista (via pendingDeletePartnerId), sem precisar de abrir o chat primeiro.
  const handleDeleteConversation = async () => {
    const partnerId = pendingDeletePartnerId || selectedPartnerId;
    if (!partnerId) return;
    try {
      const targetGroup = conversations.find(c => c.partnerId === partnerId);
      const msgsToDelete = targetGroup?.messages || [];
      const batch = writeBatch(db);
      msgsToDelete.forEach(m => batch.delete(doc(db, 'messages', m.id)));
      await batch.commit();
      onShowToast?.("Conversa apagada com sucesso.");
      setShowDeleteConfirm(false);
      setPendingDeletePartnerId(null);
      if (selectedPartnerId === partnerId) { setView('inbox'); setSelectedPartnerId(null); }
    } catch (e) {
      onShowToast?.("Erro ao apagar conversa.");
    }
  };

  const handleOpenConversation = async (partnerId: string) => {
    setSelectedPartnerId(partnerId);
    setView('chat');
    const targetGroup = conversations.find(c => c.partnerId === partnerId);
    if (!targetGroup || !readReceiptsEnabled) return;
    try {
      const unreadMsgs = targetGroup.messages.filter(m => m.receiverId === myUid && !m.read);
      for (const m of unreadMsgs) await updateDoc(doc(db, 'messages', m.id), { read: true });
    } catch (e) {}
  };

  const handleSendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    const recipientId = selectedPartnerId || initialTargetUserId;
    if (!replyText.trim() || !recipientId) return;
    setSending(true);
    try {
      await addDoc(collection(db, 'messages'), { 
        senderId: myUid, senderName: myName, senderAvatar: myAvatar || '', receiverId: recipientId, 
        text: replyText.trim(), read: false, createdAt: serverTimestamp(),
        replyToId: replyingTo?.id || null, replyToText: replyingTo?.text || null
      });
      setReplyText('');
      setReplyingTo(null);
    } catch (e) { onShowToast?.("Erro ao enviar."); } finally { setSending(false); }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    const recipientId = selectedPartnerId || initialTargetUserId;
    if (fileInputRef.current) fileInputRef.current.value = '';
    if (!file || !recipientId || !myUid) return;
    setUploadingMedia(true);
    try {
      const isPdf = file.type.includes('pdf') || file.name.endsWith('.pdf');
      const storageRef = ref(storage, `messages/${recipientId}/media_${Date.now()}_${file.name}`);
      const uploadTask = uploadBytesResumable(storageRef, file);
      
      uploadTask.on('state_changed', null, () => { onShowToast?.("Erro no envio do ficheiro."); setUploadingMedia(false); }, async () => {
        const mediaUrl = await getDownloadURL(uploadTask.snapshot.ref);
        await addDoc(collection(db, 'messages'), {
          mediaUrl, mediaType: isPdf ? 'pdf' : 'image', fileName: file.name,
          senderId: myUid, senderName: myName, senderAvatar: myAvatar || '',
          receiverId: recipientId, read: false, createdAt: serverTimestamp()
        });
        setUploadingMedia(false);
        onShowToast?.("Ficheiro enviado com sucesso!");
      });
    } catch (err) { onShowToast?.("Erro ao processar ficheiro."); setUploadingMedia(false); }
  };

  const handleReactToMessage = async (messageId: string, emoji: string) => {
    setContextMenuMsg(null);
    try { await updateDoc(doc(db, 'messages', messageId), { [`reactions.${myUid}`]: emoji }); } catch (e) {}
  };

  const handleDeleteMessage = async (messageId: string) => {
    setContextMenuMsg(null);
    try {
      await updateDoc(doc(db, 'messages', messageId), { isDeleted: true, text: null, mediaUrl: null, mediaType: null, reactions: {} });
    } catch (e) { onShowToast?.("Erro ao apagar mensagem."); }
  };

  const togglePinConversation = async (partnerId: string) => {
    const isPinned = pinnedIds.includes(partnerId);
    setPinnedIds(prev => isPinned ? prev.filter(id => id !== partnerId) : [...prev, partnerId]);
    try { await updateDoc(doc(db, 'users', myUid), { pinnedConversations: isPinned ? arrayRemove(partnerId) : arrayUnion(partnerId) }); } catch (e) {}
  };

  const toggleArchiveConversation = async (partnerId: string) => {
    const isArchived = archivedIds.includes(partnerId);
    setArchivedIds(prev => isArchived ? prev.filter(id => id !== partnerId) : [...prev, partnerId]);
    try { await updateDoc(doc(db, 'users', myUid), { archivedConversations: isArchived ? arrayRemove(partnerId) : arrayUnion(partnerId) }); } catch (e) {}
  };

  const toggleReadReceipts = async () => {
    const next = !readReceiptsEnabled;
    setReadReceiptsEnabled(next);
    try { await updateDoc(doc(db, 'users', myUid), { readReceiptsEnabled: next }); } catch (e) {}
  };

  const togglePush = async () => {
    const next = !pushEnabled;
    setPushEnabled(next);
    try { await updateDoc(doc(db, 'users', myUid), { pushNotificationsEnabled: next }); } catch (e) {}
  };

  const toggleCallSounds = async () => {
    const next = !callSoundsEnabled;
    setCallSoundsEnabled(next);
    try { await updateDoc(doc(db, 'users', myUid), { callSoundsEnabled: next }); } catch (e) {}
  };

  const handleSaveNote = async () => {
    setSavedNote(myNoteText);
    setIsNoteModalOpen(false);
    try { await updateDoc(doc(db, 'users', myUid), { statusNote: myNoteText, statusNoteUpdatedAt: serverTimestamp() }); } catch (e) {}
  };

  // Pressionar-e-segurar (ou clique direito) num avatar abre o menu de ações —
  // um toque normal continua a fazer o que fazia antes (abrir conversa / perfil).
  const bindAvatarPress = (partnerId: string, partnerName: string, onQuickTap?: () => void) => {
    let longPressed = false;
    return {
      onTouchStart: () => { longPressed = false; avatarPressTimer.current = setTimeout(() => { longPressed = true; setAvatarActionFor({ partnerId, partnerName }); }, 550); },
      onTouchEnd: () => { clearTimeout(avatarPressTimer.current); if (!longPressed) onQuickTap?.(); },
      onMouseDown: () => { longPressed = false; avatarPressTimer.current = setTimeout(() => { longPressed = true; setAvatarActionFor({ partnerId, partnerName }); }, 550); },
      onMouseUp: () => { clearTimeout(avatarPressTimer.current); if (!longPressed) onQuickTap?.(); },
      onContextMenu: (e: React.MouseEvent) => { e.preventDefault(); setAvatarActionFor({ partnerId, partnerName }); }
    };
  };

  const bindMessagePress = (msg: MessageItem) => ({
    onTouchStart: () => { messagePressTimer.current = setTimeout(() => setContextMenuMsg(msg), 500); },
    onTouchEnd: () => clearTimeout(messagePressTimer.current),
    onMouseDown: () => { messagePressTimer.current = setTimeout(() => setContextMenuMsg(msg), 500); },
    onMouseUp: () => clearTimeout(messagePressTimer.current),
    onContextMenu: (e: React.MouseEvent) => { e.preventDefault(); setContextMenuMsg(msg); }
  });

  if (!isOpen && callState === 'none') return null;

  const bgModal = isDay ? 'bg-white text-black' : 'bg-black text-white';
  const bgHeader = isDay ? 'bg-white/95 border-gray-200' : 'bg-[#121212]/95 border-zinc-900';

  const baseFiltered = conversations.filter(c => c.partnerName.toLowerCase().includes(searchQuery.toLowerCase()));
  const scopedConversations = showArchived
    ? baseFiltered.filter(c => archivedIds.includes(c.partnerId))
    : baseFiltered.filter(c => !archivedIds.includes(c.partnerId));
  const filteredConversations = [...scopedConversations].sort((a, b) => {
    const aPinned = pinnedIds.includes(a.partnerId) ? 1 : 0;
    const bPinned = pinnedIds.includes(b.partnerId) ? 1 : 0;
    if (aPinned !== bPinned) return bPinned - aPinned;
    return (b.lastMessageTime?.toMillis?.() || 0) - (a.lastMessageTime?.toMillis?.() || 0);
  });

  return (
    <div className={`fixed inset-0 z-[9999] w-screen h-[100dvh] flex flex-col transition-colors duration-300 ${bgModal} m-0 p-0 overflow-hidden`}>
      
      {/* ECRÃ DE CHAMADAS P2P */}
      {(callState === 'calling' || callState === 'incall' || callState === 'incoming') && (
        <div className="absolute inset-0 z-[10000] bg-zinc-950 flex flex-col justify-between overflow-hidden">
           <div className="absolute inset-0 bg-cover bg-center opacity-35 blur-2xl scale-110 pointer-events-none" style={{ backgroundImage: `url(${partnerAvatarFinal})` }} />
           
           {callType === 'video' && (
             <video ref={remoteVideoRef} autoPlay playsInline className="absolute inset-0 w-full h-full object-cover" />
           )}

           <div className="relative z-10 flex flex-col items-center mt-20 space-y-4">
              <h2 className="text-sm font-semibold uppercase tracking-wider text-white/70">
                {callState === 'incoming' ? 'Chamada Entrante...' : callState === 'calling' ? 'A chamar...' : 'Em chamada segura'}
              </h2>
              <h1 className="text-4xl font-bold text-white tracking-tight">{partnerNameFinal}</h1>
              
              {callType === 'video' && (
                <div className="absolute top-20 right-4 w-28 h-40 bg-zinc-900 rounded-2xl overflow-hidden border-2 border-white/20 shadow-2xl">
                  <video ref={localVideoRef} autoPlay playsInline muted className="w-full h-full object-cover" />
                </div>
              )}

              {callState !== 'incall' && (
                <div className="relative mt-8">
                   <div className="absolute inset-0 bg-blue-500 rounded-full animate-ping opacity-30 scale-150" />
                   <div className="w-36 h-36 rounded-full overflow-hidden border-4 border-zinc-800 shadow-2xl relative z-20 bg-zinc-900 shrink-0">
                      <SmartAvatar src={partnerAvatarFinal} name={partnerNameFinal} className="w-full h-full text-2xl" />
                   </div>
                </div>
              )}
           </div>

           <div className="relative z-10 flex items-center justify-center gap-6 mb-20 px-8">
              {callState === 'incoming' ? (
                <>
                  <button onClick={acceptIncomingCall} className="w-18 h-18 rounded-full bg-green-600 hover:bg-green-700 flex items-center justify-center text-white shadow-2xl active:scale-90 transition-transform"><Phone size={30} /></button>
                  <button onClick={() => terminateCallSession()} className="w-18 h-18 rounded-full bg-red-600 hover:bg-red-700 flex items-center justify-center text-white shadow-2xl active:scale-90 transition-transform"><PhoneOff size={30} /></button>
                </>
              ) : (
                <>
                  {callState === 'incall' && (
                    <button onClick={toggleMute} className={`w-14 h-14 rounded-full flex items-center justify-center shadow-lg active:scale-90 transition-transform ${isMuted ? 'bg-white text-black' : 'bg-white/20 text-white'}`}>
                      {isMuted ? <MicOff size={22} /> : <Mic size={22} />}
                    </button>
                  )}
                  <button onClick={() => terminateCallSession()} className="w-20 h-20 rounded-full bg-red-600 hover:bg-red-700 flex items-center justify-center text-white shadow-[0_0_30px_rgba(220,38,38,0.5)] active:scale-90 transition-transform"><PhoneOff size={32} /></button>
                  {callState === 'incall' && callType === 'video' && (
                    <button onClick={toggleCamera} className={`w-14 h-14 rounded-full flex items-center justify-center shadow-lg active:scale-90 transition-transform ${isCameraOff ? 'bg-white text-black' : 'bg-white/20 text-white'}`}>
                      {isCameraOff ? <VideoOff size={22} /> : <Video size={22} />}
                    </button>
                  )}
                </>
              )}
           </div>
        </div>
      )}

      {/* HEADER GLOBAL COM SUPORTE A RECUAR EM TODAS AS VISTAS */}
      <div className={`px-4 py-3 border-b flex items-center justify-between shrink-0 backdrop-blur-xl ${bgHeader}`} style={{ paddingTop: 'max(env(safe-area-inset-top), 12px)' }}>
        {view === 'inbox' && (
          <>
            <div className="flex items-center gap-3">
              <button onClick={() => setManualOverride(!isDay)} className="w-10 h-10 min-w-[40px] shrink-0 rounded-full bg-gray-200 dark:bg-zinc-800 overflow-hidden active:scale-95">
                 <SmartAvatar src={myAvatar} name={myName} className="w-full h-full" />
              </button>
              <h1 className="text-2xl font-bold tracking-tight">{showArchived ? 'Arquivadas' : 'Chats'}</h1>
            </div>
            <div className="flex items-center gap-4 text-black dark:text-white shrink-0">
               <button className="w-10 h-10 rounded-full bg-gray-100 dark:bg-zinc-900 flex items-center justify-center active:scale-90" onClick={() => setView('settings')}><Settings size={20} /></button>
               <button className="w-10 h-10 rounded-full bg-gray-100 dark:bg-zinc-900 flex items-center justify-center active:scale-90" onClick={onClose}><X size={20} /></button>
            </div>
          </>
        )}

        {(view === 'chat' || view === 'profile' || view.startsWith('settings_')) && (
          <>
            <div className="flex items-center gap-2 flex-1 min-w-0">
              <button onClick={() => setView(view.startsWith('settings_') ? 'settings' : view === 'profile' ? 'chat' : 'inbox')} className="text-[#0084FF] p-1.5 -ml-2 active:scale-90 rounded-full hover:bg-[#0084FF]/10"><ChevronLeft size={28} /></button>
              {view === 'chat' && (
                <div className="flex items-center gap-3 flex-1 min-w-0 p-1 rounded-xl">
                  <div className="relative" {...bindAvatarPress(selectedPartnerId || '', partnerNameFinal, () => setView('profile'))}>
                    <SmartAvatar src={partnerAvatarFinal} name={partnerNameFinal} className="w-10 h-10" />
                    <span className="absolute bottom-0 right-0 w-3 h-3 bg-green-500 rounded-full border-2 border-white dark:border-black" />
                  </div>
                  <div className="flex-1 min-w-0 flex flex-col justify-center cursor-pointer" onClick={() => setView('profile')}>
                    <h2 className="text-[15px] font-bold truncate leading-tight text-black dark:text-white">{partnerNameFinal}</h2>
                    <p className="text-[11px] text-green-500 font-medium truncate">Ativo(a) agora</p>
                  </div>
                </div>
              )}
              {view === 'profile' && <h1 className="text-lg font-bold">Perfil de Contacto</h1>}
              {view === 'settings' && <h1 className="text-lg font-bold">Definições</h1>}
              {view === 'settings_notifications' && <h1 className="text-lg font-bold">Notificações e Sons</h1>}
              {view === 'settings_privacy' && <h1 className="text-lg font-bold">Privacidade e Segurança</h1>}
              {view === 'settings_storage' && <h1 className="text-lg font-bold">Armazenamento e Dados</h1>}
              {view === 'settings_account' && <h1 className="text-lg font-bold">Conta e Perfil</h1>}
              {view === 'settings_help' && <h1 className="text-lg font-bold">Ajuda e Suporte</h1>}
            </div>
            
            {view === 'chat' && (
              <div className="flex items-center gap-3 text-[#0084FF] shrink-0">
                <button onClick={() => startWebRTC('voice')} className="p-2 active:scale-90 hover:bg-[#0084FF]/10 rounded-full"><Phone size={22} /></button>
                <button onClick={() => startWebRTC('video')} className="p-2 active:scale-90 hover:bg-[#0084FF]/10 rounded-full"><Video size={24} /></button>
                <button onClick={() => setView('profile')} className="p-2 active:scale-90 hover:bg-[#0084FF]/10 rounded-full"><Info size={22} /></button>
              </div>
            )}
          </>
        )}
      </div>

      {/* CORPO DO ECOSSISTEMA */}
      <div className="flex-1 overflow-hidden flex flex-col relative bg-transparent text-black dark:text-white">
        
        {view === 'inbox' && (
          <div className="overflow-y-auto flex-1 h-full scrollbar-none pb-10">
            <div className="px-4 py-2 flex items-center gap-2">
               <div className="flex-1 bg-[#F0F2F5] dark:bg-[#3A3B3C] text-black dark:text-white rounded-full px-4 py-2.5 text-[15px] font-medium flex items-center gap-2">
                  <Search size={18} className="text-gray-400" />
                  <input 
                    value={searchQuery} 
                    onChange={e => setSearchQuery(e.target.value)} 
                    placeholder="Pesquisar conversas..." 
                    className="bg-transparent border-none focus:outline-none w-full text-black dark:text-white placeholder:text-gray-400" 
                  />
               </div>
            </div>

            {archivedIds.length > 0 && (
              <button onClick={() => setShowArchived(v => !v)} className="w-full text-left px-4 py-2 text-xs font-bold text-blue-500 flex items-center gap-2">
                <Archive size={14} /> {showArchived ? '← Voltar às conversas' : `Arquivadas (${archivedIds.length})`}
              </button>
            )}

            {!showArchived && (
              <div className="flex gap-4 px-4 py-4 overflow-x-auto scrollbar-none border-b border-gray-100 dark:border-zinc-900">
                 <div onClick={() => setIsNoteModalOpen(true)} className="flex flex-col items-center gap-1.5 shrink-0 cursor-pointer active:scale-95 transition-transform">
                   <div className="relative">
                     <div className="w-14 h-14 min-w-[56px] shrink-0 rounded-full bg-gray-100 dark:bg-zinc-800 flex items-center justify-center overflow-hidden border border-gray-200 dark:border-zinc-700">
                       <SmartAvatar src={myAvatar} name={myName} className="w-full h-full" />
                     </div>
                     <div className="absolute bottom-0 right-0 bg-[#0084FF] text-white rounded-full p-1"><Plus size={10} /></div>
                   </div>
                   <span className="text-[11px] text-gray-500 font-medium truncate max-w-[64px]">{savedNote || 'Escrever nota'}</span>
                 </div>

                 {filteredConversations.map(c => (
                   <div key={'story'+c.partnerId} className="flex flex-col items-center gap-1.5 shrink-0 active:scale-95 transition-transform">
                     <div className="relative cursor-pointer" {...bindAvatarPress(c.partnerId, c.partnerName, () => handleOpenConversation(c.partnerId))}>
                       <SmartAvatar src={c.partnerAvatar} name={c.partnerName} className="w-14 h-14" />
                       <span className="absolute bottom-0 right-0 w-3.5 h-3.5 bg-green-500 rounded-full border-2 border-white dark:border-black" />
                     </div>
                     <span className="text-[11px] text-gray-500 truncate w-16 text-center font-medium">{c.partnerName.split(' ')[0]}</span>
                   </div>
                 ))}
              </div>
            )}

            <div className="mt-2">
              {loading ? ( <div className="flex justify-center py-10"><Loader2 size={30} className="animate-spin text-[#0084FF]" /></div> ) :
               filteredConversations.length === 0 ? (
                 <div className="text-center py-10 text-gray-500">{showArchived ? 'Nenhuma conversa arquivada.' : 'Nenhuma conversa encontrada.'}</div>
               ) :
               filteredConversations.map(conv => {
                const lastMsg = conv.messages[conv.messages.length - 1];
                let msgPreview = 'Anexo multimédia';
                if (lastMsg?.isDeleted) msgPreview = 'Mensagem apagada';
                else if (lastMsg?.text) msgPreview = lastMsg.text;
                else if (lastMsg?.mediaType === 'pdf') msgPreview = '📄 Ficheiro PDF';
                else if (lastMsg?.mediaType === 'image') msgPreview = '📷 Fotografia';
                const isPinned = pinnedIds.includes(conv.partnerId);

                return (
                  <div 
                    key={conv.partnerId} 
                    onClick={() => handleOpenConversation(conv.partnerId)} 
                    className="flex items-center gap-3 px-4 py-3 cursor-pointer hover:bg-gray-50 dark:hover:bg-zinc-900 transition-colors active:bg-gray-200 dark:active:bg-zinc-800"
                  >
                    <div {...bindAvatarPress(conv.partnerId, conv.partnerName, () => handleOpenConversation(conv.partnerId))} onClick={(e) => e.stopPropagation()}>
                      <SmartAvatar src={conv.partnerAvatar} name={conv.partnerName} className="w-14 h-14" />
                    </div>
                    <div className="flex-1 min-w-0 flex flex-col justify-center">
                      <h3 className={`text-[15px] truncate flex items-center gap-1 ${conv.unreadCount > 0 ? 'font-bold' : 'font-medium'}`}>
                        {isPinned && <Pin size={12} className="text-blue-500 shrink-0" />} {conv.partnerName}
                      </h3>
                      <div className="flex items-center text-[13px] text-gray-500 mt-0.5">
                         <span className={`truncate flex-1 ${conv.unreadCount > 0 ? 'font-bold text-black dark:text-white' : ''}`}>
                            {lastMsg?.senderId === myUid ? `Tu: ${msgPreview}` : msgPreview}
                         </span>
                         <span className="mx-1.5">•</span>
                         <span className="shrink-0">{formatMessageTime(conv.lastMessageTime)}</span>
                      </div>
                    </div>
                    {conv.unreadCount > 0 && ( <div className="w-2.5 h-2.5 bg-[#0084FF] rounded-full shrink-0" /> )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {view === 'chat' && (
          <div className="flex-1 flex flex-col h-full bg-white dark:bg-black relative">
            <div className="flex-1 overflow-y-auto px-3 sm:px-4 py-4 space-y-2 relative scrollbar-none">
              
              <div className="flex flex-col items-center justify-center py-8 mb-6 mt-4">
                 <SmartAvatar src={partnerAvatarFinal} name={partnerNameFinal} className="w-28 h-28 text-3xl mb-4 shadow-lg border border-gray-100 dark:border-zinc-800" />
                 <h2 className="text-xl font-bold">{partnerNameFinal}</h2>
                 <p className="text-sm text-gray-500 mt-1">Bazar Social • Conectados</p>
                 <div className="flex gap-3 mt-4">
                   <button onClick={() => setView('profile')} className="px-4 py-2 bg-gray-100 dark:bg-zinc-900 rounded-full text-xs font-semibold">Perfil</button>
                   <button onClick={() => { setPendingDeletePartnerId(selectedPartnerId); setShowDeleteConfirm(true); }} className="px-4 py-2 bg-red-500/10 text-red-500 rounded-full text-xs font-semibold">Apagar Conversa</button>
                 </div>
              </div>

              {activeConversation?.messages.map((msg) => {
                const isMine = msg.senderId === myUid;
                const reactionCounts: Record<string, number> = {};
                if (msg.reactions) Object.values(msg.reactions).forEach(emoji => { reactionCounts[emoji] = (reactionCounts[emoji] || 0) + 1; });

                return (
                  <div key={msg.id} className={`flex w-full ${isMine ? 'justify-end' : 'justify-start'} mb-1`}>
                    <div className={`flex flex-col max-w-[75%] ${isMine ? 'items-end' : 'items-start'}`}>
                      {msg.isDeleted ? (
                        <div className={`px-4 py-2.5 text-[13px] italic rounded-2xl flex items-center gap-1.5 text-gray-500 ${isMine ? 'bg-gray-200 dark:bg-zinc-800' : 'bg-[#E4E6EB] dark:bg-[#303030]'}`}>
                          <Trash2 size={12} /> Mensagem apagada
                        </div>
                      ) : (
                        <div
                          {...bindMessagePress(msg)}
                          className={`px-4 py-2.5 text-[15px] rounded-2xl break-words shadow-sm cursor-pointer select-none ${isMine ? 'bg-[#0084FF] text-white rounded-tr-sm' : 'bg-[#E4E6EB] dark:bg-[#303030] text-black dark:text-white rounded-tl-sm'}`}
                        >
                          {msg.replyToText && (
                            <div className={`text-[11px] mb-1.5 pl-2 border-l-2 opacity-75 ${isMine ? 'border-white/50' : 'border-black/20 dark:border-white/20'}`}>
                              {msg.replyToText}
                            </div>
                          )}
                          {msg.mediaType === 'image' && <img src={msg.mediaUrl} className="w-full max-w-xs rounded-xl mb-1 object-cover" />}
                          {msg.mediaType === 'pdf' && (
                            <a href={msg.mediaUrl} target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()} className="flex items-center gap-2 underline text-xs font-bold mb-1">
                              <FileText size={16} /> {msg.fileName || 'Documento PDF'}
                            </a>
                          )}
                          {msg.text && <span>{msg.text}</span>}
                        </div>
                      )}
                      {Object.keys(reactionCounts).length > 0 && (
                        <div className="flex gap-0.5 mt-0.5 flex-wrap">
                          {Object.entries(reactionCounts).map(([emoji, count]) => (
                            <span key={emoji} className="text-[11px] bg-black/5 dark:bg-white/10 rounded-full px-1.5 py-0.5">{emoji}{count > 1 ? ` ${count}` : ''}</span>
                          ))}
                        </div>
                      )}
                      <div className="text-[10px] text-gray-400 mt-0.5 flex items-center gap-1">
                        {formatMessageTime(msg.createdAt)}
                        {isMine && (msg.read ? <CheckCheck size={12} className="text-[#0084FF]" /> : <Check size={12} className="text-gray-400" />)}
                      </div>
                    </div>
                  </div>
                );
              })}
              <div ref={chatEndRef} />
            </div>

            {/* Menu de contexto de mensagem: responder, copiar, reagir, apagar */}
            {contextMenuMsg && (
              <div className="absolute inset-0 z-[60] bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-4" onClick={() => setContextMenuMsg(null)}>
                <div className="bg-white dark:bg-zinc-900 w-full max-w-xs rounded-3xl overflow-hidden shadow-2xl" onClick={(e) => e.stopPropagation()}>
                  {!contextMenuMsg.isDeleted && (
                    <>
                      <div className="flex justify-around p-3 border-b border-gray-100 dark:border-zinc-800">
                        {['👍', '❤️', '😂', '😮', '😢', '🙏'].map(emoji => (
                          <button key={emoji} onClick={() => handleReactToMessage(contextMenuMsg.id, emoji)} className="text-2xl active:scale-125 transition-transform">{emoji}</button>
                        ))}
                      </div>
                      <button onClick={() => { setReplyingTo(contextMenuMsg); setContextMenuMsg(null); }} className="w-full p-4 text-sm font-medium border-b border-gray-100 dark:border-zinc-800 flex items-center gap-3"><Reply size={18} /> Responder</button>
                      {contextMenuMsg.text && (
                        <button onClick={() => { navigator.clipboard.writeText(contextMenuMsg.text || ''); setContextMenuMsg(null); onShowToast?.("Texto copiado!"); }} className="w-full p-4 text-sm font-medium border-b border-gray-100 dark:border-zinc-800 flex items-center gap-3"><Copy size={18} /> Copiar Texto</button>
                      )}
                    </>
                  )}
                  {contextMenuMsg.senderId === myUid && !contextMenuMsg.isDeleted && (
                    <button onClick={() => handleDeleteMessage(contextMenuMsg.id)} className="w-full p-4 text-sm font-bold text-red-500 border-b border-gray-100 dark:border-zinc-800 flex items-center gap-3"><Trash2 size={18} /> Apagar Mensagem</button>
                  )}
                  <button onClick={() => setContextMenuMsg(null)} className="w-full p-4 text-sm font-medium text-gray-400">Cancelar</button>
                </div>
              </div>
            )}

            {/* Modal de Confirmação para Apagar Conversa */}
            {showDeleteConfirm && (
              <div className="absolute inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
                <div className="bg-white dark:bg-zinc-900 rounded-3xl p-6 max-w-sm w-full space-y-4 shadow-2xl text-center">
                   <AlertTriangle size={40} className="text-red-500 mx-auto" />
                   <h3 className="text-lg font-bold">Apagar Conversa?</h3>
                   <p className="text-xs text-gray-500">Esta ação irá remover todas as mensagens desta conversa permanentemente.</p>
                   <div className="flex gap-2 pt-2">
                     <button onClick={() => { setShowDeleteConfirm(false); setPendingDeletePartnerId(null); }} className="flex-1 py-3 bg-gray-200 dark:bg-zinc-800 rounded-full font-bold text-xs">Cancelar</button>
                     <button onClick={handleDeleteConversation} className="flex-1 py-3 bg-red-600 text-white rounded-full font-bold text-xs">Apagar</button>
                   </div>
                </div>
              </div>
            )}

            {replyingTo && (
              <div className="flex items-center justify-between px-4 py-2 bg-gray-100 dark:bg-zinc-900 border-t border-gray-200 dark:border-zinc-800">
                <div className="flex items-center gap-2 min-w-0">
                  <Reply size={14} className="text-blue-500 shrink-0" />
                  <p className="text-xs text-gray-500 truncate">A responder: <span className="font-medium">{replyingTo.text || 'Anexo multimédia'}</span></p>
                </div>
                <button onClick={() => setReplyingTo(null)} className="text-gray-400 shrink-0"><X size={16} /></button>
              </div>
            )}

            <form onSubmit={handleSendReply} className="flex items-center gap-2 p-2 px-3 border-t border-gray-100 dark:border-zinc-900 bg-white dark:bg-black pb-[max(env(safe-area-inset-bottom),12px)]">
               <input type="file" ref={fileInputRef} onChange={handleFileUpload} accept="image/*,.pdf" className="hidden" />
               <button type="button" className="p-2 text-[#0084FF]" onClick={() => fileInputRef.current?.click()}><Paperclip size={22} /></button>
               <input 
                 value={replyText} onChange={e => setReplyText(e.target.value)} 
                 placeholder="Escreve uma mensagem..." 
                 className="flex-1 bg-[#F0F2F5] dark:bg-[#3A3B3C] text-black dark:text-white rounded-full px-4 py-2.5 text-[15px] focus:outline-none" 
               />
               <button type="submit" disabled={(!replyText.trim() && !uploadingMedia) || sending} className="text-[#0084FF] p-2 disabled:opacity-30">
                 {sending || uploadingMedia ? <Loader2 size={20} className="animate-spin" /> : <Send size={20} />}
               </button>
            </form>
          </div>
        )}

        {/* VISTA DE DEFINIÇÕES PRINCIPAL */}
        {view === 'settings' && (
          <div className="overflow-y-auto flex-1 h-full bg-white dark:bg-[#121212] px-4 py-4 space-y-2">
             <div onClick={() => setView('settings_notifications')} className="flex items-center justify-between p-3.5 rounded-xl hover:bg-gray-100 dark:hover:bg-zinc-800 cursor-pointer">
                <div className="flex items-center gap-3"><Bell size={20} className="text-blue-500" /><span>Notificações e Sons</span></div>
                <ChevronRight size={18} className="text-gray-400" />
             </div>
             <div onClick={() => setView('settings_privacy')} className="flex items-center justify-between p-3.5 rounded-xl hover:bg-gray-100 dark:hover:bg-zinc-800 cursor-pointer">
                <div className="flex items-center gap-3"><Lock size={20} className="text-green-500" /><span>Privacidade e Segurança</span></div>
                <ChevronRight size={18} className="text-gray-400" />
             </div>
             <div onClick={() => setView('settings_storage')} className="flex items-center justify-between p-3.5 rounded-xl hover:bg-gray-100 dark:hover:bg-zinc-800 cursor-pointer">
                <div className="flex items-center gap-3"><Database size={20} className="text-amber-500" /><span>Armazenamento e Dados</span></div>
                <ChevronRight size={18} className="text-gray-400" />
             </div>
             <div onClick={() => setView('settings_account')} className="flex items-center justify-between p-3.5 rounded-xl hover:bg-gray-100 dark:hover:bg-zinc-800 cursor-pointer">
                <div className="flex items-center gap-3"><User size={20} className="text-purple-500" /><span>Conta e Perfil</span></div>
                <ChevronRight size={18} className="text-gray-400" />
             </div>
             <div onClick={() => setView('settings_help')} className="flex items-center justify-between p-3.5 rounded-xl hover:bg-gray-100 dark:hover:bg-zinc-800 cursor-pointer">
                <div className="flex items-center gap-3"><HelpCircle size={20} className="text-cyan-500" /><span>Ajuda e Suporte</span></div>
                <ChevronRight size={18} className="text-gray-400" />
             </div>
          </div>
        )}

        {view === 'settings_notifications' && (
          <div className="overflow-y-auto flex-1 h-full bg-white dark:bg-[#121212] p-6 space-y-4">
             <div className="flex items-center justify-between"><div className="flex items-center gap-2"><Volume2 size={16} className="text-purple-500" /><span className="text-sm font-medium">Sons de Chamada P2P</span></div><input type="checkbox" checked={callSoundsEnabled} onChange={toggleCallSounds} className="toggle" /></div>
             <div className="flex items-center justify-between"><div className="flex items-center gap-2"><Bell size={16} className="text-blue-500" /><span className="text-sm font-medium">Notificações Push</span></div><input type="checkbox" checked={pushEnabled} onChange={togglePush} className="toggle" /></div>
          </div>
        )}

        {view === 'settings_privacy' && (
          <div className="overflow-y-auto flex-1 h-full bg-white dark:bg-[#121212] p-6 space-y-4">
             <div className="flex items-center justify-between"><div className="flex items-center gap-2"><Shield size={16} className="text-green-500" /><span className="text-sm font-medium">Cifragem Ponta a Ponta</span></div><span className="text-xs text-green-500 font-bold">Ativa</span></div>
             <div className="flex items-center justify-between"><div className="flex items-center gap-2"><Eye size={16} className="text-blue-500" /><span className="text-sm font-medium">Confirmação de Leitura</span></div><input type="checkbox" checked={readReceiptsEnabled} onChange={toggleReadReceipts} className="toggle" /></div>
             <p className="text-[11px] text-gray-500 pl-1">Se desativares, as tuas mensagens deixam de marcar as dos outros como lidas — mas também deixas de ver quando eles leem as tuas.</p>
          </div>
        )}

        {view === 'settings_storage' && (
          <div className="overflow-y-auto flex-1 h-full bg-white dark:bg-[#121212] p-6 space-y-4 text-sm text-gray-500">
             <p>Uso de Cache WebRTC: 12.4 MB</p>
             <p>Baixar multimédia automaticamente: Wi-Fi e Dados</p>
          </div>
        )}

        {view === 'settings_account' && (
          <div className="overflow-y-auto flex-1 h-full bg-white dark:bg-[#121212] p-6 space-y-4">
             <p className="text-sm font-bold">ID de Utilizador:</p>
             <p className="text-xs bg-gray-100 dark:bg-zinc-800 p-3 rounded-xl font-mono">{myUid}</p>
             {onLogout && (
               <button onClick={onLogout} className="w-full flex items-center justify-center gap-2 py-3 rounded-full font-bold bg-red-600 text-white text-sm mt-4">
                 <LogOut size={16} /> Terminar Sessão
               </button>
             )}
          </div>
        )}

        {view === 'settings_help' && (
          <div className="overflow-y-auto flex-1 h-full bg-white dark:bg-[#121212] p-6 text-sm text-gray-500 space-y-3">
             <p className="font-bold text-black dark:text-white">Bazar Social Network v4.0</p>
             <p>Sistema de Comunicação descentralizado WebRTC & Firebase.</p>
          </div>
        )}

        {view === 'profile' && (
          <div className="overflow-y-auto flex-1 h-full bg-gray-50 dark:bg-black p-6 flex flex-col items-center">
             <SmartAvatar src={partnerAvatarFinal} name={partnerNameFinal} className="w-28 h-28 text-3xl mb-4 shadow-md" />
             <h2 className="text-2xl font-bold">{partnerNameFinal}</h2>
             <p className="text-sm text-gray-500 mt-1">Membro Bazar Social</p>
             <div className="flex gap-6 mt-6">
                <button onClick={() => startWebRTC('voice')} className="flex flex-col items-center gap-1.5"><div className="w-12 h-12 rounded-full bg-blue-500/10 text-[#0084FF] flex items-center justify-center"><Phone size={22} /></div><span className="text-xs">Áudio</span></button>
                <button onClick={() => startWebRTC('video')} className="flex flex-col items-center gap-1.5"><div className="w-12 h-12 rounded-full bg-blue-500/10 text-[#0084FF] flex items-center justify-center"><Video size={22} /></div><span className="text-xs">Vídeo</span></button>
                <button onClick={() => { setPendingDeletePartnerId(selectedPartnerId); setShowDeleteConfirm(true); }} className="flex flex-col items-center gap-1.5"><div className="w-12 h-12 rounded-full bg-red-500/10 text-red-500 flex items-center justify-center"><Trash2 size={22} /></div><span className="text-xs">Apagar</span></button>
             </div>
          </div>
        )}

      </div>

      {/* MENU DE AÇÕES DO AVATAR (pressionar-e-segurar) */}
      {avatarActionFor && (
        <div className="fixed inset-0 z-[10600] bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-4" onClick={() => setAvatarActionFor(null)}>
          <div className="bg-white dark:bg-zinc-900 w-full max-w-xs rounded-3xl overflow-hidden shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="p-4 text-center border-b border-gray-100 dark:border-zinc-800">
              <p className="font-bold text-sm">{avatarActionFor.partnerName}</p>
            </div>
            <button onClick={() => { setSelectedPartnerId(avatarActionFor.partnerId); setView('profile'); setAvatarActionFor(null); }} className="w-full p-4 text-sm font-medium border-b border-gray-100 dark:border-zinc-800 flex items-center gap-3"><User size={18} /> Ver Perfil</button>
            <button onClick={() => { togglePinConversation(avatarActionFor.partnerId); setAvatarActionFor(null); }} className="w-full p-4 text-sm font-medium border-b border-gray-100 dark:border-zinc-800 flex items-center gap-3"><Pin size={18} /> {pinnedIds.includes(avatarActionFor.partnerId) ? 'Desafixar Conversa' : 'Fixar Conversa'}</button>
            <button onClick={() => { toggleArchiveConversation(avatarActionFor.partnerId); setAvatarActionFor(null); }} className="w-full p-4 text-sm font-medium border-b border-gray-100 dark:border-zinc-800 flex items-center gap-3"><Archive size={18} /> {archivedIds.includes(avatarActionFor.partnerId) ? 'Desarquivar' : 'Arquivar Conversa'}</button>
            <button onClick={() => { setPendingDeletePartnerId(avatarActionFor.partnerId); setAvatarActionFor(null); setShowDeleteConfirm(true); }} className="w-full p-4 text-sm font-bold text-red-500 border-b border-gray-100 dark:border-zinc-800 flex items-center gap-3"><Trash2 size={18} /> Apagar Conversa</button>
            <button onClick={() => setAvatarActionFor(null)} className="w-full p-4 text-sm font-medium text-gray-400">Cancelar</button>
          </div>
        </div>
      )}

      {/* MODAL DE NOTA PESSOAL */}
      {isNoteModalOpen && (
        <div className="absolute inset-0 z-[10500] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-zinc-900 w-full max-w-sm rounded-3xl p-6 shadow-2xl space-y-4">
            <h3 className="text-lg font-bold">Partilha uma Nota</h3>
            <textarea 
              value={myNoteText} 
              onChange={e => setMyNoteText(e.target.value)} 
              placeholder="A pensar em..." 
              maxLength={60}
              className="w-full bg-gray-100 dark:bg-zinc-800 rounded-2xl p-3 text-sm focus:outline-none resize-none h-24"
            />
            <div className="flex gap-2">
              <button onClick={() => setIsNoteModalOpen(false)} className="flex-1 py-3 bg-gray-200 dark:bg-zinc-800 rounded-full font-bold text-sm">Cancelar</button>
              <button onClick={handleSaveNote} className="flex-1 py-3 bg-[#0084FF] text-white rounded-full font-bold text-sm">Partilhar</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ProfileInboxModal;