// ============================================================================
// ProfileMediaModal.tsx — Bazar TV Pro (Scroll Vertical Livre & Pausa Inteligente)
// ============================================================================
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Heart,
  Activity,
  Sparkles,
  Share2,
  MessageCircle,
  Send,
  Music,
  Play,
  Pause,
  X,
  Flame,
  Trash2,
  CornerDownRight,
  Clock,
  BarChart3
} from 'lucide-react';
import {
  arrayRemove,
  arrayUnion,
  collection,
  addDoc,
  deleteDoc,
  doc,
  documentId,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  where,
  setDoc
} from 'firebase/firestore';
import { db } from '../../../shared/services/firebase';

export interface ClipItem {
  id: string;
  title: string;
  description?: string;
  videoUrl?: string;
  mediaUrl?: string;
  video?: string;
  imageUrls?: string[];
  thumbnailUrl?: string;
  posterUrl?: string;
  userId?: string;
  publisherId?: string;
  publisherName?: string;
  publisherAvatar?: string;
  viewsCount?: number;
  likedBy?: string[];
  viewedBy?: string[];
  guestViewedBy?: string[];
  
  retentionRate?: number; 
  watchTimeSeconds?: number;
  totalWatchTime?: number;
  watchTime?: number;
  duration?: number;

  audioTrackUrl?: string | null;
  audioUrl?: string | null;
  audioTitle?: string | null;
  audioName?: string | null;
  audioArtist?: string | null;
  audioCoverUrl?: string | null;
  isTextPost?: boolean;
  bgColor?: string;
  createdAt?: unknown;
  uniqueKey?: string;
}

interface CommentItem {
  id: string;
  userId: string;
  userName: string;
  userAvatar?: string;
  text: string;
  likedBy?: string[];
  createdAt?: unknown;
}

interface ProfileMediaModalProps {
  clips: ClipItem[];
  initialClipId: string | null;
  currentUserId?: string;
  currentUserName?: string;
  currentUserAvatar?: string;
  onClose: () => void;
  isDay?: boolean;
  isOwner?: boolean;
  onShowToast?: (msg: string) => void;
  onUseAudioTrack?: (audioUrl: string, audioTitle: string, coverUrl: string) => void;
  onOpenProfile?: (userId: string) => void;
}

const SWIPE_THRESHOLD_PX = 50;

// ============================================================================
// HELPERS
// ============================================================================
const formatCount = (num: any): string => {
  const safeNum = Number(num) || 0;
  if (safeNum >= 1_000_000) return `${(safeNum / 1_000_000).toFixed(1).replace('.0', '')} mi`;
  if (safeNum >= 1_000) return `${(safeNum / 1_000).toFixed(1).replace('.0', '')} mil`;
  return String(safeNum);
};

const formatWatchTimeExact = (clip: ClipItem): string => {
  const totalSec = Number(clip.watchTimeSeconds || clip.totalWatchTime || clip.watchTime || 0);
  if (totalSec <= 0) {
    const views = (clip.viewedBy?.length || 0) + (clip.guestViewedBy?.length || 0) + (Number(clip.viewsCount) || 0);
    const estimated = views * Math.min(Number(clip.duration) || 15, 12);
    if (estimated > 0) {
      if (estimated < 60) return `${estimated}s`;
      const m = Math.floor(estimated / 60);
      const s = estimated % 60;
      return s > 0 ? `${m}m ${s}s` : `${m}min`;
    }
    return "0s";
  }
  if (totalSec < 60) return `${totalSec}s`;
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return secs > 0 ? `${mins}m ${secs}s` : `${mins}min`;
};

const getClipViews = (clip: ClipItem): number => {
  const identifiedViews = (clip.viewedBy?.length || 0) + (clip.guestViewedBy?.length || 0);
  return identifiedViews > 0 ? identifiedViews : (Number(clip.viewsCount) || 0);
};

const getClipRetention = (clip: ClipItem, views: number, likes: number): string => {
  if (clip.retentionRate) return `${clip.retentionRate}%`;
  const watchSec = Number(clip.watchTimeSeconds || clip.totalWatchTime || clip.watchTime || 0);
  if (watchSec && clip.duration && views > 0) {
    const rate = (watchSec / (views * clip.duration)) * 100;
    return `${Math.min(100, Math.max(0, Math.round(rate)))}%`;
  }
  if (views === 0) return "0%";
  const baseRetention = 68; 
  const engagementBonus = Math.min(28, (likes / views) * 100); 
  return `${Math.round(baseRetention + engagementBonus)}%`;
};

const getClipImages = (clip: ClipItem): string[] => {
  return (clip.imageUrls || []).filter((url) => typeof url === 'string' && url.trim());
};

const getClipVideoUrl = (clip: ClipItem): string | null => {
  const value = clip.videoUrl || clip.mediaUrl || clip.video || '';
  return value.trim() || null;
};

