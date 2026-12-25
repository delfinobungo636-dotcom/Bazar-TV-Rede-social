// ============================================================================
// GroupChatModal.tsx — Bazar Social Comunidade Full-Screen (Chat, Multimédia & Moderação)
// ============================================================================
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { triggerSocialNotification } from '../../../shared/services/NotificationService';
import { db, storage } from '../../../shared/services/firebase';
import {
  addDoc,
  arrayRemove,
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { ref, uploadBytesResumable, getDownloadURL } from 'firebase/storage';
import {
  X,
  MessageCircle,
  Film,
  Users,
  Shield,
  UserMinus,
  Check,
  Volume2,
  Play,
  Image as ImageIcon,
  FileText,
} from 'lucide-react';
import { GroupCallModal } from './GroupCallModal';
import { GroupHeader } from './GroupHeader';
import { GroupChatBox, GroupMessage } from './GroupChatBox';
import { useModalBackHandler } from '../../../shared/hook/useModalBackHandler';

export interface Group {
  id: string;
  name: string;
  avatarUrl?: string;
  description?: string;
  category?: string;
  visibility?: 'public' | 'private';
  joinPolicy?: 'open' | 'request';
  lastMessage?: string;
  lastMessageTime?: any;
  members: string[];
  adminId?: string;
  memberCount?: number;
  groupStory?: {
    mediaUrl: string;
    mediaType: 'image' | 'video';
    caption?: string;
    senderId: string;
    senderName: string;
    createdAt: any;
  };
}

export interface UserProfileMember {
  id: string;
  name?: string;
  profileImage?: string;
}

interface PendingJoinRequest {
  id: string;
  uid: string;
  userName?: string;
  userAvatar?: string;
  status?: string;
}

type GroupInnerTab = 'chat' | 'media' | 'members';

interface GroupChatModalProps {
  group: Group;
  onBack: () => void;
  myUid: string;
  myName: string;
  myAvatar?: string;
  isDay: boolean;
  showToast: (msg: string) => void;
  onOpenDirectMessage: (member: UserProfileMember) => void;
}

const getAvatarFallback = (name?: string) =>
  `https://ui-avatars.com/api/?name=${encodeURIComponent(name || 'Bazar Social')}&background=18181b&color=ffffff&bold=true`;

export const GroupChatModal: React.FC<GroupChatModalProps> = ({
  group,
  onBack,
  myUid,
  myName,
  myAvatar,
  isDay,
  showToast,
  onOpenDirectMessage,
}) => {
  const [liveGroup, setLiveGroup] = useState<Group>(group);
  const [messages, setMessages] = useState<GroupMessage[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [uploadingMedia, setUploadingMedia] = useState(false);

  const [activeTab, setActiveTab] = useState<GroupInnerTab>('chat');
  const [mediaFilter, setMediaFilter] = useState<'all' | 'video' | 'image' | 'audio'>('all');
  const [isMoreOpen, setIsMoreOpen] = useState(false);
  const [isStoryViewerOpen, setIsStoryViewerOpen] = useState(false);
  const [isStoryPublisherOpen, setIsStoryPublisherOpen] = useState(false);
  const [isCallOpen, setIsCallOpen] = useState(false);
  const [callType, setCallType] = useState<'audio' | 'video'>('video');

  const [groupMembersDetails, setGroupMembersDetails] = useState<UserProfileMember[]>([]);
  const [pendingRequests, setPendingRequests] = useState<PendingJoinRequest[]>([]);
  const [storyFile, setStoryFile] = useState<File | null>(null);
  const [storyCaption, setStoryCaption] = useState('');
  const [uploadingStory, setUploadingStory] = useState(false);
  const [storyProgress, setStoryProgress] = useState(0);
  const [lightboxImage, setLightboxImage] = useState<string | null>(null);
  const [lightboxVideo, setLightboxVideo] = useState<string | null>(null);

  const isGroupAdmin = liveGroup.adminId === myUid;

  const borderClass = isDay ? 'border-zinc-200' : 'border-zinc-800';
  const inputBgClass = isDay ? 'bg-zinc-100 border-zinc-200' : 'bg-zinc-900 border-zinc-800';
  const modalBgClass = isDay ? 'bg-white text-black' : 'bg-[#0b0b0b] text-white';
  const mutedClass = isDay ? 'text-zinc-500' : 'text-zinc-400';

  // History API Back Button
  const handleBackNavigation = useCallback(() => {
    if (lightboxImage) {
      setLightboxImage(null);
      return;
    }
    if (lightboxVideo) {
      setLightboxVideo(null);
      return;
    }
    if (isStoryViewerOpen) {
      setIsStoryViewerOpen(false);
      return;
    }
    if (isStoryPublisherOpen) {
      setIsStoryPublisherOpen(false);
      return;
    }
    if (isCallOpen) {
      setIsCallOpen(false);
      return;
    }
    if (activeTab !== 'chat') {
      setActiveTab('chat');
      return;
    }
    onBack();
  }, [lightboxImage, lightboxVideo, isStoryViewerOpen, isStoryPublisherOpen, isCallOpen, activeTab, onBack]);

  useModalBackHandler(true, handleBackNavigation, `group-chat-${group.id}`);

  useEffect(() => {
    return onSnapshot(
      doc(db, 'groups', group.id),
      (snap) => {
        if (snap.exists()) setLiveGroup({ id: snap.id, ...snap.data() } as Group);
      },
      (err) => {
        if (err.code !== 'permission-denied') console.warn('Erro ao ouvir grupo:', err.message);
      }
    );
  }, [group.id]);

  useEffect(() => {
    const q = query(collection(db, `groups/${group.id}/messages`), orderBy('timestamp', 'asc'));
    return onSnapshot(
      q,
      (snapshot) => {
        setMessages(snapshot.docs.map((d) => ({ id: d.id, ...d.data() })) as GroupMessage[]);
      },
      (err) => {
        if (err.code !== 'permission-denied') console.warn('Erro ao ouvir mensagens do grupo:', err.message);
      }
    );
  }, [group.id]);

  useEffect(() => {
    const fetchMembers = async () => {
      try {
        const snaps = await Promise.all((liveGroup.members || []).map((id) => getDoc(doc(db, 'users', id))));
        setGroupMembersDetails(
          snaps.filter((s) => s.exists()).map((s) => ({ id: s.id, ...s.data() })) as UserProfileMember[]
        );
      } catch (e) {
        console.error(e);
      }
    };
    void fetchMembers();
  }, [liveGroup.members]);

  // Ouvir pedidos pendentes de entrada (apenas para admin do grupo)
  useEffect(() => {
    if (!isGroupAdmin) {
      setPendingRequests([]);
      return;
    }
    const q = query(collection(db, `groups/${group.id}/joinRequests`), where('status', '==', 'pending'));
    return onSnapshot(
      q,
      (snap) => {
        setPendingRequests(snap.docs.map((d) => ({ id: d.id, ...d.data() })) as PendingJoinRequest[]);
      },
      () => setPendingRequests([])
    );
  }, [group.id, isGroupAdmin]);

  // Notificação social dedicada aos membros do grupo (limitada a 20 para eficiência)
  const notifyGroupMembers = useCallback(
    (preview: string) => {
      const recipients = (liveGroup.members || []).filter((uid) => uid && uid !== myUid).slice(0, 20);
      recipients.forEach((uid) => {
        void triggerSocialNotification(uid, 'group_message', myUid, myName, myAvatar || '', {
          groupId: group.id,
          textPreview: `${liveGroup.name}: ${preview.slice(0, 70)}`,
        });
      });
    },
    [liveGroup.members, liveGroup.name, myUid, myName, myAvatar, group.id]
  );

  const handleSendMessage = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!newMessage.trim() || !myUid || sending) return;
    const text = newMessage.trim();
    setNewMessage('');
    setSending(true);

    try {
      await addDoc(collection(db, `groups/${group.id}/messages`), {
        text,
        senderId: myUid,
        senderName: myName,
        senderAvatar: myAvatar || '',
        timestamp: serverTimestamp(),
      });
      await updateDoc(doc(db, 'groups', group.id), {
        lastMessage: text,
        lastMessageTime: serverTimestamp(),
      });
      notifyGroupMembers(text);
    } catch {
      showToast('Erro ao enviar mensagem.');
      setNewMessage(text);
    } finally {
      setSending(false);
    }
  };

  const uploadMediaFile = useCallback(
    async (file: File) => {
      if (!myUid || uploadingMedia) return;
      if (file.size > 60 * 1024 * 1024) {
        showToast('Ficheiro demasiado grande (máx. 60MB).');
        return;
      }
      setUploadingMedia(true);

      try {
        const lower = file.name.toLowerCase();
        const isVideo = file.type.startsWith('video/') || /\.(mp4|mov|webm)$/i.test(lower);
        const isAudio = file.type.startsWith('audio/') || /\.(mp3|m4a|wav|ogg|aac)$/i.test(lower);
        const isPdf = file.type.includes('pdf') || lower.endsWith('.pdf');
        const mediaType: GroupMessage['mediaType'] = isVideo
          ? 'video'
          : isAudio
          ? 'audio'
          : isPdf
          ? 'pdf'
          : 'image';

        const lastMessageLabel = isVideo
          ? '🎬 Vídeo curto partilhado'
          : isAudio
          ? '🎤 Nota de áudio'
          : isPdf
          ? `📄 ${file.name}`
          : '📷 Foto partilhada';

        const storageRef = ref(storage, `groups/${group.id}/media/${Date.now()}_${file.name}`);
        const uploadTask = uploadBytesResumable(storageRef, file);

        uploadTask.on(
          'state_changed',
          undefined,
          () => {
            setUploadingMedia(false);
            showToast('Falha ao enviar ficheiro.');
          },
          async () => {
            const mediaUrl = await getDownloadURL(uploadTask.snapshot.ref);
            await addDoc(collection(db, `groups/${group.id}/messages`), {
              mediaUrl,
              mediaType,
              fileName: file.name,
              senderId: myUid,
              senderName: myName,
              senderAvatar: myAvatar || '',
              timestamp: serverTimestamp(),
            });
            await updateDoc(doc(db, 'groups', group.id), {
              lastMessage: lastMessageLabel,
              lastMessageTime: serverTimestamp(),
            });
            notifyGroupMembers(lastMessageLabel);
            setUploadingMedia(false);
            showToast('Enviado para a comunidade!');
          }
        );
      } catch {
        setUploadingMedia(false);
        showToast('Erro ao processar ficheiro.');
      }
    },
    [group.id, myUid, myName, myAvatar, uploadingMedia, notifyGroupMembers, showToast]
  );

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) void uploadMediaFile(file);
  };

  const publishGroupStory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!storyFile || !myUid || uploadingStory) return;
    setUploadingStory(true);

    const storageRef = ref(storage, `groups/${group.id}/stories/${myUid}_${Date.now()}_${storyFile.name}`);
    const uploadTask = uploadBytesResumable(storageRef, storyFile);

    uploadTask.on(
      'state_changed',
      (snap) => {
        setStoryProgress(Math.round((snap.bytesTransferred / snap.totalBytes) * 100));
      },
      () => setUploadingStory(false),
      async () => {
        const mediaUrl = await getDownloadURL(uploadTask.snapshot.ref);
        await updateDoc(doc(db, 'groups', group.id), {
          groupStory: {
            mediaUrl,
            mediaType: storyFile.type.startsWith('video/') ? 'video' : 'image',
            caption: storyCaption.trim(),
            senderId: myUid,
            senderName: myName,
            createdAt: serverTimestamp(),
          },
        });
        setStoryFile(null);
        setStoryCaption('');
        setUploadingStory(false);
        setIsStoryPublisherOpen(false);
        setIsStoryViewerOpen(true);
        showToast('Story do grupo publicado!');
      }
    );
  };

  const handleRemoveMember = async (member: UserProfileMember) => {
    if (!isGroupAdmin || member.id === myUid) return;
    try {
      await updateDoc(doc(db, 'groups', group.id), {
        members: arrayRemove(member.id),
      });
      showToast(`${member.name || 'Membro'} foi removido do grupo.`);
    } catch {
      showToast('Não foi possível remover o membro.');
    }
  };

  const handleApproveRequest = async (req: PendingJoinRequest) => {
    if (!isGroupAdmin) return;
    try {
      await updateDoc(doc(db, 'groups', group.id), {
        members: arrayUnion(req.uid),
      });
      await deleteDoc(doc(db, `groups/${group.id}/joinRequests`, req.id));
      void triggerSocialNotification(req.uid, 'group_accepted', myUid, myName, myAvatar || '', {
        groupId: group.id,
        textPreview: `Foste aceite na comunidade ${liveGroup.name}!`,
      });
      showToast(`${req.userName || 'Utilizador'} aprovado na comunidade!`);
    } catch {
      showToast('Erro ao aprovar pedido.');
    }
  };

  const handleRejectRequest = async (req: PendingJoinRequest) => {
    if (!isGroupAdmin) return;
    try {
      await deleteDoc(doc(db, `groups/${group.id}/joinRequests`, req.id));
      showToast('Pedido recusado.');
    } catch {
      showToast('Erro ao recusar pedido.');
    }
  };

  const leaveGroup = async () => {
    if (liveGroup.adminId === myUid) {
      showToast('O administrador deve transferir a gestão antes de sair.');
      return;
    }
    await updateDoc(doc(db, 'groups', group.id), { members: arrayRemove(myUid) });
    showToast('Saíste do grupo.');
    onBack();
  };

  // Lista filtrada de multimédia partilhada no grupo
  const sharedMediaMessages = useMemo(() => {
    return messages
      .filter((m) => m.mediaUrl && m.mediaType)
      .filter((m) => (mediaFilter === 'all' ? true : m.mediaType === mediaFilter))
      .reverse();
  }, [messages, mediaFilter]);

  return (
    <div
      className={`fixed inset-0 h-[100dvh] z-50 flex flex-col ${
        isDay ? 'bg-[#f4f5f7] text-zinc-950' : 'bg-[#050505] text-white'
      }`}
    >
      <GroupHeader
        liveGroup={liveGroup}
        onBack={onBack}
        isDay={isDay}
        onOpenStoryViewer={() => setIsStoryViewerOpen(true)}
        onOpenStoryPublisher={() => setIsStoryPublisherOpen(true)}
        onStartCall={(type) => {
          setCallType(type);
          setIsCallOpen(true);
        }}
        onOpenMembers={() => setActiveTab('members')}
        onToggleMoreMenu={() => setIsMoreOpen(!isMoreOpen)}
        isMoreOpen={isMoreOpen}
        onOpenPublisherFromMenu={() => {
          setIsMoreOpen(false);
          setIsStoryPublisherOpen(true);
        }}
        onLeaveGroup={leaveGroup}
      />

      {/* NAVEGAÇÃO INTERNA DA COMUNIDADE: CHAT | MULTIMÉDIA | MEMBROS & MODERAÇÃO */}
      <div
        className={`shrink-0 px-3 py-2 border-b flex items-center gap-2 ${
          isDay ? 'bg-white border-zinc-200' : 'bg-[#0b0b0e] border-white/10'
        }`}
      >
        {(
          [
            { id: 'chat', label: 'Chat', icon: MessageCircle, badge: 0 },
            {
              id: 'media',
              label: 'Multimédia',
              icon: Film,
              badge: messages.filter((m) => m.mediaUrl).length,
            },
            {
              id: 'members',
              label: isGroupAdmin ? 'Membros & Moderação' : 'Membros',
              icon: Users,
              badge: pendingRequests.length,
            },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`flex-1 min-h-[38px] px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition ${
                isActive
                  ? 'bg-red-600 text-white shadow-sm'
                  : isDay
                  ? 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200'
                  : 'bg-white/[0.06] text-zinc-300 hover:bg-white/10'
              }`}
            >
              <Icon size={14} />
              <span className="truncate">{tab.label}</span>
              {tab.badge > 0 && (
                <span
                  className={`text-[10px] font-black px-1.5 py-0.5 rounded-full tabular-nums ${
                    isActive ? 'bg-white/20 text-white' : 'bg-red-600/20 text-red-500'
                  }`}
                >
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* ABA 1: CHAT EM TEMPO REAL */}
      {activeTab === 'chat' && (
        <GroupChatBox
          messages={messages}
          myUid={myUid}
          isDay={isDay}
          newMessage={newMessage}
          setNewMessage={setNewMessage}
          onSendMessage={handleSendMessage}
          sending={sending}
          uploadingMedia={uploadingMedia}
          onFileUpload={handleFileUpload}
          onVoiceNoteUpload={(file) => void uploadMediaFile(file)}
          onOpenLightbox={setLightboxImage}
        />
      )}

      {/* ABA 2: GALERIA MULTIMÉDIA DO GRUPO */}
      {activeTab === 'media' && (
        <div
          className={`flex-1 overflow-y-auto p-4 space-y-4 ${isDay ? 'bg-[#f4f5f7]' : 'bg-[#070709]'}`}
          style={{ paddingBottom: 'max(24px, env(safe-area-inset-bottom))' }}
        >
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
            {(
              [
                ['all', 'Tudo'],
                ['video', 'Vídeos'],
                ['image', 'Fotos'],
                ['audio', 'Áudios'],
              ] as const
            ).map(([val, lbl]) => (
              <button
                key={val}
                type="button"
                onClick={() => setMediaFilter(val)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition ${
                  mediaFilter === val
                    ? 'bg-red-600 text-white'
                    : isDay
                    ? 'bg-white text-zinc-700 border border-zinc-200'
                    : 'bg-zinc-900 text-zinc-300 border border-white/10'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>

          {sharedMediaMessages.length === 0 ? (
            <div className="py-16 text-center space-y-2 opacity-70">
              <ImageIcon size={36} className="mx-auto text-zinc-500" />
              <p className="text-xs font-bold">Ainda sem conteúdos multimédia nesta categoria.</p>
              <p className={`text-[11px] ${mutedClass}`}>
                Vídeos curtos, fotos e áudios enviados no chat aparecem automaticamente aqui.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
              {sharedMediaMessages.map((item) => {
                if (item.mediaType === 'image' && item.mediaUrl) {
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setLightboxImage(item.mediaUrl!)}
                      className="relative aspect-square rounded-2xl overflow-hidden bg-zinc-900 border border-white/10 group"
                    >
                      <img
                        src={item.mediaUrl}
                        alt=""
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                      />
                      <span className="absolute bottom-1.5 left-1.5 right-1.5 text-[10px] font-bold text-white bg-black/60 backdrop-blur-md px-2 py-0.5 rounded-full truncate">
                        {item.senderName}
                      </span>
                    </button>
                  );
                }

                if (item.mediaType === 'video' && item.mediaUrl) {
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setLightboxVideo(item.mediaUrl!)}
                      className="relative aspect-square rounded-2xl overflow-hidden bg-black border border-white/10 group flex items-center justify-center"
                    >
                      <video
                        src={`${item.mediaUrl}#t=0.001`}
                        muted
                        playsInline
                        preload="metadata"
                        className="w-full h-full object-cover opacity-80"
                      />
                      <div className="absolute inset-0 flex items-center justify-center">
                        <div className="w-11 h-11 rounded-full bg-red-600/90 text-white flex items-center justify-center shadow-lg">
                          <Play size={18} fill="white" className="ml-0.5" />
                        </div>
                      </div>
                      <span className="absolute bottom-1.5 left-1.5 right-1.5 text-[10px] font-bold text-white bg-black/65 px-2 py-0.5 rounded-full truncate">
                        {item.senderName}
                      </span>
                    </button>
                  );
                }

                if (item.mediaType === 'audio' && item.mediaUrl) {
                  return (
                    <div
                      key={item.id}
                      className={`col-span-2 rounded-2xl border p-3.5 space-y-2 ${
                        isDay ? 'bg-white border-zinc-200' : 'bg-zinc-900 border-white/10'
                      }`}
                    >
                      <div className="flex items-center gap-2 text-xs font-bold">
                        <Volume2 size={15} className="text-red-500 shrink-0" />
                        <span className="truncate">{item.fileName || 'Áudio do grupo'}</span>
                        <span className={`ml-auto text-[10px] ${mutedClass}`}>{item.senderName}</span>
                      </div>
                      <audio src={item.mediaUrl} controls preload="metadata" className="w-full h-9" />
                    </div>
                  );
                }

                return (
                  <a
                    key={item.id}
                    href={item.mediaUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`rounded-2xl border p-3 flex flex-col justify-between aspect-square ${
                      isDay ? 'bg-white border-zinc-200' : 'bg-zinc-900 border-white/10'
                    }`}
                  >
                    <FileText size={24} className="text-red-500" />
                    <div>
                      <p className="text-xs font-bold line-clamp-2">{item.fileName || 'Documento'}</p>
                      <p className={`text-[10px] mt-1 ${mutedClass}`}>{item.senderName}</p>
                    </div>
                  </a>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ABA 3: MEMBROS & MODERAÇÃO DA COMUNIDADE */}
      {activeTab === 'members' && (
        <div
          className={`flex-1 overflow-y-auto p-4 space-y-5 ${isDay ? 'bg-[#f4f5f7]' : 'bg-[#070709]'}`}
          style={{ paddingBottom: 'max(24px, env(safe-area-inset-bottom))' }}
        >
          {/* Pedidos Pendentes (visível para o Admin do grupo) */}
          {isGroupAdmin && pendingRequests.length > 0 && (
            <section
              className={`rounded-3xl border p-4 space-y-3 ${
                isDay ? 'bg-white border-red-200' : 'bg-zinc-950 border-red-500/30'
              }`}
            >
              <div className="flex items-center gap-2 text-xs font-black text-red-500">
                <Shield size={15} />
                <span>Pedidos de Entrada Pendentes ({pendingRequests.length})</span>
              </div>
              <div className="space-y-2">
                {pendingRequests.map((req) => (
                  <div
                    key={req.id}
                    className={`p-3 rounded-2xl border flex items-center justify-between gap-2 ${
                      isDay ? 'bg-zinc-50 border-zinc-200' : 'bg-zinc-900 border-white/10'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <img
                        src={req.userAvatar || getAvatarFallback(req.userName)}
                        referrerPolicy="no-referrer"
                        alt=""
                        className="w-9 h-9 rounded-full object-cover shrink-0"
                      />
                      <span className="font-bold text-xs truncate">{req.userName || 'Membro Bazar'}</span>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => void handleApproveRequest(req)}
                        className="min-h-[36px] px-3 rounded-full bg-emerald-600 text-white text-[11px] font-bold flex items-center gap-1"
                      >
                        <Check size={13} /> Aprovar
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleRejectRequest(req)}
                        className="min-h-[36px] px-3 rounded-full bg-zinc-700 text-white text-[11px] font-bold"
                      >
                        Recusar
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Lista de Membros Ativos */}
          <section className="max-w-2xl mx-auto space-y-2.5">
            <div className="flex items-center justify-between px-1">
              <h2 className="font-black text-sm tabular-nums">
                Membros da Comunidade ({groupMembersDetails.length})
              </h2>
              {isGroupAdmin && (
                <span className="text-[11px] font-bold text-red-500 flex items-center gap-1">
                  <Shield size={12} /> Modo Moderador
                </span>
              )}
            </div>

            {groupMembersDetails.map((m) => {
              const memberIsAdmin = m.id === liveGroup.adminId;
              return (
                <div
                  key={m.id}
                  className={`p-3 rounded-2xl border flex items-center justify-between gap-2 ${
                    isDay ? 'bg-white border-zinc-200' : 'bg-zinc-900 border-white/10'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <img
                      src={m.profileImage || getAvatarFallback(m.name)}
                      referrerPolicy="no-referrer"
                      alt=""
                      className="w-10 h-10 rounded-full object-cover shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="font-bold text-xs truncate">
                        {m.name || 'Membro Bazar Social'} {m.id === myUid ? '(Tu)' : ''}
                      </p>
                      <p className={`text-[10px] ${memberIsAdmin ? 'text-red-500 font-bold' : mutedClass}`}>
                        {memberIsAdmin ? 'Administrador da Comunidade' : 'Membro'}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {m.id !== myUid && (
                      <button
                        type="button"
                        onClick={() => onOpenDirectMessage(m)}
                        className="min-h-[36px] px-3 rounded-full bg-blue-600 hover:bg-blue-500 text-white text-[11px] font-bold transition"
                      >
                        Mensagem
                      </button>
                    )}
                    {isGroupAdmin && m.id !== myUid && (
                      <button
                        type="button"
                        onClick={() => void handleRemoveMember(m)}
                        className="min-w-[36px] min-h-[36px] rounded-full bg-red-600/15 text-red-500 hover:bg-red-600 hover:text-white flex items-center justify-center transition"
                        title="Remover membro"
                        aria-label={`Remover ${m.name || 'membro'}`}
                      >
                        <UserMinus size={15} />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </section>
        </div>
      )}

      {/* Modal de Publicação de Story do Grupo */}
      {isStoryPublisherOpen && (
        <div className="fixed inset-0 z-[1000] bg-black/90 backdrop-blur-xl flex items-center justify-center p-4">
          <form
            onSubmit={publishGroupStory}
            className={`w-full max-w-sm rounded-3xl border p-5 shadow-2xl ${modalBgClass} ${borderClass}`}
          >
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-black text-sm">Novo Story da Comunidade</h2>
              <button
                type="button"
                onClick={() => setIsStoryPublisherOpen(false)}
                className="p-2 rounded-full bg-zinc-800 text-white"
              >
                <X size={16} />
              </button>
            </div>
            <input
              type="file"
              accept="image/*,video/*"
              onChange={(e) => setStoryFile(e.target.files?.[0] || null)}
              className="w-full text-xs mb-3"
            />
            <input
              value={storyCaption}
              onChange={(e) => setStoryCaption(e.target.value)}
              placeholder="Legenda..."
              className={`w-full mb-3 rounded-xl border p-3 text-xs outline-none ${inputBgClass}`}
            />
            <button
              disabled={!storyFile || uploadingStory}
              className="w-full py-3 rounded-full bg-red-600 text-white text-xs font-black disabled:opacity-50"
            >
              {uploadingStory ? `A publicar... ${storyProgress}%` : 'Publicar Story'}
            </button>
          </form>
        </div>
      )}

      {/* Visualizador de Story do Grupo */}
      {isStoryViewerOpen && liveGroup.groupStory && (
        <div className="fixed inset-0 z-[1010] bg-black flex items-center justify-center">
          <button
            type="button"
            onClick={() => setIsStoryViewerOpen(false)}
            className="absolute top-5 right-5 z-20 min-w-[44px] min-h-[44px] rounded-full bg-white/15 text-white flex items-center justify-center"
            style={{ top: 'max(16px, env(safe-area-inset-top))' }}
          >
            <X size={20} />
          </button>
          {liveGroup.groupStory.mediaType === 'video' ? (
            <video
              src={liveGroup.groupStory.mediaUrl}
              controls
              autoPlay
              playsInline
              className="max-h-full max-w-full object-contain"
            />
          ) : (
            <img
              src={liveGroup.groupStory.mediaUrl}
              alt=""
              referrerPolicy="no-referrer"
              className="max-h-full max-w-full object-contain"
            />
          )}
        </div>
      )}

      {isCallOpen && (
        <GroupCallModal
          isOpen={isCallOpen}
          onClose={() => setIsCallOpen(false)}
          group={liveGroup}
          myUid={myUid}
          myName={myName}
          myAvatar={myAvatar}
          initialType={callType}
          isDay={isDay}
          showToast={showToast}
        />
      )}

      {/* Lightbox de Imagem */}
      {lightboxImage && (
        <div
          className="fixed inset-0 z-[1200] bg-black/95 flex items-center justify-center p-4"
          onClick={() => setLightboxImage(null)}
        >
          <button
            type="button"
            onClick={() => setLightboxImage(null)}
            className="absolute top-5 right-5 min-w-[44px] min-h-[44px] bg-white/15 rounded-full text-white flex items-center justify-center"
            style={{ top: 'max(16px, env(safe-area-inset-top))' }}
          >
            <X size={20} />
          </button>
          <img
            src={lightboxImage}
            alt=""
            referrerPolicy="no-referrer"
            className="max-w-full max-h-full object-contain rounded-xl"
          />
        </div>
      )}

      {/* Lightbox de Vídeo Curto */}
      {lightboxVideo && (
        <div
          className="fixed inset-0 z-[1200] bg-black/95 flex items-center justify-center p-4"
          onClick={() => setLightboxVideo(null)}
        >
          <button
            type="button"
            onClick={() => setLightboxVideo(null)}
            className="absolute top-5 right-5 min-w-[44px] min-h-[44px] bg-white/15 rounded-full text-white flex items-center justify-center"
            style={{ top: 'max(16px, env(safe-area-inset-top))' }}
          >
            <X size={20} />
          </button>
          <video
            src={lightboxVideo}
            controls
            autoPlay
            playsInline
            onClick={(e) => e.stopPropagation()}
            className="max-w-full max-h-[88dvh] object-contain rounded-2xl"
          />
        </div>
      )}
    </div>
  );
};

export default GroupChatModal;