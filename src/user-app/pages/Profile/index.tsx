// ============================================================================
// Profile/index.tsx — Bazar TV Social Network Profile (Mega Brain Zero-Buffer Edition)
// ============================================================================
import React, { useState, useRef, useEffect, useCallback, memo } from 'react';
import { db, storage } from '../../../shared/services/firebase';
import { useAuth } from '../../../modules/auth/auth.hooks';
import { toggleFollowUser } from '../../../shared/services/followService';
import { toggleClipLike } from '../../../shared/services/likeService';
import { 
  doc, updateDoc, getDoc, getDocs, collection, query, where,
  serverTimestamp, arrayUnion, arrayRemove, increment, writeBatch, deleteDoc, limit
} from 'firebase/firestore';
import { ref, uploadBytesResumable, getDownloadURL } from 'firebase/storage';
import { useNavigate, useParams } from 'react-router-dom';
import { 
  X, Users, UserPlus, UserCheck, Star, MessageSquare, Play, ShieldCheck, Camera, 
  Trash2, Video, Settings, Edit3, Plus, Lock, Key, ShieldAlert, Smartphone, EyeOff, 
  HelpCircle, ChevronRight, Activity, BarChart2, Send, AtSign, Sparkles, Heart, MapPin, 
  Globe, ChevronLeft, CheckCheck, Clock, FileText, Download, Image as ImageIconLucide, Loader2,
  Bell, ChevronDown, Eye, Upload, Image as ImageIcon, User
} from 'lucide-react';
import { StoryViewer, StoryItem, isStoryActive24h } from '../../../modules/Story/StoryViewer';
import { StoryCreator } from '../../../modules/Story/StoryCreator';
import { ProfileMediaModal } from './ProfileMediaModal';
import { ProfileInboxModal } from './ProfileInboxModal';
import { ProfileInsightsModal } from './ProfileInsightsModal';
import { ProfileSettingsModal } from './ProfileSettingsModal';
import AudioDetailsModal from '../../pages/ClipsFeed/AudioDetailsModal';
import { ImmersivePublishModal } from './ImmersivePublishModal';
import ChatBotBazar from '../../../shared/components/ChatBotBazar';
import { triggerSocialNotification } from '../../../shared/services/NotificationService';
import { useModalBackHandler } from '../../../shared/hook/useModalBackHandler';

const getAvatarFallback = (name?: string) =>
  `https://ui-avatars.com/api/?name=${encodeURIComponent(name || 'Bazar Social')}&background=18181b&color=ffffff&bold=true`;

export interface User {
  id?: string; uid?: string; name?: string; email?: string; role?: string; profileImage?: string; coverImage?: string;
  savedClips?: string[]; favoriteClips?: string[];
  followersCount?: number; followingCount?: number; followers?: string[]; following?: string[];
  friends?: string[]; incomingRequests?: string[]; outgoingRequests?: string[];
  bio?: string; verified?: boolean; createdAt?: any; plan?: string; isSubscriber?: boolean;
  address?: string; country?: string; username?: string; phone?: string; gender?: string; birthDate?: any; website?: string; language?: string;
  soundEnabled?: boolean; dataSaverEnabled?: boolean;
  recentActivity?: any[]; activityHistory?: any[]; blockedUsers?: string[]; blockedUserIds?: string[];
  pushNotificationsEnabled?: boolean; emailNotificationsEnabled?: boolean;
  privateAccount?: boolean; activityStatus?: boolean; twoFactorEnabled?: boolean;
}

export interface ClipItem { 
  id: string; title: string; description?: string; videoUrl: string; 
  publisherId?: string; publisherName?: string; publisherAvatar?: string; userId?: string; 
  likedBy?: string[]; viewedBy?: string[]; guestViewedBy?: string[]; viewsCount?: number; createdAt?: any;
  imageUrls?: string[]; isTextPost?: boolean; bgColor?: string;
  audioTrackUrl?: string; audioUrl?: string; likesCount?: number; coverUrl?: string;
}

export interface UserProfileProps { user?: User | any; onBack?: () => void; onUpdateUser?: (u: Partial<User>) => void; onLogout?: () => void; }

type ProfileTab = 'cortes' | 'friends' | 'mylist' | 'mentions' | 'about';

const FOLLOW_LIST_BATCH = 60;

// Utilitários de Cache Persistente Inteligente (Zero Perda ao Voltar)
const getPersistentCache = (key: string) => {
  const data = localStorage.getItem(key);
  if (!data) return null;
  try {
    const parsed = JSON.parse(data);
    if (Date.now() - parsed.timestamp > 86400000) return null;
    return parsed.payload;
  } catch (e) { return null; }
};

const setPersistentCache = (key: string, payload: any) => {
  try {
    localStorage.setItem(key, JSON.stringify({ timestamp: Date.now(), payload }));
  } catch (e) {}
};

const Toast: React.FC<{ message: string }> = ({ message }) => (
  <div className="fixed bottom-20 left-1/2 transform -translate-x-1/2 bg-white text-black px-5 sm:px-6 py-3 rounded-full shadow-2xl z-[700] flex items-center gap-3 animate-bounce border border-zinc-200 max-w-[90vw]">
    <span className="font-bold text-sm tracking-wide truncate">{message}</span>
  </div>
);

const formatCount = (num: number = 0): string => {
  if (num >= 1000000) return (num / 1000000).toFixed(1).replace('.0', '') + ' mi';
  if (num >= 1000) return (num / 1000).toFixed(1).replace('.0', '') + ' mil';
  return num.toString();
};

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

const useModalLifecycle = (isOpen: boolean, onClose: () => void) => {
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!isOpen) return;
    document.body.style.overflow = 'hidden';
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseRef.current();
    };
    window.addEventListener('keydown', handleKey);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', handleKey);
    };
  }, [isOpen]);
};

// ==========================================
// SMART GRID CLIP — MODO MEGA BRAIN (Zero Buffer & Scroll Fluido)
// ==========================================
const SmartGridClip: React.FC<{
  clip: ClipItem;
  onClick: () => void;
  isOwnProfile?: boolean;
  onDelete?: (e: React.MouseEvent, id: string) => void;
  showFav?: boolean;
  isFav?: boolean;
  onToggleFav?: (e: React.MouseEvent, id: string) => void;
  getRealClipViews: (clip: ClipItem) => number;
}> = memo(({ clip, onClick, isOwnProfile, onDelete, showFav, isFav, onToggleFav, getRealClipViews }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [shouldLoad, setShouldLoad] = useState(false);

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        // Janela de antecipação ampliada para 800px para evitar qualquer atraso no scroll reverso (baixo para cima)
        setShouldLoad(entry.isIntersecting);
      },
      { rootMargin: '800px 0px 800px 0px', threshold: 0 }
    );
    if (containerRef.current) observer.observe(containerRef.current);
    return () => observer.disconnect();
  }, []);

  const realViews = getRealClipViews(clip);
  const hasPhotos = clip.imageUrls && clip.imageUrls.length > 0;
  const isText = clip.isTextPost || (!hasPhotos && !clip.videoUrl && clip.description);
  const firstImage = hasPhotos ? clip.imageUrls![0] : clip.coverUrl;
  const isHLS = clip.videoUrl?.includes('.m3u8');

  return (
    <div 
      ref={containerRef} 
      onClick={onClick} 
      className="relative aspect-[9/16] bg-zinc-950 cursor-pointer group overflow-hidden border border-white/5 will-change-transform"
    >
      {shouldLoad ? (
        <>
          {firstImage ? (
            <img src={firstImage} alt="" className="w-full h-full object-cover transition-opacity duration-300" loading="lazy" />
          ) : isText ? (
            <div className={`w-full h-full flex items-center justify-center p-2 text-center text-white ${clip.bgColor || 'bg-gradient-to-br from-zinc-800 to-black'}`}>
              <p className="text-[9px] sm:text-[11px] font-black line-clamp-4 drop-shadow-md break-words">{clip.description || clip.title}</p>
            </div>
          ) : isHLS ? (
            <div className="w-full h-full flex flex-col items-center justify-center bg-zinc-900 text-zinc-500">
               <Video className="w-6 h-6 mb-1 opacity-50" />
               <span className="text-[9px] font-bold opacity-70">Bazar Social</span>
            </div>
          ) : (
            <video src={`${clip.videoUrl}#t=0.001`} className="w-full h-full object-cover" muted playsInline preload="metadata" />
          )}

          {showFav && onToggleFav && (
            <button onClick={(e) => onToggleFav(e, clip.id)} className="absolute top-2 right-2 z-15 opacity-80 hover:opacity-100">
              <Star size={13} className={isFav ? 'fill-amber-400 text-amber-400' : 'text-white'} />
            </button>
          )}

          <div className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-black/80 to-transparent pointer-events-none" />
          <div className="absolute bottom-2 left-2 flex items-center gap-1">
            <Play size={10} className="fill-white text-white drop-shadow-md" />
            <span className="text-[11px] font-bold text-white drop-shadow-md">{formatCount(realViews)}</span>
          </div>
          
          {isOwnProfile && onDelete && !showFav && (
            <button onClick={(e) => onDelete(e, clip.id)} className="absolute top-2 right-2 p-1.5 bg-black/50 backdrop-blur-md rounded-full text-white opacity-0 group-hover:opacity-100 transition-opacity hover:bg-red-600">
              <Trash2 size={11} className="text-white" />
            </button>
          )}
        </>
      ) : (
        <div className="w-full h-full bg-zinc-900/40 animate-pulse" />
      )}
    </div>
  );
}, (prevProps, nextProps) => prevProps.clip.id === nextProps.clip.id && prevProps.isFav === nextProps.isFav);