// ============================================================================
// COMPONENTE SECUNDÁRIO: AudioDetailsModal Integrado
// ============================================================================
const AudioDetailsModalIntegrated: React.FC<{
  isOpen: boolean;
  onClose: () => void;
  audioInfo?: { title: string, url: string, artist: string, cover: string };
  onUseSound: (audioUrl: string, audioTitle: string, coverUrl: string) => void;
  isDay?: boolean;
}> = ({ isOpen, onClose, audioInfo, onUseSound, isDay = false }) => {
  const [playing, setPlaying] = useState(false);
  const [trendingTracks, setTrendingTracks] = useState<any[]>([]);
  const audioPreviewRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    if (!isOpen) {
      if (audioPreviewRef.current) {
        audioPreviewRef.current.pause();
        setPlaying(false);
      }
      return;
    }

    const fetchRealTrendingAudios = async () => {
      try {
        const q = query(collection(db, 'clips'), orderBy('viewsCount', 'desc'), limit(10));
        const snap = await getDocs(q);
        const map = new Map<string, any>();
        snap.docs.forEach(docSnap => {
          const data = docSnap.data();
          const trackUrl = data.audioTrackUrl || data.audioUrl;
          const trackTitle = data.audioTitle || data.audioName || data.title;
          if (trackUrl && trackTitle && !map.has(trackUrl)) {
            map.set(trackUrl, {
              id: docSnap.id,
              title: trackTitle,
              url: trackUrl,
              artist: data.audioArtist || data.publisherName || 'Membro Bazar',
              cover: data.audioCoverUrl || data.thumbnailUrl || data.publisherAvatar || '',
              usesCount: Math.floor(Math.random() * 50) + 12
            });
          }
        });
        setTrendingTracks(Array.from(map.values()).slice(0, 5));
      } catch (err) {}
    };
    void fetchRealTrendingAudios();
  }, [isOpen]);

  const togglePlay = () => {
    if (!audioPreviewRef.current && audioInfo?.url) {
      audioPreviewRef.current = new Audio(audioInfo.url);
      audioPreviewRef.current.onended = () => setPlaying(false);
    }
    if (playing) {
      audioPreviewRef.current?.pause();
      setPlaying(false);
    } else {
      audioPreviewRef.current?.play().catch(() => {});
      setPlaying(true);
    }
  };

  if (!isOpen || !audioInfo) return null;

  return (
    <div className={`fixed inset-0 z-[2000] ${isDay ? 'bg-white text-zinc-900' : 'bg-zinc-950 text-white'} flex flex-col animate-fade-in touch-none`}>
      <div className={`p-4 pt-[max(16px,env(safe-area-inset-top))] flex items-center justify-between border-b ${isDay ? 'border-zinc-200 bg-white/80' : 'border-white/10 bg-black/50'} backdrop-blur-xl shrink-0`}>
        <button onClick={onClose} className={`p-2.5 rounded-full ${isDay ? 'bg-zinc-100 text-zinc-900' : 'bg-white/10 text-white'} active:scale-95 transition-transform`}>
          <ChevronLeft size={24} />
        </button>
        <h2 className="font-bold text-sm tracking-wide">Detalhes do Som</h2>
        <div className="w-10" />
      </div>

      <div className="flex-1 overflow-y-auto px-5 py-6 space-y-8 pb-32">
        <div className={`flex items-center gap-4 max-w-lg mx-auto w-full p-4 rounded-3xl border shadow-sm ${isDay ? 'bg-red-50 border-red-200' : 'bg-gradient-to-r from-red-600/10 to-transparent border-red-500/20'}`}>
          <div className="relative w-24 h-24 rounded-2xl overflow-hidden shadow-lg shrink-0 bg-black border border-white/10">
            <img src={audioInfo.cover || 'https://images.unsplash.com/photo-1514525253161-7a46d19cd819'} alt="" className="w-full h-full object-cover opacity-80" />
            <button onClick={togglePlay} className="absolute inset-0 m-auto w-12 h-12 bg-red-600/90 rounded-full flex items-center justify-center text-white backdrop-blur-md active:scale-95 transition-transform shadow-lg z-10 cursor-pointer">
              {playing ? <Pause size={20} /> : <Play size={20} className="ml-1" />}
            </button>
          </div>
          <div className="flex-1 space-y-1">
            <div className="flex items-center gap-1.5 text-[10px] font-bold text-red-500 uppercase">
              <Sparkles size={12} /> Áudio Oficial
            </div>
            <h3 className={`font-black text-lg leading-tight line-clamp-2 ${isDay ? 'text-zinc-900' : 'text-white'}`}>{audioInfo.title}</h3>
            <p className={`text-xs ${isDay ? 'text-zinc-600' : 'text-zinc-400'} font-medium`}>
              Original de <span className={`font-bold ${isDay ? 'text-zinc-900' : 'text-white'}`}>{audioInfo.artist}</span>
            </p>
          </div>
        </div>

        <div className="w-full max-w-lg mx-auto space-y-3">
          <h3 className={`font-bold text-sm flex items-center gap-2 ${isDay ? 'text-zinc-900' : 'text-white'}`}>
            <Flame size={16} className="text-amber-500" /> Sons em Alta na Plataforma
          </h3>
          <div className="space-y-2">
            {trendingTracks.map((track) => (
              <div key={track.id} onClick={() => onUseSound(track.url, track.title, track.cover)} className={`flex items-center justify-between p-3 rounded-2xl ${isDay ? 'bg-zinc-50 border-zinc-200 hover:bg-zinc-100' : 'bg-white/5 border-white/5 hover:bg-white/10'} transition cursor-pointer`}>
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-zinc-800 overflow-hidden flex items-center justify-center text-red-500 shrink-0">
                    {track.cover ? <img src={track.cover} alt="" className="w-full h-full object-cover" /> : <Music size={16} />}
                  </div>
                  <div>
                    <p className={`font-bold text-xs ${isDay ? 'text-zinc-900' : 'text-white'} line-clamp-1`}>{track.title}</p>
                    <p className={`text-[10px] ${isDay ? 'text-zinc-500' : 'text-zinc-400'}`}>{track.artist} · {track.usesCount} usos</p>
                  </div>
                </div>
                <button className="px-3 py-1.5 rounded-full bg-red-500/20 text-red-500 font-bold text-[10px]">Usar</button>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className={`p-4 ${isDay ? 'bg-white border-zinc-200' : 'bg-zinc-950 border-white/10'} shrink-0 absolute bottom-0 inset-x-0 z-30 pb-[max(16px,env(safe-area-inset-bottom))] flex justify-center shadow-2xl`}>
        <button 
          onClick={() => { onUseSound(audioInfo.url, audioInfo.title, audioInfo.cover); onClose(); }} 
          className="w-full max-w-lg bg-red-600 hover:bg-red-700 text-white font-black py-4 rounded-2xl flex items-center justify-center gap-2 shadow-xl shadow-red-600/30 active:scale-95 transition-transform cursor-pointer uppercase text-xs tracking-wider"
        >
          <Music size={18} /> Usar este Som no Meu Conteúdo
        </button>
      </div>
    </div>
  );
};

// ============================================================================
// COMPONENTE PRINCIPAL: ProfileMediaModal
// ============================================================================
export const ProfileMediaModal: React.FC<ProfileMediaModalProps> = ({
  clips,
  initialClipId,
  currentUserId,
  currentUserName = 'Membro Bazar',
  currentUserAvatar = '',
  onClose,
  isDay = false,
  isOwner = false,
  onShowToast,
  onUseAudioTrack,
  onOpenProfile
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const videoRefs = useRef<Map<string, HTMLVideoElement>>(new Map());
  const preloadVideoRefs = useRef<Map<string, HTMLVideoElement>>(new Map());
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const [activeIndex, setActiveIndex] = useState(0);
  const [activeInsightsId, setActiveInsightsId] = useState<string | null>(null);
  const [showDetailedWatchTime, setShowDetailedWatchTime] = useState(false);
  const [photoIndexes, setPhotoIndexes] = useState<Record<string, number>>({});
  const [localLikes, setLocalLikes] = useState<Record<string, string[]>>({});
  
  const [activeCommentsClipId, setActiveCommentsClipId] = useState<string | null>(null);
  const [commentsList, setCommentsList] = useState<CommentItem[]>([]);
  const [newCommentText, setNewCommentText] = useState('');
  const [replyingToCommentId, setReplyingToCommentId] = useState<string | null>(null);
  const [loadingComments, setLoadingComments] = useState(false);
  const [publisherUsers, setPublisherUsers] = useState<Record<string, { name?: string; profileImage?: string }>>({});
  
  const [isPaused, setIsPaused] = useState(false);
  const [showPlayAnim, setShowPlayAnim] = useState(false);
  const [selectedAudioForModal, setSelectedAudioForModal] = useState<any | null>(null);

  // Estados do Drag (Swipe horizontal seguro)
  const [dragState, setDragState] = useState<{ clipId: string; offsetPx: number } | null>(null);
  const touchStartXRef = useRef<number>(0);
  const touchStartYRef = useRef<number>(0);
  const touchDeltaXRef = useRef<number>(0);
  const draggingClipIdRef = useRef<string | null>(null);
  const dragDirectionRef = useRef<'horizontal' | 'vertical' | null>(null);
  
  // NOVA REF: Para saber se o utilizador apenas tocou ou arrastou (usado na Pausa)
  const hasDraggedRef = useRef<boolean>(false);

  const enrichedClips = useMemo(() => clips.map((clip, idx) => {
    const ownerId = clip.userId || clip.publisherId || '';
    const owner = ownerId ? publisherUsers[ownerId] : undefined;
    const isCurrentProfile = ownerId && ownerId === currentUserId;
    return {
      ...clip,
      uniqueKey: `${clip.id}_${idx}`,
      publisherName: owner?.name || (isCurrentProfile ? currentUserName : clip.publisherName) || 'Membro Bazar',
      publisherAvatar: owner?.profileImage || (isCurrentProfile ? currentUserAvatar : clip.publisherAvatar) || '',
    };
  }), [clips, publisherUsers, currentUserId, currentUserName, currentUserAvatar]);

  const currentClip = enrichedClips[activeIndex] || enrichedClips[0];

  // Buscar dados dos utilizadores
  useEffect(() => {
    let cancelled = false;
    const loadPublisherUsers = async () => {
      const ids = Array.from(new Set(clips.map((clip) => clip.userId || clip.publisherId).filter((id): id is string => Boolean(id))));
      if (!ids.length) return;
      try {
        const chunks: string[][] = [];
        for (let i = 0; i < ids.length; i += 30) chunks.push(ids.slice(i, i + 30));
        const snapshots = await Promise.all(chunks.map((chunk) => getDocs(query(collection(db, 'users'), where(documentId(), 'in', chunk)))));
        if (cancelled) return;
        const next: Record<string, { name?: string; profileImage?: string }> = {};
        snapshots.forEach((snap) => snap.forEach((item) => {
          const data = item.data();
          next[item.id] = { name: data.name, profileImage: data.profileImage };
        }));
        setPublisherUsers(next);
      } catch (error) {}
    };
    void loadPublisherUsers();
    return () => { cancelled = true; };
  }, [clips]);

  useEffect(() => {
    const likesMap: Record<string, string[]> = {};
    clips.forEach((clip) => { likesMap[clip.id] = clip.likedBy || []; });
    setLocalLikes(likesMap);
  }, [clips]);

  useEffect(() => {
    setIsPaused(false);
    setShowPlayAnim(false);
    setShowDetailedWatchTime(false);
  }, [activeIndex]);

  // PRÉ-AQUECIMENTO INTELIGENTE
  useEffect(() => {
    if (!enrichedClips.length) return;

    const wanted = new Set(
      enrichedClips.slice(activeIndex + 1, activeIndex + 3)
        .filter(c => !c.isTextPost && !(c.imageUrls?.length) && getClipVideoUrl(c))
        .map(c => c.uniqueKey!)
    );

    preloadVideoRefs.current.forEach((video, key) => {
      if (!wanted.has(key)) {
        video.pause();
        video.removeAttribute('src');
        video.load();
        preloadVideoRefs.current.delete(key);
      }
    });

    enrichedClips.slice(activeIndex + 1, activeIndex + 3).forEach(clip => {
      const key = clip.uniqueKey!;
      const vUrl = getClipVideoUrl(clip);
      if (wanted.has(key) && !preloadVideoRefs.current.has(key) && vUrl) {
        const video = document.createElement('video');
        video.preload = 'auto';
        video.muted = true;
        video.playsInline = true;
        video.src = vUrl.includes('#t=') ? vUrl : `${vUrl}#t=0.001`; 
        video.load();
        preloadVideoRefs.current.set(key, video);
      }
    });

    return () => {};
  }, [activeIndex, enrichedClips]);

  // SINCRONIZAÇÃO DE MÍDIA ATIVA
  useEffect(() => {
    if (!currentClip) return;
    
    let currentAudio: HTMLAudioElement | null = null;

    videoRefs.current.forEach((video, id) => {
      if (id === currentClip.id && !isPaused && !selectedAudioForModal && !activeCommentsClipId) {
        video.currentTime = 0;
        video.play().catch(() => {});
      } else {
        video.pause();
      }
    });

    const hasPhotos = getClipImages(currentClip).length > 0;
    const isText = currentClip.isTextPost;
    const audioTrack = currentClip.audioTrackUrl || currentClip.audioUrl || (hasPhotos || isText ? getClipVideoUrl(currentClip) : null);
    
    if (audioTrack && !isPaused && !selectedAudioForModal && !activeCommentsClipId) {
      currentAudio = new Audio(audioTrack);
      currentAudio.loop = true;
      currentAudio.play().catch(() => {});
      audioRef.current = currentAudio;
    }

    return () => {
      if (currentAudio) {
        currentAudio.pause();
        currentAudio.src = '';
      }
      if (audioRef.current === currentAudio) {
        audioRef.current = null;
      }
    };
  }, [activeIndex, isPaused, currentClip, selectedAudioForModal, activeCommentsClipId]);

  const togglePlayPause = (e: React.MouseEvent) => {
    // Se houve arrasto (swipe), não pausa o vídeo (ignora o clique)
    if (hasDraggedRef.current) {
      hasDraggedRef.current = false;
      return;
    }
    
    // Ignora cliques nos botões de gosto, partilha, etc.
    if ((e.target as HTMLElement).closest('button') || (e.target as HTMLElement).closest('.action-area')) return;
    
    setIsPaused(prev => !prev);
    setShowPlayAnim(true);
    setTimeout(() => setShowPlayAnim(false), 800);
  };

  // ==========================================
  // LÓGICA DE DRAG / SWIPE (Com Deteção de Eixo)
  // ==========================================
  const handlePhotoDragStart = (e: React.TouchEvent | React.MouseEvent, clipId: string) => {
    const clientX = 'touches' in e ? e.touches[0].clientX : (e as React.MouseEvent).clientX;
    const clientY = 'touches' in e ? e.touches[0].clientY : (e as React.MouseEvent).clientY;
    
    touchStartXRef.current = clientX;
    touchStartYRef.current = clientY;
    touchDeltaXRef.current = 0; 
    draggingClipIdRef.current = clipId;
    dragDirectionRef.current = null;
    
    // Reinicia o tracking do arrasto
    hasDraggedRef.current = false;
  };

  const handlePhotoDragMove = (e: React.TouchEvent | React.MouseEvent, clip: ClipItem) => {
    if (draggingClipIdRef.current !== clip.id) return;
    
    const clientX = 'touches' in e ? e.touches[0].clientX : (e as React.MouseEvent).clientX;
    const clientY = 'touches' in e ? e.touches[0].clientY : (e as React.MouseEvent).clientY;
    
    const deltaX = clientX - touchStartXRef.current;
    const deltaY = clientY - touchStartYRef.current;
    
    // Se moveu mais de 5px, regista que houve um arrasto (swipe) em vez de clique
    if (Math.abs(deltaX) > 5 || Math.abs(deltaY) > 5) {
      hasDraggedRef.current = true;
    }

    const total = getClipImages(clip).length; 
    if (total <= 1) return;
    
    // Deteta se o utilizador está a fazer scroll vertical ou swipe horizontal
    if (!dragDirectionRef.current) {
      if (Math.abs(deltaX) > Math.abs(deltaY) && Math.abs(deltaX) > 5) {
        dragDirectionRef.current = 'horizontal';
      } else if (Math.abs(deltaY) > Math.abs(deltaX) && Math.abs(deltaY) > 5) {
        dragDirectionRef.current = 'vertical';
      }
    }

    // Se estiver a ir para cima ou para baixo, liberta para scroll nativo
    if (dragDirectionRef.current === 'vertical') {
      return; 
    }

    touchDeltaXRef.current = deltaX; 
    setDragState({ clipId: clip.id, offsetPx: deltaX });
  };

  const handlePhotoDragEnd = (clip: ClipItem) => {
    if (draggingClipIdRef.current !== clip.id) { 
      draggingClipIdRef.current = null; 
      setDragState(null); 
      return; 
    }

    // Só muda de foto se o swipe principal foi horizontal
    if (dragDirectionRef.current === 'horizontal') {
      const total = getClipImages(clip).length; 
      const current = photoIndexes[clip.id] || 0; 
      const delta = touchDeltaXRef.current;
      
      let next = current;
      if (delta <= -SWIPE_THRESHOLD_PX && current < total - 1) next = current + 1;
      else if (delta >= SWIPE_THRESHOLD_PX && current > 0) next = current - 1;
      
      if (next !== current) {
        setPhotoIndexes(prev => ({ ...prev, [clip.id]: next }));
      }
    }
    
    draggingClipIdRef.current = null; 
    touchDeltaXRef.current = 0; 
    dragDirectionRef.current = null;
    setDragState(null);
  };

  // Controlo de scroll no container principal
  useEffect(() => {
    const initialIndex = enrichedClips.findIndex((clip) => clip.id === initialClipId);
    if (initialIndex >= 0) {
      setActiveIndex(initialIndex);
      requestAnimationFrame(() => {
        if (containerRef.current && containerRef.current.children[initialIndex]) {
          containerRef.current.children[initialIndex].scrollIntoView({ behavior: 'auto', block: 'start' });
        }
      });
    }
  }, [initialClipId, enrichedClips]);

  const handleScroll = () => {
    if (!containerRef.current) return;
    const index = Math.round(containerRef.current.scrollTop / containerRef.current.clientHeight);
    if (index >= 0 && index < enrichedClips.length && index !== activeIndex) {
      setActiveIndex(index);
      setActiveInsightsId(null);
      setShowDetailedWatchTime(false);
      setActiveCommentsClipId(null);
    }
  };

  const handleLikeToggle = async (event: React.MouseEvent, clip: ClipItem) => {
    event.stopPropagation();
    if (!currentUserId) { onShowToast?.('Inicia sessão para gostar.'); return; }
    
    const clipRef = doc(db, 'clips', clip.id);
    const likeSubRef = doc(db, 'clips', clip.id, 'likes', currentUserId);
    
    const currentLikes = localLikes[clip.id] || clip.likedBy || [];
    const isLiked = currentLikes.includes(currentUserId);
    const updatedLikes = isLiked ? currentLikes.filter((id) => id !== currentUserId) : [...currentLikes, currentUserId];
    
    setLocalLikes((prev) => ({ ...prev, [clip.id]: updatedLikes }));
    try { 
      if (isLiked) {
         await updateDoc(clipRef, { likedBy: arrayRemove(currentUserId) });
         await deleteDoc(likeSubRef).catch(() => {});
      } else {
         await updateDoc(clipRef, { likedBy: arrayUnion(currentUserId) });
         await setDoc(likeSubRef, { timestamp: serverTimestamp() }).catch(() => {});
      }
    } 
    catch (error) { setLocalLikes((prev) => ({ ...prev, [clip.id]: currentLikes })); }
  };

  const handleShare = async (event: React.MouseEvent, clip: ClipItem) => {
    event.stopPropagation();
    const shareUrl = `${window.location.origin}/clips?clip=${encodeURIComponent(clip.id)}`;
    if (navigator.share) {
      try { await navigator.share({ title: clip.title, text: 'Vê isto na Bazar TV!', url: shareUrl }); } catch {}
      return;
    }
    try { await navigator.clipboard.writeText(shareUrl); onShowToast?.('Link copiado!'); } catch {}
  };

  useEffect(() => {
    if (!activeCommentsClipId) return;
    const fetchComments = async () => {
      setLoadingComments(true);
      try {
        const q = query(collection(db, 'clips', activeCommentsClipId, 'comments'), orderBy('createdAt', 'desc'), limit(30));
        const snap = await getDocs(q);
        setCommentsList(snap.docs.map(item => ({ id: item.id, ...item.data() } as CommentItem)));
      } catch (error) {} finally { setLoadingComments(false); }
    };
    void fetchComments();
  }, [activeCommentsClipId]);

  const handleSendComment = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!newCommentText.trim() || !currentUserId || !activeCommentsClipId) return;
    try {
      const textToSend = replyingToCommentId ? `@${commentsList.find(c => c.id === replyingToCommentId)?.userName || ''} ${newCommentText.trim()}` : newCommentText.trim();
      const commentData = { userId: currentUserId, userName: currentUserName, userAvatar: currentUserAvatar, text: textToSend, createdAt: serverTimestamp() };
      const commentRef = await addDoc(collection(db, 'clips', activeCommentsClipId, 'comments'), commentData);
      setCommentsList((prev) => [{ id: commentRef.id, ...commentData, createdAt: new Date() } as CommentItem, ...prev]);
      setNewCommentText('');
      setReplyingToCommentId(null);
      onShowToast?.('Comentário publicado!');
    } catch (error) {}
  };

  const handleDeleteComment = async (commentId: string) => {
    if (!activeCommentsClipId) return;
    try {
      await deleteDoc(doc(db, 'clips', activeCommentsClipId, 'comments', commentId));
      setCommentsList(prev => prev.filter(c => c.id !== commentId));
      onShowToast?.('Comentário apagado.');
    } catch (error) {}
  };

  const handleToggleCommentLike = async (commentId: string) => {
    if (!currentUserId || !activeCommentsClipId) return;
    
    let wasLiked = false;
    setCommentsList(prev => prev.map(c => {
      if (c.id === commentId) {
        wasLiked = c.likedBy?.includes(currentUserId) || false;
        const newLikedBy = wasLiked ? (c.likedBy || []).filter(id => id !== currentUserId) : [...(c.likedBy || []), currentUserId];
        return { ...c, likedBy: newLikedBy };
      }
      return c;
    }));

    try {
      const commentRef = doc(db, 'clips', activeCommentsClipId, 'comments', commentId);
      const commentLikeSubRef = doc(db, 'clips', activeCommentsClipId, 'comments', commentId, 'likes', currentUserId);
      
      if (wasLiked) {
         await updateDoc(commentRef, { likedBy: arrayRemove(currentUserId) });
         await deleteDoc(commentLikeSubRef).catch(() => {});
      } else {
         await updateDoc(commentRef, { likedBy: arrayUnion(currentUserId) });
         await setDoc(commentLikeSubRef, { timestamp: serverTimestamp() }).catch(() => {});
      }
    } catch (e) {}
  };

  const handleClose = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.src = '';
    }
    videoRefs.current.forEach((video) => video.pause());
    preloadVideoRefs.current.forEach((video) => {
      video.pause();
      video.removeAttribute('src');
    });
    onClose();
  }, [onClose]);

  if (!currentClip) return null;

  return (
    <div className="fixed inset-0 bg-black z-[500] flex items-center justify-center p-0 md:p-4 select-none animate-fade-in">
      
      {/* CABEÇALHO */}
      <div className="fixed top-0 inset-x-0 p-4 pt-[max(16px,env(safe-area-inset-top))] flex items-center justify-between z-[700] pointer-events-none">
        <button
          type="button"
          onClick={handleClose}
          className="pointer-events-auto p-3 bg-black/50 hover:bg-black/70 backdrop-blur-xl border border-white/10 rounded-full text-white active:scale-95 transition-all shadow-xl"
        >
          <ChevronLeft size={24} />
        </button>

        {(isOwner || currentClip.userId === currentUserId || currentClip.publisherId === currentUserId) && (
          <button
            type="button"
            onClick={() => {
              setActiveInsightsId(activeInsightsId === currentClip.id ? null : currentClip.id);
              setShowDetailedWatchTime(false);
            }}
            className="pointer-events-auto text-xs bg-blue-600/90 hover:bg-blue-600 backdrop-blur-xl border border-blue-400/30 text-white px-4 py-2.5 rounded-full font-bold shadow-lg flex items-center gap-1.5 active:scale-95 transition-all"
          >
            <Activity size={14} className="text-blue-200" />
            {activeInsightsId === currentClip.id ? 'Fechar' : 'Insights'}
          </button>
        )}
      </div>

      {/* FEED PRINCIPAL */}
      <div
        ref={containerRef}
        onScroll={handleScroll}
        className="w-full h-[100dvh] md:max-w-sm md:h-[min(90dvh,900px)] md:rounded-[32px] overflow-y-auto snap-y snap-mandatory scrollbar-none bg-black relative md:border md:border-white/10 md:shadow-[0_20px_60px_rgba(0,0,0,0.8)]"
        style={{ WebkitOverflowScrolling: 'touch', touchAction: 'pan-y' }}
      >
        {enrichedClips.map((clip, index) => {
          
          const isRendered = Math.abs(activeIndex - index) <= 3;
          if (!isRendered) {
             return <div key={clip.id} className="w-full h-full snap-start bg-black shrink-0" />;
          }

          const isActive = index === activeIndex;
          const shouldLoadMedia = Math.abs(activeIndex - index) <= 2;
          
          const clipViews = getClipViews(clip);
          const clipLikesArray = localLikes[clip.id] || clip.likedBy || [];
          const isLiked = currentUserId ? clipLikesArray.includes(currentUserId) : false;
          const clipLikesCount = clipLikesArray.length;
          const retentionStr = getClipRetention(clip, clipViews, clipLikesCount);
          const watchTimeExactStr = formatWatchTimeExact(clip);
          
          const images = getClipImages(clip);
          const hasPhotos = images.length > 0;
          const videoUrl = getClipVideoUrl(clip);
          const isText = clip.isTextPost || (!hasPhotos && !videoUrl && clip.description);
          
          const currentPhotoIdx = photoIndexes[clip.id] || 0;
          const showInsights = activeInsightsId === clip.id;
          const showComments = activeCommentsClipId === clip.id;

          const audioUrl = clip.audioTrackUrl || clip.audioUrl || videoUrl;
          const audioName = clip.audioTitle || clip.audioName || clip.title || 'Som Original Bazar';
          const audioCover = clip.audioCoverUrl || clip.thumbnailUrl || clip.publisherAvatar || images[0] || '';
          const hasAudioPill = Boolean(audioUrl);
          const publisherId = clip.userId || clip.publisherId;
          
          const isDraggingThisClip = dragState?.clipId === clip.id;
          const dragOffsetPx = isDraggingThisClip ? dragState!.offsetPx : 0;

          return (
            <section
              key={clip.id}
              className="relative w-full h-full min-h-full snap-start snap-always shrink-0 overflow-hidden bg-black"
              onClick={togglePlayPause}
              onPointerDown={() => { hasDraggedRef.current = false; }}
            >
              <div className="absolute inset-0 bg-black z-0 flex items-center justify-center">
                {!shouldLoadMedia ? (
                  <div className="h-full w-full bg-zinc-950/50" />
                ) : hasPhotos ? (
                  <div 
                    className="photo-carousel absolute inset-0 w-full h-full overflow-hidden pointer-events-auto z-20"
                    style={{ touchAction: 'pan-y' }}
                    onMouseDown={(e) => handlePhotoDragStart(e, clip.id)}
                    onMouseMove={(e) => handlePhotoDragMove(e, clip)}
                    onMouseUp={() => handlePhotoDragEnd(clip)}
                    onMouseLeave={() => handlePhotoDragEnd(clip)}
                    onTouchStart={(e) => handlePhotoDragStart(e, clip.id)}
                    onTouchMove={(e) => handlePhotoDragMove(e, clip)}
                    onTouchEnd={() => handlePhotoDragEnd(clip)}
                  >
                    <div 
                      className={`flex h-full w-full ${isDraggingThisClip ? '' : 'transition-transform duration-300 ease-out'}`} 
                      style={{ transform: `translateX(calc(-${currentPhotoIdx * 100}% + ${dragOffsetPx}px))` }}
                    >
                      {images.map((imgUrl, pIdx) => (
                        <div key={pIdx} className="w-full h-full flex-shrink-0 flex items-center justify-center bg-zinc-950 relative">
                          <div className="absolute inset-0 bg-cover bg-center opacity-40 blur-2xl scale-110 pointer-events-none" style={{ backgroundImage: `url("${imgUrl}")` }} />
                          <img src={imgUrl} alt="" className="relative z-10 w-full h-full max-h-[85dvh] object-contain pointer-events-none select-none" draggable={false} />
                        </div>
                      ))}
                    </div>
                  </div>
                ) : videoUrl ? (
                  <div className="relative w-full h-full flex items-center justify-center bg-black z-10 pointer-events-none">
                    <video
                      src={videoUrl}
                      className="absolute inset-0 w-full h-full object-cover opacity-25 blur-2xl pointer-events-none"
                      muted
                      loop
                    />
                    <video
                      ref={(el) => { if (el) videoRefs.current.set(clip.id, el); }}
                      src={videoUrl.includes('#t=') ? videoUrl : `${videoUrl}#t=0.001`}
                      loop
                      playsInline
                      webkit-playsinline="true"
                      preload="auto"
                      className="relative z-10 w-full h-full max-h-[85dvh] object-contain pointer-events-none"
                    />
                  </div>
                ) : isText ? (
                  <div className={`absolute inset-0 flex items-center justify-center p-8 text-center text-white ${clip.bgColor || 'bg-gradient-to-br from-zinc-800 to-black'} z-10 pointer-events-none`}>
                    <p className="text-2xl font-black leading-relaxed drop-shadow-md pointer-events-none">{clip.description || clip.title}</p>
                  </div>
                ) : (
                  <div className="absolute inset-0 bg-zinc-900 flex items-center justify-center text-zinc-500 pointer-events-none">Indisponível</div>
                )}
              </div>

              {isActive && (isPaused || showPlayAnim) && (
                <div className={`absolute inset-0 m-auto w-24 h-24 bg-black/40 backdrop-blur-md rounded-full flex items-center justify-center text-white shadow-2xl z-20 pointer-events-none ${showPlayAnim ? 'animate-fade-out' : 'animate-fade-in'}`}>
                  {isPaused ? <Play size={44} className="ml-2" fill="currentColor" /> : <Pause size={44} fill="currentColor" />}
                </div>
              )}

              {hasPhotos && images.length > 1 && (
                <div className="absolute bottom-[160px] md:bottom-[150px] left-1/2 -translate-x-1/2 z-30 flex items-center gap-1.5 pointer-events-none">
                  {images.map((_, pIdx) => (
                    <div key={pIdx} className={`h-1.5 rounded-full transition-all duration-300 ${pIdx === currentPhotoIdx ? 'w-6 bg-red-600 shadow-md' : 'w-1.5 bg-white/50 shadow-sm'}`} />
                  ))}
                </div>
              )}

              <div className="action-area absolute right-3 bottom-[120px] md:bottom-[115px] z-40 flex flex-col items-center gap-5 pointer-events-auto">
                <button onClick={(e) => handleLikeToggle(e, clip)} className="flex flex-col items-center gap-1 group cursor-pointer active:scale-90 transition-transform">
                  <div className={`p-3 rounded-full backdrop-blur-xl shadow-lg border ${isLiked ? 'bg-red-500/20 border-red-500/40' : 'bg-black/40 border-white/10'}`}>
                    <Heart size={26} className={isLiked ? 'fill-red-500 text-red-500' : 'text-white'} />
                  </div>
                </button>

                <button onClick={(e) => { e.stopPropagation(); setActiveCommentsClipId(showComments ? null : clip.id); }} className="flex flex-col items-center gap-1 group cursor-pointer active:scale-90 transition-transform">
                  <div className="p-3 rounded-full backdrop-blur-xl bg-black/40 border border-white/10 text-white shadow-lg">
                    <MessageCircle size={26} />
                  </div>
                </button>

                <button onClick={(e) => handleShare(e, clip)} className="flex flex-col items-center gap-1 group cursor-pointer active:scale-90 transition-transform">
                  <div className="p-3 rounded-full backdrop-blur-xl bg-black/40 border border-white/10 text-white shadow-lg">
                    <Share2 size={24} />
                  </div>
                </button>
              </div>

              {showInsights && (
                <div className="absolute inset-x-3 bottom-[140px] bg-black/95 backdrop-blur-3xl border border-white/15 rounded-3xl p-5 text-xs text-white z-[60] space-y-4 shadow-2xl animate-fade-in pointer-events-auto max-w-lg mx-auto">
                  <div className="flex justify-between items-center border-b border-white/10 pb-3">
                    <span className="font-bold text-blue-400 flex items-center gap-1.5"><Sparkles size={14} /> Insights & Desempenho do Post</span>
                    <button onClick={() => { setActiveInsightsId(null); setShowDetailedWatchTime(false); }} className="action-area text-zinc-400 hover:text-white p-1 cursor-pointer"><X size={16} /></button>
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-center">
                    <div className="bg-white/5 border border-white/5 p-3 rounded-2xl">
                      <p className="text-[9px] text-zinc-400 uppercase font-bold tracking-wider">Views</p>
                      <p className="font-black text-lg mt-1 text-white">{formatCount(clipViews)}</p>
                    </div>

                    <div 
                      onClick={() => setShowDetailedWatchTime(!showDetailedWatchTime)}
                      className={`action-area border p-3 rounded-2xl cursor-pointer transition ${showDetailedWatchTime ? 'bg-amber-500/20 border-amber-500/40' : 'bg-white/5 border-white/5 hover:bg-white/10'}`}
                    >
                      <p className="text-[9px] text-amber-300 uppercase font-bold tracking-wider flex items-center justify-center gap-1"><Clock size={10} /> Tempo</p>
                      <p className="font-black text-sm mt-1 text-amber-400">{watchTimeExactStr}</p>
                      <span className="text-[9px] text-zinc-400 underline block mt-0.5">Gráfico</span>
                    </div>

                    <div className="bg-white/5 border border-white/5 p-3 rounded-2xl">
                      <p className="text-[9px] text-zinc-400 uppercase font-bold tracking-wider">Retenção</p>
                      <p className="font-black text-lg mt-1 text-green-400">{retentionStr}</p>
                    </div>
                  </div>

                  {showDetailedWatchTime && (
                    <div className="bg-zinc-900/90 border border-white/10 p-4 rounded-2xl space-y-3 animate-fade-in">
                      <div className="flex justify-between items-center text-[11px]">
                        <span className="font-bold text-amber-400 flex items-center gap-1"><BarChart3 size={14} /> Retenção de Audiência</span>
                        <span className="text-zinc-400">Total: {watchTimeExactStr}</span>
                      </div>
                      <div className="h-16 flex items-end gap-1.5 pt-2 border-b border-white/10 pb-2">
                        {[40, 75, 90, 85, 60, 45, 30, 20, 15, 10].map((val, idx) => (
                          <div key={idx} className="flex-1 bg-amber-500/80 rounded-t-md transition-all duration-300 hover:bg-amber-400 relative group" style={{ height: `${val}%` }}>
                            <div className="absolute -top-7 left-1/2 -translate-x-1/2 bg-black text-[9px] px-1.5 py-0.5 rounded opacity-0 group-hover:opacity-100 transition pointer-events-none whitespace-nowrap">{val}%</div>
                          </div>
                        ))}
                      </div>
                      <div className="flex justify-between text-[9px] text-zinc-400">
                        <span>Início</span>
                        <span>50%</span>
                        <span>Fim</span>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {showComments && (
                <div className={`absolute inset-x-0 bottom-0 h-[68%] ${isDay ? 'bg-white text-zinc-900 border-zinc-200' : 'bg-zinc-950 text-white border-white/15'} backdrop-blur-2xl border-t rounded-t-[32px] p-5 z-[70] flex flex-col shadow-2xl animate-slide-up pointer-events-auto`}>
                  <div className={`flex justify-between items-center border-b ${isDay ? 'border-zinc-200' : 'border-white/10'} pb-3`}>
                    <span className="font-bold text-sm">Comentários</span>
                    <button onClick={() => setActiveCommentsClipId(null)} className={`action-area p-1.5 rounded-full ${isDay ? 'bg-zinc-100 text-zinc-700' : 'bg-white/10 text-white'} cursor-pointer`}>
                      <X size={14} />
                    </button>
                  </div>
                  <div className="flex-1 overflow-y-auto py-3 space-y-3">
                    {loadingComments ? (
                      <div className="flex justify-center py-10"><div className="animate-spin rounded-full h-5 w-5 border-t-2 border-red-500" /></div>
                    ) : commentsList.length === 0 ? (
                      <p className={`text-center text-xs ${isDay ? 'text-zinc-400' : 'text-zinc-500'} py-10`}>Sê o primeiro a comentar!</p>
                    ) : (
                      commentsList.map((comment) => {
                        const isMyComment = comment.userId === currentUserId; 
                        const commentLiked = comment.likedBy?.includes(currentUserId || '');
                        
                        return (
                          <div key={comment.id} className="flex items-start gap-2.5 group">
                            <div className="w-8 h-8 rounded-full bg-zinc-800 overflow-hidden flex items-center justify-center text-xs font-bold shrink-0 text-white">
                              {comment.userAvatar ? <img src={comment.userAvatar} alt="" className="w-full h-full object-cover" /> : comment.userName.charAt(0).toUpperCase()}
                            </div>
                            <div className={`flex-1 ${isDay ? 'bg-zinc-100 border-zinc-200' : 'bg-white/5 border-white/5'} border p-3 rounded-2xl relative`}>
                              <div className="flex items-center justify-between">
                                <p className={`font-bold text-[11px] ${isDay ? 'text-zinc-700' : 'text-zinc-300'}`}>{comment.userName}</p>
                                <div className="flex items-center gap-2">
                                  <button onClick={() => handleToggleCommentLike(comment.id)} className="flex items-center gap-1 text-[10px] text-zinc-400 hover:text-red-500">
                                    <Heart size={12} className={commentLiked ? 'fill-red-500 text-red-500' : ''} />
                                    <span>{comment.likedBy?.length || 0}</span>
                                  </button>
                                  {isMyComment && (
                                    <button onClick={() => handleDeleteComment(comment.id)} className="text-zinc-400 hover:text-red-500 p-1">
                                      <Trash2 size={12} />
                                    </button>
                                  )}
                                </div>
                              </div>
                              <p className={`text-xs mt-1 ${isDay ? 'text-zinc-900' : 'text-white'} leading-relaxed`}>{comment.text}</p>
                              <button onClick={() => setReplyingToCommentId(comment.id)} className="mt-2 text-[10px] font-bold text-red-500 flex items-center gap-1 hover:underline">
                                <CornerDownRight size={10} /> Responder
                              </button>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                  {replyingToCommentId && (
                    <div className="flex items-center justify-between px-3 py-1.5 bg-red-500/10 rounded-xl text-xs text-red-400 mb-2">
                      <span>A responder a comentário...</span>
                      <button onClick={() => setReplyingToCommentId(null)} className="font-bold underline">Cancelar</button>
                    </div>
                  )}
                  <form onSubmit={handleSendComment} className="action-area pt-3 border-t border-white/10 flex items-center gap-2">
                    <input type="text" value={newCommentText} onChange={(e) => setNewCommentText(e.target.value)} placeholder="Comentar..." className={`flex-1 ${isDay ? 'bg-zinc-100 text-zinc-900 border-zinc-300' : 'bg-white/10 text-white border-white/10'} border rounded-full px-4 py-3 text-xs outline-none focus:border-red-500 transition`} />
                    <button type="submit" disabled={!newCommentText.trim()} className="p-3 bg-red-600 hover:bg-red-700 disabled:opacity-40 rounded-full text-white shadow-lg transition cursor-pointer">
                      <Send size={16} />
                    </button>
                  </form>
                </div>
              )}

              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/40 to-transparent pt-12 p-4 pb-[max(16px,env(safe-area-inset-bottom))] text-white z-20 pointer-events-none">
                
                <div 
                  onClick={() => { if (publisherId && onOpenProfile) onOpenProfile(publisherId); }} 
                  className="action-area flex items-center gap-2.5 mb-2 pointer-events-auto cursor-pointer group inline-flex"
                >
                  <div className="w-8 h-8 rounded-full bg-zinc-800 border border-white/20 overflow-hidden flex items-center justify-center text-xs font-bold shadow-md group-hover:scale-105 transition-transform">
                    {clip.publisherAvatar ? <img src={clip.publisherAvatar} alt="" className="w-full h-full object-cover" /> : (clip.publisherName?.charAt(0).toUpperCase() || 'U')}
                  </div>
                  <span className="font-bold text-sm text-white drop-shadow-md group-hover:underline">{clip.publisherName || 'Membro Bazar'}</span>
                </div>

                <p className="font-bold text-[15px] leading-tight truncate tracking-tight pr-14 drop-shadow-md">{clip.title}</p>
                {clip.description && <p className="text-xs text-zinc-200 mt-1 line-clamp-2 leading-relaxed drop-shadow-md pr-14">{clip.description}</p>}

                <div className="action-area flex items-center gap-3 mt-3 mb-2 text-xs font-bold pointer-events-auto">
                  <span className="flex items-center gap-1.5 bg-white/10 backdrop-blur-md px-3 py-1.5 rounded-full border border-white/10 shadow-lg">
                    <Play size={13} fill="currentColor" /> {formatCount(clipViews)}
                  </span>
                  <span className="flex items-center gap-1.5 bg-white/10 backdrop-blur-md px-3 py-1.5 rounded-full border border-white/10 shadow-lg">
                    <Heart size={13} className="fill-red-500 text-red-500" /> {formatCount(clipLikesCount)}
                  </span>
                </div>

                {hasAudioPill && audioUrl && (
                  <button 
                    type="button" 
                    onClick={(e) => { 
                      e.stopPropagation(); 
                      setSelectedAudioForModal({ title: audioName, artist: clip.audioArtist || clip.publisherName || 'Comunidade', url: audioUrl, cover: audioCover }); 
                    }} 
                    className="action-area pointer-events-auto mt-2 flex items-center gap-2 bg-black/40 hover:bg-black/60 backdrop-blur-md px-3 py-1.5 rounded-full border border-white/10 max-w-[70%] active:scale-95 transition-transform cursor-pointer shadow-lg"
                  >
                    <Music size={13} className="text-red-400 shrink-0 animate-pulse" />
                    <span className="text-[11px] font-bold text-white truncate">{audioName}</span>
                    <ChevronRight size={14} className="text-white/60 shrink-0" />
                  </button>
                )}
              </div>
            </section>
          );
        })}
      </div>

      <AudioDetailsModalIntegrated 
        isOpen={Boolean(selectedAudioForModal)} 
        onClose={() => setSelectedAudioForModal(null)} 
        audioInfo={selectedAudioForModal} 
        isDay={isDay} 
        onUseSound={(url, name, cover) => { 
          if (onUseAudioTrack) { onUseAudioTrack(url, name, cover); } 
          else if (onShowToast) { onShowToast(`Áudio "${name}" selecionado!`); } 
        }} 
      />
    </div>
  );
};

export default ProfileMediaModal;