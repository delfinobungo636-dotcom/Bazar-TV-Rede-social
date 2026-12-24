// GroupChatModal.tsx — Bazar TV Group Conversation (Modular Edition)
import React, { useEffect, useState } from 'react';
import { triggerSocialNotification } from '../../../shared/services/NotificationService';
import { db, storage } from '../../../shared/services/firebase';
import {
  addDoc,
  arrayRemove,
  collection,
  doc,
  getDoc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
} from 'firebase/firestore';
import { ref, uploadBytesResumable, getDownloadURL } from 'firebase/storage';
import { X, Camera, Sparkles } from 'lucide-react';
import { GroupCallModal } from './GroupCallModal';
import { GroupHeader } from './GroupHeader';
import { GroupChatBox, GroupMessage } from './GroupChatBox';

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

  const [isMembersOpen, setIsMembersOpen] = useState(false);
  const [isMoreOpen, setIsMoreOpen] = useState(false);
  const [isStoryViewerOpen, setIsStoryViewerOpen] = useState(false);
  const [isStoryPublisherOpen, setIsStoryPublisherOpen] = useState(false);
  const [isCallOpen, setIsCallOpen] = useState(false);
  const [callType, setCallType] = useState<'audio' | 'video'>('video');

  const [groupMembersDetails, setGroupMembersDetails] = useState<UserProfileMember[]>([]);
  const [storyFile, setStoryFile] = useState<File | null>(null);
  const [storyCaption, setStoryCaption] = useState('');
  const [uploadingStory, setUploadingStory] = useState(false);
  const [storyProgress, setStoryProgress] = useState(0);
  const [lightboxImage, setLightboxImage] = useState<string | null>(null);

  const borderClass = isDay ? 'border-zinc-200' : 'border-zinc-800';
  const inputBgClass = isDay ? 'bg-zinc-100 border-zinc-200' : 'bg-zinc-900 border-zinc-800';
  const modalBgClass = isDay ? 'bg-white text-black' : 'bg-[#0b0b0b] text-white';

  useEffect(() => {
    return onSnapshot(doc(db, 'groups', group.id), (snap) => {
      if (snap.exists()) setLiveGroup({ id: snap.id, ...snap.data() } as Group);
    });
  }, [group.id]);

  useEffect(() => {
    const q = query(collection(db, `groups/${group.id}/messages`), orderBy('timestamp', 'asc'));
    return onSnapshot(q, (snapshot) => {
      setMessages(snapshot.docs.map((d) => ({ id: d.id, ...d.data() })) as GroupMessage[]);
    });
  }, [group.id]);

  useEffect(() => {
    const fetchMembers = async () => {
      try {
        const snaps = await Promise.all((liveGroup.members || []).map((id) => getDoc(doc(db, 'users', id))));
        setGroupMembersDetails(snaps.filter((s) => s.exists()).map((s) => ({ id: s.id, ...s.data() })) as UserProfileMember[]);
      } catch (e) { console.error(e); }
    };
    void fetchMembers();
  }, [liveGroup.members]);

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
      await updateDoc(doc(db, 'groups', group.id), { lastMessage: text, lastMessageTime: serverTimestamp() });
    } catch (err) {
      showToast('Erro ao enviar mensagem.');
      setNewMessage(text);
    } finally { setSending(false); }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !myUid || uploadingMedia) return;
    setUploadingMedia(true);

    try {
      const isPdf = file.type.includes('pdf') || file.name.toLowerCase().endsWith('.pdf');
      const storageRef = ref(storage, `groups/${group.id}/media/${Date.now()}_${file.name}`);
      const uploadTask = uploadBytesResumable(storageRef, file);

      uploadTask.on('state_changed', undefined, () => setUploadingMedia(false), async () => {
        const mediaUrl = await getDownloadURL(uploadTask.snapshot.ref);
        await addDoc(collection(db, `groups/${group.id}/messages`), {
          mediaUrl,
          mediaType: isPdf ? 'pdf' : 'image',
          fileName: file.name,
          senderId: myUid,
          senderName: myName,
          senderAvatar: myAvatar || '',
          timestamp: serverTimestamp(),
        });
        await updateDoc(doc(db, 'groups', group.id), {
          lastMessage: isPdf ? `📄 ${file.name}` : '📷 Imagem partilhada',
          lastMessageTime: serverTimestamp(),
        });
        setUploadingMedia(false);
        showToast('Ficheiro enviado com sucesso.');
      });
    } catch (e) {
      setUploadingMedia(false);
      showToast('Erro ao processar ficheiro.');
    }
  };

  const publishGroupStory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!storyFile || !myUid || uploadingStory) return;
    setUploadingStory(true);

    const storageRef = ref(storage, `groups/${group.id}/stories/${myUid}_${Date.now()}_${storyFile.name}`);
    const uploadTask = uploadBytesResumable(storageRef, storyFile);

    uploadTask.on('state_changed', (snap) => {
      setStoryProgress(Math.round((snap.bytesTransferred / snap.totalBytes) * 100));
    }, () => setUploadingStory(false), async () => {
      const mediaUrl = await getDownloadURL(uploadTask.snapshot.ref);
      await updateDoc(doc(db, 'groups', group.id), {
        groupStory: {
          mediaUrl,
          mediaType: storyFile.type.startsWith('video/') ? 'video' : 'image',
          caption: storyCaption.trim(),
          senderId: myUid,
          senderName: myName,
          createdAt: serverTimestamp(),
        }
      });
      setStoryFile(null);
      setStoryCaption('');
      setUploadingStory(false);
      setIsStoryPublisherOpen(false);
      setIsStoryViewerOpen(true);
      showToast('Story publicado!');
    });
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

  return (
    <div className={`fixed inset-0 z-50 flex flex-col ${isDay ? 'bg-[#f4f5f7] text-zinc-950' : 'bg-[#050505] text-white'}`}>
      <GroupHeader
        liveGroup={liveGroup}
        onBack={onBack}
        isDay={isDay}
        onOpenStoryViewer={() => setIsStoryViewerOpen(true)}
        onOpenStoryPublisher={() => setIsStoryPublisherOpen(true)}
        onStartCall={(type) => { setCallType(type); setIsCallOpen(true); }}
        onOpenMembers={() => setIsMembersOpen(true)}
        onToggleMoreMenu={() => setIsMoreOpen(!isMoreOpen)}
        isMoreOpen={isMoreOpen}
        onOpenPublisherFromMenu={() => { setIsMoreOpen(false); setIsStoryPublisherOpen(true); }}
        onLeaveGroup={leaveGroup}
      />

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
        onOpenLightbox={setLightboxImage}
      />

      {/* Modal de Publicação de Story em Ecrã Inteiro */}
      {isStoryPublisherOpen && (
        <div className="fixed inset-0 z-[1000] bg-black/90 backdrop-blur-xl flex items-center justify-center p-4">
          <form onSubmit={publishGroupStory} className={`w-full max-w-sm rounded-3xl border p-5 shadow-2xl ${modalBgClass} ${borderClass}`}>
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-black text-sm">Novo Story do Grupo</h2>
              <button type="button" onClick={() => setIsStoryPublisherOpen(false)} className="p-2 rounded-full bg-zinc-800 text-white"><X size={16} /></button>
            </div>
            <input type="file" accept="image/*,video/*" onChange={(e) => setStoryFile(e.target.files?.[0] || null)} className="w-full text-xs mb-3" />
            <input value={storyCaption} onChange={(e) => setStoryCaption(e.target.value)} placeholder="Legenda..." className={`w-full mb-3 rounded-xl border p-3 text-xs outline-none ${inputBgClass}`} />
            <button disabled={!storyFile || uploadingStory} className="w-full py-3 rounded-full bg-red-600 text-white text-xs font-black disabled:opacity-50">
              {uploadingStory ? `A publicar... ${storyProgress}%` : 'Publicar Story'}
            </button>
          </form>
        </div>
      )}

      {/* Visualizador de Story em Ecrã Inteiro */}
      {isStoryViewerOpen && liveGroup.groupStory && (
        <div className="fixed inset-0 z-[1010] bg-black flex items-center justify-center">
          <button onClick={() => setIsStoryViewerOpen(false)} className="absolute top-5 right-5 z-20 p-3 rounded-full bg-white/10 text-white"><X size={20} /></button>
          {liveGroup.groupStory.mediaType === 'video' ? (
            <video src={liveGroup.groupStory.mediaUrl} controls autoPlay playsInline className="max-h-full max-w-full object-contain" />
          ) : (
            <img src={liveGroup.groupStory.mediaUrl} alt="" className="max-h-full max-w-full object-contain" />
          )}
        </div>
      )}

      {/* Lista de Membros em Ecrã Inteiro / Modal */}
      {isMembersOpen && (
        <div className="fixed inset-0 z-[1000] bg-black/80 backdrop-blur-xl flex items-center justify-center p-4">
          <div className={`w-full max-w-md max-h-[80vh] rounded-3xl border overflow-hidden shadow-2xl ${modalBgClass} ${borderClass}`}>
            <div className="p-4 border-b flex items-center justify-between">
              <h2 className="font-black text-sm">Membros ({groupMembersDetails.length})</h2>
              <button onClick={() => setIsMembersOpen(false)} className="p-2 rounded-full bg-zinc-800 text-white"><X size={16} /></button>
            </div>
            <div className="p-3 overflow-y-auto max-h-[60vh] space-y-2">
              {groupMembersDetails.map((m) => (
                <div key={m.id} className="p-3 rounded-2xl border flex items-center justify-between bg-zinc-50 dark:bg-zinc-900 border-inherit">
                  <div className="flex items-center gap-3">
                    <img src={m.profileImage || 'https://via.placeholder.com/40'} alt="" className="w-9 h-9 rounded-full object-cover" />
                    <span className="font-bold text-xs">{m.name || 'Membro'}</span>
                  </div>
                  {m.id !== myUid && (
                    <button onClick={() => { setIsMembersOpen(false); onOpenDirectMessage(m); }} className="px-3 py-1.5 rounded-full bg-blue-600 text-white text-[10px] font-bold">Mensagem</button>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {isCallOpen && (
        <GroupCallModal isOpen={isCallOpen} onClose={() => setIsCallOpen(false)} group={liveGroup} myUid={myUid} myName={myName} myAvatar={myAvatar} initialType={callType} isDay={isDay} showToast={showToast} />
      )}

      {lightboxImage && (
        <div className="fixed inset-0 z-[1200] bg-black/95 flex items-center justify-center p-4" onClick={() => setLightboxImage(null)}>
          <button onClick={() => setLightboxImage(null)} className="absolute top-5 right-5 p-3 bg-white/10 rounded-full text-white"><X size={20} /></button>
          <img src={lightboxImage} alt="" className="max-w-full max-h-full object-contain rounded-xl" />
        </div>
      )}
    </div>
  );
};

export default GroupChatModal;