// ==========================================
// COMPONENTE PRINCIPAL DO PERFIL
// ==========================================
const UserProfile: React.FC<UserProfileProps> = ({ user: parentUser, onBack, onUpdateUser, onLogout }) => {
  const isDay = useTimeBasedTheme();
  const { userData, user: authUser } = useAuth();
  const { userId: routeUserId } = useParams<{ userId?: string }>();
  const navigate = useNavigate();

  const myUid: string = authUser?.uid || parentUser?.uid || parentUser?.id || '';
  const targetUserId: string = routeUserId || myUid;
  const isOwnProfile: boolean = !routeUserId || routeUserId === myUid;

  const profileImageRef = useRef<HTMLInputElement>(null);
  const coverImageRef = useRef<HTMLInputElement>(null);

  const [activeTab, setActiveTab] = useState<ProfileTab>('cortes');
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const [otherProfileData, setOtherProfileData] = useState<User | null>(() => {
    return getPersistentCache(`bazar_profile_${routeUserId || myUid}`);
  });
  const displayUser: User = isOwnProfile
    ? ((userData as User | null) || parentUser || {})
    : (otherProfileData || {});

  const [savedClipsList, setSavedClipsList] = useState<ClipItem[]>([]);
  const [publishedClipsList, setPublishedClipsList] = useState<ClipItem[]>(() => {
    const cached = getPersistentCache(`bazar_clips_${routeUserId || myUid}`);
    return cached?.published || [];
  });
  const [savedFilter, setSavedFilter] = useState<'todos' | 'favoritos'>('todos');
  const [favoriteIds, setFavoriteIds] = useState<string[]>([]);

  const [friendUsers, setFriendUsers] = useState<User[]>([]);
  const [incomingUsers, setIncomingUsers] = useState<User[]>([]);
  const [outgoingUsers, setOutgoingUsers] = useState<User[]>([]);
  const [friendIds, setFriendIds] = useState<string[]>([]);
  const [incomingIds, setIncomingIds] = useState<string[]>([]);
  const [outgoingIds, setOutgoingIds] = useState<string[]>([]);
  const [myOwnFriendIds, setMyOwnFriendIds] = useState<string[]>([]);

  const [followersCount, setFollowersCount] = useState<number>(() => {
    const cached = getPersistentCache(`bazar_profile_${routeUserId || myUid}`);
    return cached?.followersCount || 0;
  });
  const [followingCount, setFollowingCount] = useState<number>(() => {
    const cached = getPersistentCache(`bazar_profile_${routeUserId || myUid}`);
    return cached?.followingCount || 0;
  });
  const [totalLikesCount, setTotalLikesCount] = useState<number>(() => {
    const cached = getPersistentCache(`bazar_clips_${routeUserId || myUid}`);
    return cached?.likes || 0;
  });
  const [isFollowing, setIsFollowing] = useState<boolean>(false);
  const [followLoading, setFollowLoading] = useState<boolean>(false);

  const [userStories, setUserStories] = useState<StoryItem[]>([]);
  const [isStoryViewerOpen, setIsStoryViewerOpen] = useState<boolean>(false);
  const [isStoryCreatorOpen, setIsStoryCreatorOpen] = useState<boolean>(false);

  const [isAvatarMenuOpen, setIsAvatarMenuOpen] = useState<boolean>(false);
  const [viewingImage, setViewingImage] = useState<string | null>(null);
  const [viewingImageTitle, setViewingImageTitle] = useState<string>('');

  const [activeMediaClipId, setActiveMediaClipId] = useState<string | null>(null);
  const [isInboxOpen, setIsInboxOpen] = useState<boolean>(false);

  const [isFollowModalOpen, setIsFollowModalOpen] = useState<boolean>(false);
  const [followModalType, setFollowModalType] = useState<'followers' | 'following'>('followers');
  const [followModalUsers, setFollowModalUsers] = useState<User[]>([]);
  const [followModalTotal, setFollowModalTotal] = useState<number>(0);
  const [loadingFollowModal, setLoadingFollowModal] = useState<boolean>(false);

  const [isLikesModalOpen, setIsLikesModalOpen] = useState<boolean>(false);

  const [isEditProfileOpen, setIsEditProfileOpen] = useState<boolean>(false);
  const [editName, setEditName] = useState<string>('');
  const [editBio, setEditBio] = useState<string>('');
  const [editEmail, setEditEmail] = useState<string>('');
  const [editAddress, setEditAddress] = useState<string>('');
  const [editCountry, setEditCountry] = useState<string>('');
  const [savingProfile, setSavingProfile] = useState<boolean>(false);

  const [isSettingsModalOpen, setIsSettingsModalOpen] = useState<boolean>(false);
  const [isInsightsOpen, setIsInsightsOpen] = useState<boolean>(false);
  const [isChatbotOpen, setIsChatbotOpen] = useState(false);
  const [audioDetailsOpen, setAudioDetailsOpen] = useState(false);
  const [selectedAudio, setSelectedAudio] = useState<{title:string; artist?:string; url?:string; coverUrl?:string}>();
  const [immersiveOpen, setImmersiveOpen] = useState(false);
  const [immersiveAudio, setImmersiveAudio] = useState<{url:string; name:string}>();
  const [isBioExpanded, setIsBioExpanded] = useState<boolean>(false);

  const showToast = useCallback((msg: string) => { setToastMsg(msg); setTimeout(() => setToastMsg(null), 3000); }, []);
  const openChatbot = useCallback(() => { setIsInboxOpen(false); setIsSettingsModalOpen(false); setIsChatbotOpen(true); }, []);
  const openAudioDetails = useCallback((audio?: { title: string; artist?: string; url?: string; coverUrl?: string }) => { setSelectedAudio(audio); setAudioDetailsOpen(true); }, []);
  
  const handleUseSound = useCallback((audioUrl: string, audioTitle: string) => { 
    setImmersiveAudio({ url: audioUrl, name: audioTitle }); 
    setAudioDetailsOpen(false); 
    setImmersiveOpen(true); 
  }, []);
  
  const getRealClipViews = useCallback((clip: ClipItem): number => { const real = (clip.viewedBy?.length || 0) + (clip.guestViewedBy?.length || 0); return real > 0 ? real : (clip.viewsCount || 0); }, []);
  const sortedPublishedClips = [...publishedClipsList].sort((a, b) => getRealClipViews(b) - getRealClipViews(a));

  const fetchUsersByIds = async (ids: string[]): Promise<User[]> => {
    if (ids.length === 0) return [];
    const snaps = await Promise.all(ids.map(id => getDoc(doc(db, 'users', id))));
    return snaps.filter(s => s.exists()).map(s => ({ id: s.id, ...s.data() } as User));
  };

  useEffect(() => {
    const profileCacheKey = `bazar_profile_${targetUserId}`;
    const clipsCacheKey = `bazar_clips_${targetUserId}`;

    const fetchProfileAndStories = async () => {
      if (!targetUserId) return;
      try {
        let targetData: any = userData;
        if (!isOwnProfile) {
          const targetSnap = await getDoc(doc(db, 'users', targetUserId));
          if (targetSnap.exists()) { 
            targetData = { id: targetSnap.id, role: '', ...targetSnap.data() } as User; 
            setOtherProfileData(targetData); 
            setPersistentCache(profileCacheKey, targetData);
          }
        } else if (!targetData) {
          const targetSnap = await getDoc(doc(db, 'users', targetUserId));
          if (targetSnap.exists()) { targetData = { id: targetSnap.id, ...targetSnap.data() } as User; }
        }

        setFollowersCount(targetData?.followersCount || 0);
        setFollowingCount(targetData?.followingCount || 0);

        const friendsListIds: string[] = targetData?.friends || [];
        const inReqIds: string[] = targetData?.incomingRequests || [];
        const outReqIds: string[] = targetData?.outgoingRequests || [];
        setFriendIds(friendsListIds);
        setIncomingIds(inReqIds);
        setOutgoingIds(outReqIds);

        const [fUsers, iUsers, oUsers] = await Promise.all([
          fetchUsersByIds(friendsListIds),
          fetchUsersByIds(inReqIds),
          fetchUsersByIds(outReqIds)
        ]);
        setFriendUsers(fUsers);
        setIncomingUsers(iUsers);
        setOutgoingUsers(oUsers);

        if (!isOwnProfile && myUid) {
          try {
            const meSnap = await getDoc(doc(db, 'users', myUid));
            if (meSnap.exists()) {
              setMyOwnFriendIds(meSnap.data().friends || []);
            }
          } catch (e: any) {
            if (e?.code !== 'permission-denied') console.warn("Erro ao carregar amigos:", e);
          }
          try {
            const followingSnap = await getDoc(doc(db, `users/${myUid}/following/${targetUserId}`));
            setIsFollowing(followingSnap.exists());
          } catch (e: any) {
            if (e?.code !== 'permission-denied') console.warn("Erro ao verificar seguidor:", e);
            setIsFollowing(false);
          }
        }

        if (targetData?.name) setEditName(targetData.name);
        if (targetData?.bio) setEditBio(targetData.bio);
        if (targetData?.email) setEditEmail(targetData.email);
        if (targetData?.address) setEditAddress(targetData.address);
        if (targetData?.country) setEditCountry(targetData.country);

        try {
          const storiesSnap = await getDocs(query(collection(db, 'stories'), where('userId', '==', targetUserId)));
          const activeStories = storiesSnap.docs
            .map(d => ({ id: d.id, ...d.data() } as StoryItem))
            .filter(s => isStoryActive24h(s));
          setUserStories(activeStories);
        } catch (e: any) {
          if (e?.code !== 'permission-denied') {
            console.warn("Erro ao carregar stories:", e);
          }
          setUserStories([]);
        }
      } catch (e: any) {
        if (e?.code !== 'permission-denied') {
          console.warn("Erro ao carregar perfil:", e);
        }
      }
    };

    const fetchClipsSilently = async () => {
      try {
        const clipsQuery = query(collection(db, "clips"), where("publisherId", "==", targetUserId));
        const clipsSnap = await getDocs(clipsQuery);
        const fetched = clipsSnap.docs.map(d => ({ id: d.id, ...d.data() } as ClipItem));
        
        const published = fetched.length > 0 ? fetched : (await getDocs(collection(db, "clips"))).docs.map(d => ({ id: d.id, ...d.data() } as ClipItem)).filter(c => c.userId === targetUserId || c.publisherId === targetUserId);
        
        setPublishedClipsList(published);
        const totalLikes = published.reduce((acc, c) => acc + Math.max(Number(c.likesCount) || 0, c.likedBy?.length || 0), 0);
        setTotalLikesCount(totalLikes);

        if (isOwnProfile && myUid) {
          const meSnap = await getDoc(doc(db, 'users', myUid));
          if (meSnap.exists()) {
            const savedIds: string[] = meSnap.data().savedClips || [];
            setFavoriteIds(meSnap.data().favoriteClips || []);
            const allClipsSnap = await getDocs(collection(db, "clips"));
            const allFetched = allClipsSnap.docs.map(d => ({ id: d.id, ...d.data() } as ClipItem));
            setSavedClipsList(allFetched.filter(c => savedIds.includes(c.id)));
          }
        }

        setPersistentCache(clipsCacheKey, { published, likes: totalLikes });
      } catch (e: any) {
        if (e?.code !== 'permission-denied') {
          console.warn(e);
        }
      }
    };

    fetchProfileAndStories();
    fetchClipsSilently();
  }, [targetUserId, isOwnProfile, myUid]);

  const refreshStories = useCallback(async () => {
    if (!targetUserId) return;
    try {
      const storiesSnap = await getDocs(query(collection(db, 'stories'), where('userId', '==', targetUserId)));
      const activeStories = storiesSnap.docs
        .map((d) => ({ id: d.id, ...d.data() } as StoryItem))
        .filter((s) => isStoryActive24h(s));
      setUserStories(activeStories);
    } catch {
      // ignora
    }
  }, [targetUserId]);

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>, type: 'profile' | 'cover') => {
    const file = e.target.files?.[0];
    if (!file || !myUid) return;
    try {
      const storageRef = ref(storage, `users/${myUid}/${type}_${Date.now()}`);
      const uploadTask = uploadBytesResumable(storageRef, file);
      uploadTask.on('state_changed', null, () => showToast("Erro no upload."), async () => {
        const downloadURL = await getDownloadURL(uploadTask.snapshot.ref);
        const fieldToUpdate = type === 'profile' ? 'profileImage' : 'coverImage';
        await updateDoc(doc(db, 'users', myUid), { [fieldToUpdate]: downloadURL });
        if (onUpdateUser) onUpdateUser({ [fieldToUpdate]: downloadURL });
        showToast(`${type === 'profile' ? 'Foto de Perfil' : 'Capa'} atualizada!`);
      });
    } catch (e) { showToast('Falha no upload.'); }
  };

  const handleToggleFollow = async () => {
    if (!myUid || isOwnProfile || !targetUserId) return;
    setFollowLoading(true);
    try {
      await toggleFollowUser(myUid, targetUserId, isFollowing);
      setIsFollowing(!isFollowing);
      setFollowersCount(prev => isFollowing ? Math.max(0, prev - 1) : prev + 1);
      showToast(isFollowing ? 'Deixaste de seguir.' : `A seguir ${displayUser.name}!`);

      if (!isFollowing) {
        await triggerSocialNotification(
          targetUserId,
          'follow',
          myUid,
          authUser?.displayName || userData?.name || 'Membro',
          authUser?.photoURL || userData?.profileImage || ''
        );
      }
    } catch (err) {
      console.error(err);
      showToast('Erro ao atualizar seguimento.');
    } finally { setFollowLoading(false); }
  };

  const handleAcceptRequest = async (targetId: string) => {
    if (!myUid) return;
    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'users', myUid), { incomingRequests: arrayRemove(targetId), friends: arrayUnion(targetId) });
      batch.update(doc(db, 'users', targetId), { outgoingRequests: arrayRemove(myUid), friends: arrayUnion(myUid) });
      await batch.commit();
      
      setIncomingIds(prev => prev.filter(id => id !== targetId));
      setFriendIds(prev => [...prev, targetId]);
      const acceptedUser = incomingUsers.find(u => u.id === targetId);
      setIncomingUsers(prev => prev.filter(u => u.id !== targetId));
      if (acceptedUser) setFriendUsers(prev => [...prev, acceptedUser]);
      showToast('Agora são amigos!');

      await triggerSocialNotification(
        targetId,
        'friend_accepted',
        myUid,
        authUser?.displayName || userData?.name || 'Membro',
        authUser?.photoURL || userData?.profileImage || '',
        { textPreview: 'Aceitou o teu pedido de amizade!' }
      );
    } catch (e) { showToast('Erro ao aceitar pedido.'); }
  };

  const handleDeclineRequest = async (targetId: string) => {
    if (!myUid) return;
    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'users', myUid), { incomingRequests: arrayRemove(targetId) });
      batch.update(doc(db, 'users', targetId), { outgoingRequests: arrayRemove(myUid) });
      await batch.commit();
      setIncomingIds(prev => prev.filter(id => id !== targetId));
      setIncomingUsers(prev => prev.filter(u => u.id !== targetId));
      showToast('Pedido recusado.');
    } catch (e) {}
  };

  const handleOpenFollowersModal = async (type: 'followers' | 'following'): Promise<void> => {
    setFollowModalType(type); setIsFollowModalOpen(true); setLoadingFollowModal(true); setFollowModalUsers([]);
    try {
      const subColRef = collection(db, `users/${targetUserId}/${type}`);
      const snap = await getDocs(query(subColRef, limit(FOLLOW_LIST_BATCH)));
      const userIds = snap.docs.map(d => d.data().userId || d.id).filter(Boolean);
      
      setFollowModalTotal(userIds.length);
      if (userIds.length === 0) { setFollowModalUsers([]); setLoadingFollowModal(false); return; }

      const snaps = await Promise.all(userIds.map(id => getDoc(doc(db, 'users', id))));
      setFollowModalUsers(snaps.filter(s => s.exists()).map(s => ({ id: s.id, ...s.data() } as User)));
    } catch (e) { showToast("Erro ao carregar lista."); } finally { setLoadingFollowModal(false); }
  };

  const handleToggleFavorite = async (e: React.MouseEvent, clipId: string) => {
    e.stopPropagation();
    if (!myUid) return;
    const isFav = favoriteIds.includes(clipId);
    try {
      await updateDoc(doc(db, 'users', myUid), { favoriteClips: isFav ? arrayRemove(clipId) : arrayUnion(clipId) });
      setFavoriteIds(prev => isFav ? prev.filter(id => id !== clipId) : [...prev, clipId]);
      showToast(isFav ? 'Removido dos favoritos.' : 'Adicionado aos favoritos!');
    } catch (err) { showToast('Erro ao atualizar favoritos.'); }
  };

  const handleDeleteClip = async (e: React.MouseEvent, clipId: string) => {
    e.stopPropagation();
    if (!isOwnProfile || !window.confirm("Eliminar este corte permanentemente?")) return;
    try {
      await deleteDoc(doc(db, 'clips', clipId)); setPublishedClipsList(prev => prev.filter(c => c.id !== clipId)); showToast("Corte eliminado.");
    } catch (err) { showToast("Erro ao eliminar."); }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!myUid) return;
    setSavingProfile(true);
    try {
      await updateDoc(doc(db, 'users', myUid), { name: editName, bio: editBio, email: editEmail, address: editAddress, country: editCountry });
      if (onUpdateUser) onUpdateUser({ name: editName, bio: editBio, email: editEmail, address: editAddress, country: editCountry });
      showToast("Perfil atualizado!"); setIsEditProfileOpen(false);
    } catch (err) { showToast("Erro ao atualizar."); } finally { setSavingProfile(false); }
  };

  const visibleSavedClips: ClipItem[] = savedFilter === 'favoritos' ? savedClipsList.filter(c => favoriteIds.includes(c.id)) : savedClipsList;
  const mutualFriends = !isOwnProfile ? friendUsers.filter(u => myOwnFriendIds.includes(u.id!)) : [];

  useModalLifecycle(isFollowModalOpen, () => setIsFollowModalOpen(false));
  useModalLifecycle(isLikesModalOpen, () => setIsLikesModalOpen(false));
  useModalLifecycle(isEditProfileOpen, () => setIsEditProfileOpen(false));

  // Garante que o scroll vertical da página Perfil nunca fica bloqueado no computador (Mac/Windows)
  const hasAnyFullscreenModalOpen = Boolean(
    activeMediaClipId ||
    isFollowModalOpen ||
    isLikesModalOpen ||
    isEditProfileOpen ||
    isStoryViewerOpen ||
    isStoryCreatorOpen ||
    isInboxOpen ||
    isSettingsModalOpen ||
    isInsightsOpen ||
    immersiveOpen ||
    viewingImage ||
    isChatbotOpen
  );

  useEffect(() => {
    if (!hasAnyFullscreenModalOpen) {
      document.body.style.overflow = '';
      document.documentElement.style.overflow = '';
    }
  }, [hasAnyFullscreenModalOpen]);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
    document.body.style.overflow = '';
    document.documentElement.style.overflow = '';
  }, [targetUserId]);

  useModalBackHandler(isAvatarMenuOpen, () => setIsAvatarMenuOpen(false), 'profile-avatar-menu');
  useModalBackHandler(Boolean(viewingImage), () => setViewingImage(null), 'profile-image-viewer');
  useModalBackHandler(isFollowModalOpen, () => setIsFollowModalOpen(false), 'profile-follow-list');
  useModalBackHandler(isEditProfileOpen, () => setIsEditProfileOpen(false), 'profile-edit');
  useModalBackHandler(isLikesModalOpen, () => setIsLikesModalOpen(false), 'profile-likes');
  useModalBackHandler(isInboxOpen, () => setIsInboxOpen(false), 'profile-inbox');
  useModalBackHandler(audioDetailsOpen, () => setAudioDetailsOpen(false), 'profile-audio-details');

  if (!displayUser || (!isOwnProfile && !otherProfileData && !displayUser.name)) {
    return ( <div className={`min-h-screen ${isDay ? 'bg-[#f5f5f5] text-black' : 'bg-[#141414] text-white'} flex items-center justify-center`}><div className="animate-spin rounded-full h-10 w-10 border-t-2 border-red-600"></div></div> );
  }

  const textMutedClass = isDay ? 'text-zinc-600' : 'text-zinc-400';
  const hasActiveStories = userStories.length > 0;
  const activeMediaList: ClipItem[] = publishedClipsList.length > 0 ? sortedPublishedClips : savedClipsList;
  const memberSinceYear = displayUser.createdAt?.toDate ? displayUser.createdAt.toDate().getFullYear() : '2026';

  return (
    <div className={`min-h-screen transition-colors duration-500 pb-28 font-sans relative ${isDay ? 'bg-[#f5f5f5] text-black' : 'bg-[#141414] text-white'}`}>
      {toastMsg && <Toast message={toastMsg} />}
      <input type="file" ref={profileImageRef} onChange={(e) => handleImageUpload(e, 'profile')} accept="image/*" className="hidden" />
      <input type="file" ref={coverImageRef} onChange={(e) => handleImageUpload(e, 'cover')} accept="image/*" className="hidden" />

      <div 
        className={`relative h-44 md:h-52 w-full group ${isOwnProfile ? 'cursor-pointer' : ''}`} 
        style={{ paddingTop: 'env(safe-area-inset-top, 0px)' }} 
        onClick={() => {
          if (displayUser.coverImage) {
            setViewingImage(displayUser.coverImage);
            setViewingImageTitle('Fotografia de Capa');
          }
        }}
      >
        <div className="absolute inset-0 bg-gradient-to-b from-black/25 via-transparent to-black/75 z-10" />
        {displayUser.coverImage ? (
          <img
            src={displayUser.coverImage}
            alt="Capa"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover absolute inset-0 opacity-85 group-hover:opacity-95 transition-opacity"
          />
        ) : (
          <div className="w-full h-full absolute inset-0 bg-gradient-to-br from-[#2b090d] via-[#121216] to-black" />
        )}
        
        <div className="absolute left-4 z-20" style={{ top: 'calc(env(safe-area-inset-top, 0px) + 1rem)' }}>
          <button onClick={(e) => { e.stopPropagation(); onBack ? onBack() : navigate(-1); }} className="flex items-center justify-center w-10 h-10 bg-black/55 backdrop-blur-md rounded-full text-white hover:bg-white/20 transition-all active:scale-95" aria-label="Voltar">←</button>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-3 sm:px-4 md:px-6 relative z-20">
        <div className="flex flex-col sm:flex-row items-start sm:items-end justify-between gap-4 pb-4">
          
          <div className="flex flex-col sm:flex-row items-start sm:items-end gap-4 md:gap-6 w-full sm:w-auto min-w-0">
            
            <div className="relative group shrink-0 -mt-10 sm:-mt-12 md:-mt-16">
              <div 
                className={`w-24 h-24 md:w-32 md:h-32 rounded-full border-4 ${isDay ? 'border-white' : 'border-[#141414]'} bg-zinc-900 overflow-hidden shadow-2xl relative p-0.5 ${hasActiveStories ? 'bg-gradient-to-tr from-amber-400 via-red-600 to-rose-500 cursor-pointer' : 'bg-zinc-700'}`} 
                onClick={() => { 
                  if (hasActiveStories) {
                    setIsStoryViewerOpen(true);
                  } else if (displayUser.profileImage) {
                    setViewingImage(displayUser.profileImage);
                    setViewingImageTitle('Fotografia de Perfil');
                  }
                }}
              >
                <div className="w-full h-full rounded-full overflow-hidden bg-zinc-900 relative">
                  {displayUser.profileImage ? ( 
                    <img src={displayUser.profileImage} alt="Perfil" referrerPolicy="no-referrer" className="w-full h-full object-cover" /> 
                  ) : ( 
                    <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-red-600 to-black text-white text-2xl font-bold">{displayUser?.name?.charAt(0).toUpperCase() || "?"}</div> 
                  )}
                </div>
              </div>

              {isOwnProfile && ( 
                <button 
                  onClick={(e) => { e.stopPropagation(); setIsAvatarMenuOpen(true); }} 
                  className="absolute bottom-0 right-0 bg-red-600 hover:bg-red-500 text-white rounded-full p-2 border-2 border-current shadow-lg z-30 transition-transform active:scale-95 cursor-pointer"
                  title="Opções de Perfil e Story"
                >
                  <Plus size={15} strokeWidth={3} />
                </button> 
              )}
            </div>

            <div className="flex flex-col text-left min-w-0 w-full pb-1 sm:pb-2 md:pb-3">
              <div className="flex items-center gap-1.5 min-w-0">
                <h1 className="text-xl md:text-2xl font-black tracking-tight truncate">{displayUser.name || "Bazar Social"}</h1>
                {(followersCount > 50 || displayUser.verified) && <ShieldCheck className="text-blue-500 w-4 h-4 shrink-0" fill="currentColor" />}
              </div>
              <p className={`text-[11px] ${textMutedClass} font-medium truncate`}>@{displayUser.name?.toLowerCase().replace(/\s/g, '') || "bazarsocial"}</p>
              
              <div className="flex items-center gap-x-3 gap-y-1 text-xs mt-2 flex-wrap">
                <button type="button" onClick={() => handleOpenFollowersModal('followers')} className="cursor-pointer hover:underline"><strong className="font-extrabold">{formatCount(followersCount)}</strong> Seguidores</button>
                <span className="opacity-50">·</span>
                <button type="button" onClick={() => handleOpenFollowersModal('following')} className="cursor-pointer hover:underline"><strong className="font-extrabold">{formatCount(followingCount)}</strong> A Seguir</button>
                <span className="opacity-50">·</span>
                <button type="button" onClick={() => setIsLikesModalOpen(true)} className="flex items-center gap-1 font-extrabold text-red-500 hover:underline"><Heart size={12} className="fill-red-500 text-red-500" /> {formatCount(totalLikesCount)} Gostos</button>
              </div>

              {displayUser.bio && (
                <div className="mt-1.5 max-w-md">
                  <p className={`text-xs ${textMutedClass} leading-relaxed break-words whitespace-pre-line ${!isBioExpanded && displayUser.bio.length > 120 ? 'line-clamp-2' : ''}`}>
                    {displayUser.bio}
                  </p>
                  {displayUser.bio.length > 120 && (
                    <button onClick={() => setIsBioExpanded(!isBioExpanded)} className="text-[11px] font-bold text-blue-500 hover:underline mt-0.5 flex items-center gap-0.5">
                      {isBioExpanded ? 'Ver menos' : 'Ver mais'} <ChevronDown size={12} className={`transition-transform ${isBioExpanded ? 'rotate-180' : ''}`} />
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-col items-end gap-2 w-full sm:w-auto mt-2 sm:mt-0">
            {isOwnProfile ? (
              <div className="flex flex-col gap-2 w-full">
                <button onClick={() => setIsInboxOpen(true)} className={`w-full px-6 py-2.5 rounded-full font-bold text-xs flex items-center justify-center gap-2 transition-all duration-300 shadow-sm border ${isDay ? 'bg-zinc-100 border-zinc-300 text-zinc-900 hover:bg-zinc-200' : 'bg-zinc-900/90 border-zinc-700 text-zinc-100 hover:bg-zinc-800' } active:scale-95`}>
                  <MessageSquare size={14} className="text-blue-500" /> <span>Mensagens</span>
                </button>
                
                <div className="flex items-center gap-1.5 w-full">
                  <button onClick={() => { setEditName(displayUser.name || ''); setEditBio(displayUser.bio || ''); setEditEmail(displayUser.email || ''); setEditAddress(displayUser.address || ''); setEditCountry(displayUser.country || ''); setIsEditProfileOpen(true); }} className={`flex-[1.8] py-2 px-3 rounded-full font-bold text-[11px] sm:text-xs flex items-center justify-center gap-1 transition-all border whitespace-nowrap ${isDay ? 'bg-zinc-100 border-zinc-300 text-black hover:bg-zinc-200' : 'bg-zinc-900 border-zinc-700 text-white hover:bg-zinc-800'}`}>
                    <Edit3 size={13} className="shrink-0" /> Editar Perfil
                  </button>
                  
                  <button onClick={() => setIsInsightsOpen(true)} className="flex-1 bg-blue-600 hover:bg-blue-500 text-white py-2 px-2 rounded-full font-bold text-[11px] sm:text-xs flex items-center justify-center gap-1 shadow-sm active:scale-95 transition-all whitespace-nowrap">
                    <BarChart2 size={13} className="shrink-0" /> Insight
                  </button>
                  
                  <button onClick={() => setIsSettingsModalOpen(true)} className={`w-8 h-8 rounded-full flex items-center justify-center transition-all border shrink-0 ${isDay ? 'bg-zinc-200 border-zinc-300 text-zinc-700 hover:bg-zinc-300' : 'bg-zinc-800 border-zinc-700 text-zinc-300 hover:text-white'}`}>
                    <Settings size={13} />
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-2 justify-end w-full">
                <button onClick={handleToggleFollow} disabled={followLoading} className={`px-4 py-2 rounded-full font-bold text-xs shadow-lg active:scale-95 transition-transform flex items-center gap-1 ${isFollowing ? 'bg-zinc-800 text-white border border-zinc-700' : 'bg-red-600 hover:bg-red-700 text-white'}`}>{isFollowing ? <><UserCheck size={14} /> A Seguir</> : <><UserPlus size={14} /> Seguir</>}</button>
                <button onClick={() => setIsInboxOpen(true)} className={`px-4 py-2 rounded-full font-bold text-xs flex items-center gap-1.5 transition-all border shadow-sm ${isDay ? 'bg-zinc-100 border-zinc-300 text-black hover:bg-zinc-200' : 'bg-zinc-800 border-zinc-700 text-white hover:bg-zinc-700'}`}><MessageSquare size={13} className="text-blue-500" /> Mensagem</button>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className={`w-full h-px ${isDay ? 'bg-zinc-200' : 'bg-white/10'}`} />

      <div className="max-w-7xl mx-auto px-3 sm:px-4 md:px-6 flex items-center gap-2.5 overflow-x-auto overscroll-x-contain no-scrollbar py-4">
        {[ 
          { id: 'cortes', label: `Publicações (${sortedPublishedClips.length})` }, 
          { id: 'friends', label: `Amigos (${friendIds.length})` }, 
          { id: 'mylist', label: `Guardados (${savedClipsList.length})` }, 
          { id: 'mentions', label: `Menções (0)` }, 
          { id: 'about', label: 'Sobre' } 
        ].map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button 
              key={tab.id} 
              onClick={() => setActiveTab(tab.id as ProfileTab)} 
              className={`px-4 py-2 text-xs font-bold tracking-wide transition-all whitespace-nowrap rounded-full border backdrop-blur-md shrink-0 active:scale-95 shadow-sm ${
                isActive 
                  ? '!bg-red-600 !text-white !border-red-600 shadow-md'
                  : (isDay ? 'bg-zinc-100/80 border-zinc-300 text-zinc-700 hover:bg-zinc-200' : 'bg-zinc-900/60 border-white/10 text-zinc-300 hover:bg-zinc-800/80 hover:text-white')
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      <div className="w-full max-w-7xl mx-auto mt-6">
        {activeTab === 'cortes' && (
          <div className="w-full">
            {sortedPublishedClips.length === 0 ? (
              <div className={`p-16 text-center ${textMutedClass}`}><Video className="w-10 h-10 mx-auto mb-2 opacity-30" /><p className="text-xs font-medium">Nenhuma publicação efetuada.</p></div>
            ) : (
              <div className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-6 gap-[2px] w-full bg-black">
                {sortedPublishedClips.map((clip) => (
                  <SmartGridClip 
                    key={clip.id} 
                    clip={clip} 
                    onClick={() => setActiveMediaClipId(clip.id)} 
                    isOwnProfile={isOwnProfile} 
                    onDelete={handleDeleteClip} 
                    getRealClipViews={getRealClipViews} 
                  />
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'friends' && (
          <div className="p-4 md:p-6 max-w-2xl mx-auto space-y-6">
            {isOwnProfile && incomingUsers.length > 0 && (
              <div className={`p-4 rounded-2xl border ${isDay ? 'bg-zinc-100 border-zinc-200' : 'bg-zinc-900 border-zinc-800'}`}>
                <h4 className="font-bold text-xs mb-3 text-red-500">Pedidos de Amizade Recebidos ({incomingUsers.length})</h4>
                <div className="space-y-2">
                  {incomingUsers.map(u => (
                    <div key={u.id} className="flex items-center justify-between bg-black/20 p-2.5 rounded-xl">
                      <div className="flex items-center gap-2.5 cursor-pointer" onClick={() => navigate(`/profile/${u.id}`)}>
                        <img src={u.profileImage || getAvatarFallback(u.name)} referrerPolicy="no-referrer" alt="" className="w-9 h-9 rounded-full object-cover" />
                        <span className="font-bold text-xs">{u.name}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <button onClick={() => handleAcceptRequest(u.id!)} className="bg-red-600 hover:bg-red-700 text-white text-[10px] font-bold px-3 py-1.5 rounded-full">Aceitar</button>
                        <button onClick={() => handleDeclineRequest(u.id!)} className="bg-zinc-800 text-zinc-300 text-[10px] font-bold px-3 py-1.5 rounded-full">Recusar</button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {!isOwnProfile && mutualFriends.length > 0 && (
              <div className={`p-3.5 rounded-2xl border bg-blue-500/10 border-blue-500/20 text-xs`}>
                <p className="font-bold text-blue-400 mb-1">Amigos em comum ({mutualFriends.length})</p>
                <div className="flex items-center gap-2 overflow-x-auto py-1">
                  {mutualFriends.map(mf => (
                    <div key={mf.id} onClick={() => navigate(`/profile/${mf.id}`)} className="flex items-center gap-1.5 bg-black/30 px-2.5 py-1 rounded-full cursor-pointer shrink-0">
                      <img src={mf.profileImage || getAvatarFallback(mf.name)} referrerPolicy="no-referrer" alt="" className="w-5 h-5 rounded-full object-cover" />
                      <span className="font-bold text-[11px] text-white">{mf.name}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div>
              <h3 className="text-sm font-bold mb-3">Amigos Conectados ({friendUsers.length})</h3>
              {friendUsers.length === 0 ? (
                <p className={`text-xs ${textMutedClass} py-8 text-center`}>Ainda sem amigos adicionados.</p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {friendUsers.map(u => (
                    <div key={u.id} className={`flex items-center justify-between p-3 rounded-2xl border ${isDay ? 'bg-zinc-100 border-zinc-200' : 'bg-zinc-900 border-zinc-800'}`}>
                      <div className="flex items-center gap-3 cursor-pointer" onClick={() => navigate(`/profile/${u.id}`)}>
                        <div className="relative">
                          <img src={u.profileImage || getAvatarFallback(u.name)} referrerPolicy="no-referrer" alt="" className="w-10 h-10 rounded-full object-cover" />
                          <span className="absolute bottom-0 right-0 w-3 h-3 bg-green-500 rounded-full border-2 border-zinc-900" title="Ativo recentemente" />
                        </div>
                        <div>
                          <p className="font-bold text-xs">{u.name}</p>
                          <p className="text-[10px] text-zinc-400">Ativo</p>
                        </div>
                      </div>
                      <button onClick={() => setIsInboxOpen(true)} className="bg-blue-600 hover:bg-blue-500 text-white text-[11px] font-bold px-3 py-1.5 rounded-xl">Chat</button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === 'mylist' && isOwnProfile && (
          <div className="p-4 md:p-6 space-y-8">
            <div>
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-sm font-bold">Cortes Guardados</h3>
                <div className={`flex items-center gap-1.5 p-1 rounded-full border ${isDay ? 'bg-zinc-200 border-zinc-300' : 'bg-zinc-900 border-zinc-800'}`}>
                  <button onClick={() => setSavedFilter('todos')} className={`px-3 py-1 rounded-full text-[10px] font-bold transition-all ${savedFilter === 'todos' ? (isDay ? 'bg-black text-white' : 'bg-white text-black') : textMutedClass}`}>Todos</button>
                  <button onClick={() => setSavedFilter('favoritos')} className={`px-3 py-1 rounded-full text-[10px] font-bold transition-all ${savedFilter === 'favoritos' ? 'bg-amber-500 text-black' : textMutedClass}`}>Favoritos</button>
                </div>
              </div>
              
              {visibleSavedClips.length === 0 ? ( 
                <div className={`p-12 text-center ${textMutedClass}`}><p className="text-xs">Nenhum corte guardado.</p></div> 
              ) : (
                <div className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-6 gap-[2px]">
                  {visibleSavedClips.map((clip) => (
                    <SmartGridClip 
                      key={clip.id} 
                      clip={clip} 
                      onClick={() => setActiveMediaClipId(clip.id)} 
                      showFav 
                      isFav={favoriteIds.includes(clip.id)} 
                      onToggleFav={handleToggleFavorite} 
                      getRealClipViews={getRealClipViews} 
                    />
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === 'mentions' && ( <div className="p-12 text-center max-w-sm mx-auto space-y-3"><AtSign className="w-10 h-10 mx-auto text-zinc-500 opacity-50" /><h3 className="text-sm font-bold">Menções em Curtas</h3><p className={`text-xs ${textMutedClass}`}>Publicações de outros membros onde {displayUser.name || 'este perfil'} foi marcado.</p></div> )}

        {activeTab === 'about' && (
          <div className="p-6 md:p-12 max-w-xl mx-auto space-y-6">
            <p className={`${textMutedClass} text-xs leading-relaxed text-center break-words whitespace-pre-line`}>{displayUser.bio || "Nenhuma biografia disponibilizada."}</p>
            <div className={`border-t pt-4 flex flex-col gap-3 text-xs ${isDay ? 'border-zinc-200' : 'border-zinc-800'}`}>
              <div className="flex justify-between items-center gap-2 py-1.5 border-b border-inherit"><span className={textMutedClass}>Membro desde</span><span className="font-bold">{memberSinceYear}</span></div>
              <div className="flex justify-between items-center gap-2 py-1.5 border-b border-inherit"><span className={textMutedClass}>Morada</span><span className="font-bold flex items-center gap-1 text-right"><MapPin size={12} className="shrink-0" /> {displayUser.address || 'Não informada'}</span></div>
              <div className="flex justify-between items-center gap-2 py-1.5 border-b border-inherit"><span className={textMutedClass}>País</span><span className="font-bold flex items-center gap-1 text-right"><Globe size={12} className="shrink-0" /> {displayUser.country || 'Não informado'}</span></div>
              <div className="flex justify-between items-center gap-2 py-1.5 border-b border-inherit"><span className={textMutedClass}>Segurança/Conta</span><span className="text-green-500 font-bold flex items-center gap-1"><ShieldCheck size={14} /> Protegida</span></div>
            </div>
            {isOwnProfile && onLogout && ( <button onClick={onLogout} className="w-full bg-red-600 hover:bg-red-700 text-white py-2.5 rounded-xl font-bold text-xs mt-4">Terminar Sessão</button> )}
          </div>
        )}
      </div>

      {isAvatarMenuOpen && (
        <div className={`fixed inset-0 z-[900] flex flex-col animate-fade-in ${isDay ? 'bg-white/95 text-black' : 'bg-black/95 text-white'} backdrop-blur-md`}>
          <div className={`p-4 pt-12 flex items-center justify-between border-b shrink-0 ${isDay ? 'border-zinc-200 bg-white/50' : 'border-white/10 bg-zinc-950/50'}`}>
            <h2 className="font-black text-base tracking-wide flex items-center gap-2">
              <Sparkles size={18} className="text-red-500" /> Opções de Perfil e Story
            </h2>
            <button onClick={() => setIsAvatarMenuOpen(false)} className={`p-2.5 rounded-full active:scale-95 transition-transform ${isDay ? 'bg-zinc-100 text-black hover:bg-zinc-200' : 'bg-white/10 text-white hover:bg-white/20'}`}><X size={20} /></button>
          </div>

          <div className="flex-1 overflow-y-auto px-4 py-8 max-w-lg mx-auto w-full space-y-4">
            <button 
              onClick={() => { setIsAvatarMenuOpen(false); setIsStoryCreatorOpen(true); }}
              className={`w-full flex items-center justify-between p-4 rounded-2xl border transition-all group cursor-pointer shadow-lg ${isDay ? 'bg-zinc-50 border-zinc-200 hover:bg-red-50 hover:border-red-500/50' : 'bg-zinc-900 border-white/10 hover:bg-red-500/10 hover:border-red-500/50'}`}
            >
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-2xl bg-red-600/20 text-red-500 flex items-center justify-center shrink-0 group-hover:scale-110 transition-transform"><Plus size={24} /></div>
                <div className="text-left">
                  <p className={`font-black text-sm ${isDay ? 'text-black' : 'text-white'}`}>Adicionar Story</p>
                  <p className="text-xs text-zinc-400 font-medium">Partilha um momento temporário com os teus seguidores</p>
                </div>
              </div>
              <ChevronRight size={18} className="text-zinc-500" />
            </button>

            {hasActiveStories && (
              <button 
                onClick={() => { setIsAvatarMenuOpen(false); setIsStoryViewerOpen(true); }}
                className={`w-full flex items-center justify-between p-4 rounded-2xl border transition-all group cursor-pointer shadow-lg ${isDay ? 'bg-zinc-50 border-zinc-200 hover:bg-blue-50 hover:border-blue-500/50' : 'bg-zinc-900 border-white/10 hover:bg-blue-500/10 hover:border-blue-500/50'}`}
              >
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-2xl bg-blue-600/20 text-blue-500 flex items-center justify-center shrink-0 group-hover:scale-110 transition-transform"><Eye size={24} /></div>
                  <div className="text-left">
                    <p className={`font-black text-sm ${isDay ? 'text-black' : 'text-white'}`}>Ver Story Atual</p>
                    <p className="text-xs text-zinc-400 font-medium">Visualiza o teu story ativo no momento</p>
                  </div>
                </div>
                <ChevronRight size={18} className="text-zinc-500" />
              </button>
            )}

            <button 
              onClick={() => { setIsAvatarMenuOpen(false); profileImageRef.current?.click(); }}
              className={`w-full flex items-center justify-between p-4 rounded-2xl border transition-all group cursor-pointer shadow-lg ${isDay ? 'bg-zinc-50 border-zinc-200 hover:bg-amber-50 hover:border-amber-500/50' : 'bg-zinc-900 border-white/10 hover:bg-amber-500/10 hover:border-amber-500/50'}`}
            >
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-2xl bg-amber-500/20 text-amber-500 flex items-center justify-center shrink-0 group-hover:scale-110 transition-transform"><Upload size={24} /></div>
                <div className="text-left">
                  <p className={`font-black text-sm ${isDay ? 'text-black' : 'text-white'}`}>Alterar Foto de Perfil</p>
                  <p className="text-xs text-zinc-400 font-medium">Carrega uma nova imagem a partir do teu dispositivo</p>
                </div>
              </div>
              <ChevronRight size={18} className="text-zinc-500" />
            </button>

            <button 
              onClick={() => { setIsAvatarMenuOpen(false); coverImageRef.current?.click(); }}
              className={`w-full flex items-center justify-between p-4 rounded-2xl border transition-all group cursor-pointer shadow-lg ${isDay ? 'bg-zinc-50 border-zinc-200 hover:bg-purple-50 hover:border-purple-500/50' : 'bg-zinc-900 border-white/10 hover:bg-purple-500/10 hover:border-purple-500/50'}`}
            >
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-2xl bg-purple-500/20 text-purple-500 flex items-center justify-center shrink-0 group-hover:scale-110 transition-transform"><ImageIcon size={24} /></div>
                <div className="text-left">
                  <p className={`font-black text-sm ${isDay ? 'text-black' : 'text-white'}`}>Alterar Foto de Capa</p>
                  <p className="text-xs text-zinc-400 font-medium">Carrega uma nova imagem de capa para o teu perfil</p>
                </div>
              </div>
              <ChevronRight size={18} className="text-zinc-500" />
            </button>

            {displayUser.profileImage && (
              <button 
                onClick={() => { 
                  setIsAvatarMenuOpen(false); 
                  setViewingImage(displayUser.profileImage!);
                  setViewingImageTitle('Fotografia de Perfil');
                }}
                className={`w-full flex items-center justify-between p-4 rounded-2xl border transition-all group cursor-pointer shadow-lg ${isDay ? 'bg-zinc-50 border-zinc-200 hover:bg-emerald-50 hover:border-emerald-500/50' : 'bg-zinc-900 border-white/10 hover:bg-emerald-500/10 hover:border-emerald-500/50'}`}
              >
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-2xl bg-emerald-500/20 text-emerald-500 flex items-center justify-center shrink-0 group-hover:scale-110 transition-transform"><User size={24} /></div>
                  <div className="text-left">
                    <p className={`font-black text-sm ${isDay ? 'text-black' : 'text-white'}`}>Ver Foto de Perfil</p>
                    <p className="text-xs text-zinc-400 font-medium">Ampliar a foto de perfil em ecrã inteiro</p>
                  </div>
                </div>
                <ChevronRight size={18} className="text-zinc-500" />
              </button>
            )}

            {displayUser.coverImage && (
              <button 
                onClick={() => { 
                  setIsAvatarMenuOpen(false); 
                  setViewingImage(displayUser.coverImage!);
                  setViewingImageTitle('Fotografia de Capa');
                }}
                className={`w-full flex items-center justify-between p-4 rounded-2xl border transition-all group cursor-pointer shadow-lg ${isDay ? 'bg-zinc-50 border-zinc-200 hover:bg-indigo-50 hover:border-indigo-500/50' : 'bg-zinc-900 border-white/10 hover:bg-indigo-500/10 hover:border-indigo-500/50'}`}
              >
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-2xl bg-indigo-500/20 text-indigo-500 flex items-center justify-center shrink-0 group-hover:scale-110 transition-transform"><ImageIcon size={24} /></div>
                  <div className="text-left">
                    <p className={`font-black text-sm ${isDay ? 'text-black' : 'text-white'}`}>Ver Foto de Capa</p>
                    <p className="text-xs text-zinc-400 font-medium">Ampliar a foto de capa em ecrã inteiro</p>
                  </div>
                </div>
                <ChevronRight size={18} className="text-zinc-500" />
              </button>
            )}
          </div>
        </div>
      )}

      {viewingImage && (
        <div className="fixed inset-0 bg-black/95 backdrop-blur-xl z-[1000] flex flex-col items-center justify-center p-4 animate-fade-in" onClick={() => setViewingImage(null)}>
          <div className="absolute top-0 inset-x-0 p-4 pt-12 flex items-center justify-between z-20 bg-gradient-to-b from-black/80 to-transparent">
            <span className="font-bold text-sm text-white">{viewingImageTitle}</span>
            <button onClick={() => setViewingImage(null)} className="p-2.5 rounded-full bg-white/10 text-white hover:bg-white/20 active:scale-95"><X size={22} /></button>
          </div>
          <div className="relative max-w-4xl max-h-[85vh] w-full h-full flex items-center justify-center p-2" onClick={(e) => e.stopPropagation()}>
            <img src={viewingImage} alt="Fullscreen" className="max-w-full max-h-full object-contain rounded-2xl shadow-2xl border border-white/10" />
          </div>
        </div>
      )}

      {activeMediaClipId && (
        <ProfileMediaModal
          clips={activeMediaList as any}
          initialClipId={activeMediaClipId}
          currentUserId={myUid}
          currentUserName={displayUser.name || userData?.name || 'Membro Bazar'}
          currentUserAvatar={displayUser.profileImage || userData?.profileImage || ''}
          isOwner={isOwnProfile}
          isDay={isDay}
          onShowToast={showToast}
          onUseAudioTrack={handleUseSound}
          onClose={() => setActiveMediaClipId(null)}
        />
      )}

      <ProfileInboxModal 
        isOpen={isInboxOpen} 
        onClose={() => setIsInboxOpen(false)} 
        myUid={myUid} 
        myName={userData?.name || 'Eu'} 
        myAvatar={userData?.profileImage} 
        onShowToast={showToast}
        isDay={isDay}
        targetUserId={targetUserId}
      />

      <ProfileInsightsModal 
        isOpen={isInsightsOpen} 
        onClose={() => setIsInsightsOpen(false)} 
        isDay={isDay} 
        publishedClips={publishedClipsList} 
        followersCount={followersCount} 
        totalLikesCount={totalLikesCount}
        followingCount={followingCount}
        followersList={friendUsers}
        onOpenProfile={(u) => navigate(`/profile/${u.uid || u.id}`)}
        onPlayClip={(clip) => setActiveMediaClipId(clip.id)}
        onOpenAudio={openAudioDetails}
      />

      <ProfileSettingsModal 
        isOpen={isSettingsModalOpen} 
        onClose={() => setIsSettingsModalOpen(false)} 
        isDay={isDay} 
        myUid={myUid} 
        userData={userData} 
        onShowToast={showToast}
        onOpenChatbot={openChatbot}
        onUpdateUser={(changes) => onUpdateUser?.(changes as Partial<User>)}
      />

      <AudioDetailsModal
        isOpen={audioDetailsOpen}
        onClose={() => setAudioDetailsOpen(false)}
        audioInfo={selectedAudio}
        onUseSound={handleUseSound}
        isDay={isDay}
      />

      <ImmersivePublishModal
        isOpen={immersiveOpen}
        onClose={() => setImmersiveOpen(false)}
        currentUser={userData || parentUser}
        onShowToast={showToast}
        onPublishSuccess={() => { setImmersiveOpen(false); }}
        initialAudioUrl={immersiveAudio?.url}
        initialAudioName={immersiveAudio?.name}
        initialStep="photos-details"
      />

      {isLikesModalOpen && (
        <div className="fixed inset-0 bg-black/85 backdrop-blur-md z-[400] flex items-center justify-center p-3 sm:p-4 animate-fade-in text-left" onClick={() => setIsLikesModalOpen(false)}>
          <div onClick={(e) => e.stopPropagation()} className={`${isDay ? 'bg-white text-black' : 'bg-[#181818] text-white border-zinc-800'} border w-full max-w-xs rounded-3xl overflow-hidden shadow-2xl`}>
            <div className="p-4 border-b flex items-center justify-between border-inherit"><div className="flex items-center gap-2 text-red-500 font-bold text-sm"><Heart size={16} className="fill-red-500" /> Gostos</div><button onClick={() => setIsLikesModalOpen(false)} className={`p-1.5 rounded-full ${isDay ? 'bg-zinc-100 text-zinc-500' : 'bg-zinc-800 text-zinc-400'}`}><X size={15} /></button></div>
            <div className="p-6 text-center space-y-2"><p className="text-3xl font-black text-red-500">{formatCount(totalLikesCount)}</p><p className={`text-xs ${textMutedClass} leading-relaxed`}>Até ao momento, <strong className={isDay ? 'text-black' : 'text-white'}>{displayUser.name || 'este perfil'}</strong> já recebeu <strong>{totalLikesCount.toLocaleString('pt-PT')}</strong> gostos na rede social.</p></div>
          </div>
        </div>
      )}

      {isFollowModalOpen && (
        <div className={`fixed inset-0 z-[500] ${isDay ? 'bg-[#f5f5f5] text-black' : 'bg-[#141414] text-white'} flex flex-col animate-fade-in`}>
          <div className={`flex items-center justify-between p-4 border-b shadow-sm ${isDay ? 'bg-white border-zinc-200' : 'bg-zinc-900 border-zinc-800'}`} style={{ paddingTop: 'max(env(safe-area-inset-top), 16px)' }}>
            <div className="flex items-center gap-3">
              <button onClick={() => setIsFollowModalOpen(false)} className="p-2 -ml-2 rounded-full hover:bg-zinc-200 dark:hover:bg-zinc-800 transition-colors"><ChevronLeft size={24} /></button>
              <h2 className="text-lg font-bold">{followModalType === 'followers' ? 'Seguidores' : 'A Seguir'} <span className="text-zinc-500 text-sm">({formatCount(followModalTotal)})</span></h2>
            </div>
          </div>
          <div className="flex-1 overflow-y-auto p-4">
            {loadingFollowModal ? (
              <div className="flex justify-center items-center h-full"><Loader2 className="w-8 h-8 animate-spin text-blue-500" /></div>
            ) : followModalUsers.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-full text-center space-y-3 text-zinc-500">
                <Users size={48} className="opacity-20" />
                <p className="text-sm font-medium">Ainda não há utilizadores nesta lista.</p>
              </div>
            ) : (
              <div className="flex flex-col gap-4 max-w-2xl mx-auto">
                {followModalUsers.map(u => (
                  <div key={u.id} className={`flex items-center justify-between p-3 rounded-2xl border transition-colors cursor-pointer ${isDay ? 'bg-white border-zinc-200 hover:bg-zinc-50' : 'bg-zinc-900 border-zinc-800 hover:bg-zinc-800/80'}`} onClick={() => { setIsFollowModalOpen(false); navigate(`/profile/${u.id}`); }}>
                    <div className="flex items-center gap-3">
                      <img src={u.profileImage || getAvatarFallback(u.name)} referrerPolicy="no-referrer" className="w-12 h-12 rounded-full object-cover shadow-sm" alt="" />
                      <div>
                        <p className="font-bold text-sm">{u.name}</p>
                        <p className={`text-xs ${textMutedClass}`}>@{u.name?.toLowerCase().replace(/\s/g, '')}</p>
                      </div>
                    </div>
                    <button className={`px-4 py-1.5 rounded-full text-[11px] font-bold border transition-colors ${isDay ? 'border-zinc-300 text-black hover:bg-zinc-100' : 'border-zinc-700 text-white hover:bg-zinc-800'}`}>Ver Perfil</button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {isEditProfileOpen && (
        <div className={`fixed inset-0 z-[500] ${isDay ? 'bg-[#f5f5f5] text-black' : 'bg-[#141414] text-white'} flex flex-col animate-fade-in`}>
          <div className={`flex items-center justify-between p-4 border-b shadow-sm ${isDay ? 'bg-white border-zinc-200' : 'bg-zinc-900 border-zinc-800'}`} style={{ paddingTop: 'max(env(safe-area-inset-top), 16px)' }}>
            <div className="flex items-center gap-3">
              <button onClick={() => setIsEditProfileOpen(false)} className="p-2 -ml-2 rounded-full hover:bg-zinc-200 dark:hover:bg-zinc-800 transition-colors"><X size={24} /></button>
              <h2 className="text-lg font-bold">Editar Perfil</h2>
            </div>
            <button onClick={handleSaveProfile} disabled={savingProfile} className="text-blue-600 font-black text-sm active:scale-95 transition-transform">{savingProfile ? 'A guardar...' : 'Guardar'}</button>
          </div>
          <div className="flex-1 overflow-y-auto p-6 max-w-2xl mx-auto w-full space-y-5">
             <div className="space-y-1.5">
               <label className="text-xs font-bold text-zinc-500 pl-1">Nome Completo</label>
               <input type="text" value={editName} onChange={(e) => setEditName(e.target.value)} className={`w-full p-3 rounded-xl text-sm font-medium outline-none border ${isDay ? 'bg-zinc-100 border-zinc-300 text-black focus:border-black' : 'bg-zinc-900 border-zinc-800 text-white focus:border-white'}`} placeholder="O teu nome..." />
             </div>
             <div className="space-y-1.5">
               <label className="text-xs font-bold text-zinc-500 pl-1">Biografia</label>
               <textarea value={editBio} onChange={(e) => setEditBio(e.target.value)} maxLength={300} className={`w-full p-3 rounded-xl text-sm font-medium outline-none border resize-none h-28 ${isDay ? 'bg-zinc-100 border-zinc-300 text-black focus:border-black' : 'bg-zinc-900 border-zinc-800 text-white focus:border-white'}`} placeholder="Fala um pouco sobre ti..." />
               <p className="text-[10px] text-right text-zinc-500">{editBio.length}/300</p>
             </div>
             <div className="space-y-1.5">
               <label className="text-xs font-bold text-zinc-500 pl-1">Endereço de E-mail</label>
               <input type="email" value={editEmail} onChange={(e) => setEditEmail(e.target.value)} className={`w-full p-3 rounded-xl text-sm font-medium outline-none border ${isDay ? 'bg-zinc-100 border-zinc-300 text-black focus:border-black' : 'bg-zinc-900 border-zinc-800 text-white focus:border-white'}`} placeholder="O teu e-mail..." />
             </div>
             <div className="space-y-1.5">
               <label className="text-xs font-bold text-zinc-500 pl-1">Cidade / Morada</label>
               <input type="text" value={editAddress} onChange={(e) => setEditAddress(e.target.value)} className={`w-full p-3 rounded-xl text-sm font-medium outline-none border ${isDay ? 'bg-zinc-100 border-zinc-300 text-black focus:border-black' : 'bg-zinc-900 border-zinc-800 text-white focus:border-white'}`} placeholder="Onde vives..." />
             </div>
             <div className="space-y-1.5">
               <label className="text-xs font-bold text-zinc-500 pl-1">País</label>
               <input type="text" value={editCountry} onChange={(e) => setEditCountry(e.target.value)} className={`w-full p-3 rounded-xl text-sm font-medium outline-none border ${isDay ? 'bg-zinc-100 border-zinc-300 text-black focus:border-black' : 'bg-zinc-900 border-zinc-800 text-white focus:border-white'}`} placeholder="O teu país..." />
             </div>
          </div>
        </div>
      )}

      {isStoryViewerOpen && (
        <StoryViewer
          stories={userStories}
          currentUserId={myUid}
          currentUserName={userData?.name || authUser?.displayName || 'Membro Bazar'}
          isOwner={isOwnProfile}
          onShowToast={showToast}
          onClose={() => setIsStoryViewerOpen(false)}
        />
      )}
      
      <StoryCreator
        isOpen={isStoryCreatorOpen}
        onClose={() => setIsStoryCreatorOpen(false)}
        user={userData || parentUser}
        onShowToast={showToast}
        onPublished={refreshStories}
      />

      {isChatbotOpen && <ChatBotBazar embedded onClose={() => setIsChatbotOpen(false)} />}

    </div>
  );
};

export default UserProfile;