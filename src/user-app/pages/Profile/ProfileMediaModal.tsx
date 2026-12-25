// ============================================================================
// ProfileMediaModal.tsx — Bazar Social Pro (Full-Screen 100dvh + Zero-Buffer)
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
  Bookmark,
  Volume2,
  VolumeX,
  Eye,
} from 'lucide-react';
import {
  arrayRemove,
  arrayUnion,
  collection,
  addDoc,
  deleteDoc,
  doc,
  documentId,
  getDoc,
  getDocs,
  increment,
  limit,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  where,
  setDoc,
} from 'firebase/firestore';
import { db } from '../../../shared/services/firebase';
import { useModalBackHandler } from '../../../shared/hook/useModalBackHandler';
import { triggerSocialNotification } from '../../../shared/services/NotificationService';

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
  coverUrl?: string;
  userId?: string;
  publisherId?: string;
  publisherName?: string;
  publisherAvatar?: string;
  viewsCount?: number;
  likesCount?: number;
  commentsCount?: number;
  savesCount?: number;
  completionsCount?: number;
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
// HELPERS (100% Dados Reais)
// ============================================================================
const formatCount = (num: unknown): string => {
  const safeNum = Number(num) || 0;
  if (safeNum >= 1_000_000) return `${(safeNum / 1_000_000).toFixed(1).replace('.0', '')}M`;
  if (safeNum >= 1_000) return `${(safeNum / 1_000).toFixed(1).replace('.0', '')}K`;
  return String(safeNum);
};

const formatWatchTimeReal = (clip: ClipItem): string => {
  const totalSec = Math.max(
    0,
    Math.round(Number(clip.watchTimeSeconds || clip.totalWatchTime || clip.watchTime || 0))
  );
  if (totalSec === 0) return '0s';
  if (totalSec < 60) return `${totalSec}s`;
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  if (mins >= 60) {
    const hours = Math.floor(mins / 60);
    const remMins = mins % 60;
    return remMins > 0 ? `${hours}h ${remMins}m` : `${hours}h`;
  }
  return secs > 0 ? `${mins}m ${secs}s` : `${mins}min`;
};

const getClipViews = (clip: ClipItem): number => {
  const identifiedViews = (clip.viewedBy?.length || 0) + (clip.guestViewedBy?.length || 0);
  return Math.max(identifiedViews, Number(clip.viewsCount) || 0);
};

const getUniqueViews = (clip: ClipItem): number => {
  const identified = (clip.viewedBy?.length || 0) + (clip.guestViewedBy?.length || 0);
  return identified > 0 ? identified : Number(clip.viewsCount) || 0;
};

const getClipRetentionReal = (clip: ClipItem, views: number): string => {
  if (typeof clip.retentionRate === 'number' && clip.retentionRate > 0) {
    return `${Math.min(100, Math.round(clip.retentionRate))}%`;
  }
  if (views <= 0) return '0%';
  const completions = Number(clip.completionsCount) || 0;
  if (completions > 0) {
    return `${Math.min(100, Math.round((completions / views) * 100))}%`;
  }
  const watchSec = Number(clip.watchTimeSeconds || clip.totalWatchTime || clip.watchTime || 0);
  const duration = Number(clip.duration) || 0;
  if (watchSec > 0 && duration > 0) {
    const rate = (watchSec / (views * duration)) * 100;
    return `${Math.min(100, Math.max(0, Math.round(rate)))}%`;
  }
  return '—';
};

const getClipImages = (clip: ClipItem): string[] => {
  return (clip.imageUrls || []).filter((url) => typeof url === 'string' && url.trim());
};

const getClipVideoUrl = (clip: ClipItem): string | null => {
  const value = clip.videoUrl || clip.mediaUrl || clip.video || '';
  return value.trim() || null;
};

// ============================================================================
// SUBMODAL: AudioDetailsModal Integrado (100% real, sem Math.random nem Unsplash)
// ============================================================================
const AudioDetailsModalIntegrated: React.FC<{
  isOpen: boolean;
  onClose: () => void;
  audioInfo?: { title: string; url: string; artist: string; cover: string };
  onUseSound: (audioUrl: string, audioTitle: string, coverUrl: string) => void;
  isDay?: boolean;
}> = ({ isOpen, onClose, audioInfo, onUseSound, isDay = false }) => {
  const [playing, setPlaying] = useState(false);
  const [trendingTracks, setTrendingTracks] = useState<
    Array<{ id: string; title: string; url: string; artist: string; cover: string; usesCount: number }>
  >([]);
  const audioPreviewRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    if (!isOpen) {
      if (audioPreviewRef.current) {
        audioPreviewRef.current.pause();
        audioPreviewRef.current.src = '';
        audioPreviewRef.current = null;
        setPlaying(false);
      }
      return;
    }

    const fetchRealTrendingAudios = async () => {
      try {
        const q = query(collection(db, 'clips'), orderBy('viewsCount', 'desc'), limit(25));
        const snap = await getDocs(q);
        const map = new Map<
          string,
          { id: string; title: string; url: string; artist: string; cover: string; usesCount: number }
        >();
        snap.docs.forEach((docSnap) => {
          const data = docSnap.data();
          const trackUrl = data.audioTrackUrl || data.audioUrl;
          const trackTitle = data.audioTitle || data.audioName || data.title;
          if (!trackUrl || !trackTitle) return;
          const existing = map.get(trackUrl);
          if (existing) {
            existing.usesCount += 1;
          } else {
            map.set(trackUrl, {
              id: docSnap.id,
              title: trackTitle,
              url: trackUrl,
              artist: data.audioArtist || data.publisherName || 'Membro Bazar',
              cover: data.audioCoverUrl || data.coverUrl || data.thumbnailUrl || data.publisherAvatar || '',
              usesCount: 1,
            });
          }
        });
        setTrendingTracks(
          Array.from(map.values())
            .sort((a, b) => b.usesCount - a.usesCount)
            .slice(0, 6)
        );
      } catch {
        setTrendingTracks([]);
      }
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
    <div
      className={`fixed inset-0 z-[2000] h-[100dvh] ${isDay ? 'bg-white text-zinc-900' : 'bg-zinc-950 text-white'} flex flex-col animate-fade-in`}
    >
      <div
        className={`p-4 flex items-center justify-between border-b ${isDay ? 'border-zinc-200 bg-white/90' : 'border-white/10 bg-black/60'} backdrop-blur-xl shrink-0`}
        style={{ paddingTop: 'max(16px, env(safe-area-inset-top))' }}
      >
        <button
          type="button"
          onClick={onClose}
          className={`min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center ${isDay ? 'bg-zinc-100 text-zinc-900' : 'bg-white/10 text-white'} active:scale-95 transition-transform`}
          aria-label="Voltar"
        >
          <ChevronLeft size={24} />
        </button>
        <h2 className="font-bold text-sm tracking-wide">Detalhes do Som</h2>
        <div className="w-11" />
      </div>

      <div className="flex-1 overflow-y-auto px-5 py-6 space-y-8 pb-32">
        <div
          className={`flex items-center gap-4 max-w-lg mx-auto w-full p-4 rounded-3xl border shadow-sm ${isDay ? 'bg-red-50 border-red-200' : 'bg-gradient-to-r from-red-600/15 to-transparent border-red-500/20'}`}
        >
          <div className="relative w-24 h-24 rounded-2xl overflow-hidden shadow-lg shrink-0 bg-gradient-to-br from-red-600 via-zinc-900 to-black border border-white/10 flex items-center justify-center">
            {audioInfo.cover ? (
              <img
                src={audioInfo.cover}
                alt=""
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover opacity-80"
              />
            ) : (
              <Music size={34} className="text-red-400/80" />
            )}
            <button
              type="button"
              onClick={togglePlay}
              className="absolute inset-0 m-auto w-12 h-12 bg-red-600/90 rounded-full flex items-center justify-center text-white backdrop-blur-md active:scale-95 transition-transform shadow-lg z-10 cursor-pointer"
              aria-label={playing ? 'Pausar áudio' : 'Ouvir áudio'}
            >
              {playing ? <Pause size={20} /> : <Play size={20} className="ml-0.5" />}
            </button>
          </div>
          <div className="flex-1 min-w-0 space-y-1">
            <div className="flex items-center gap-1.5 text-[10px] font-bold text-red-500 uppercase">
              <Sparkles size={12} /> Som Bazar Social
            </div>
            <h3 className={`font-black text-lg leading-tight line-clamp-2 ${isDay ? 'text-zinc-900' : 'text-white'}`}>
              {audioInfo.title}
            </h3>
            <p className={`text-xs ${isDay ? 'text-zinc-600' : 'text-zinc-400'} font-medium truncate`}>
              Original de{' '}
              <span className={`font-bold ${isDay ? 'text-zinc-900' : 'text-white'}`}>{audioInfo.artist}</span>
            </p>
          </div>
        </div>

        <div className="w-full max-w-lg mx-auto space-y-3">
          <h3 className={`font-bold text-sm flex items-center gap-2 ${isDay ? 'text-zinc-900' : 'text-white'}`}>
            <Flame size={16} className="text-amber-500" /> Sons Reais da Comunidade
          </h3>
          {trendingTracks.length === 0 ? (
            <p className="text-xs text-zinc-500 py-6 text-center">
              Ainda não há outros sons comunitários registados.
            </p>
          ) : (
            <div className="space-y-2">
              {trendingTracks.map((track) => (
                <div
                  key={track.id}
                  onClick={() => onUseSound(track.url, track.title, track.cover)}
                  className={`flex items-center justify-between p-3 rounded-2xl border ${isDay ? 'bg-zinc-50 border-zinc-200 hover:bg-zinc-100' : 'bg-white/5 border-white/5 hover:bg-white/10'} transition cursor-pointer`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-zinc-800 overflow-hidden flex items-center justify-center text-red-500 shrink-0">
                      {track.cover ? (
                        <img
                          src={track.cover}
                          alt=""
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <Music size={16} />
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className={`font-bold text-xs ${isDay ? 'text-zinc-900' : 'text-white'} line-clamp-1`}>
                        {track.title}
                      </p>
                      <p className={`text-[10px] ${isDay ? 'text-zinc-500' : 'text-zinc-400'} tabular-nums`}>
                        {track.artist} · {track.usesCount} {track.usesCount === 1 ? 'vídeo' : 'vídeos'}
                      </p>
                    </div>
                  </div>
                  <span className="px-3 py-1.5 rounded-full bg-red-500/20 text-red-500 font-bold text-[10px] shrink-0">
                    Usar
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div
        className={`p-4 border-t ${isDay ? 'bg-white border-zinc-200' : 'bg-zinc-950 border-white/10'} shrink-0 absolute bottom-0 inset-x-0 z-30 flex justify-center shadow-2xl`}
        style={{ paddingBottom: 'max(16px, env(safe-area-inset-bottom))' }}
      >
        <button
          type="button"
          onClick={() => {
            onUseSound(audioInfo.url, audioInfo.title, audioInfo.cover);
            onClose();
          }}
          className="w-full max-w-lg bg-red-600 hover:bg-red-700 text-white font-black py-4 rounded-2xl flex items-center justify-center gap-2 shadow-xl shadow-red-600/30 active:scale-95 transition-transform cursor-pointer uppercase text-xs tracking-wider"
        >
          <Music size={18} /> Usar este Som no Meu Conteúdo
        </button>
      </div>
    </div>
  );
};

// ============================================================================
// COMPONENTE PRINCIPAL: ProfileMediaModal (Imersivo Full-Screen 100dvh)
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
  onOpenProfile,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const videoRefs = useRef<Map<string, HTMLVideoElement>>(new Map());
  const preloadVideoRefs = useRef<Map<string, HTMLVideoElement>>(new Map());
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const [activeIndex, setActiveIndex] = useState(0);
  const [activeInsightsId, setActiveInsightsId] = useState<string | null>(null);
  const [photoIndexes, setPhotoIndexes] = useState<Record<string, number>>({});
  const [localLikes, setLocalLikes] = useState<Record<string, string[]>>({});
  const [savedClipIds, setSavedClipIds] = useState<Set<string>>(new Set());
  const [localSavesDelta, setLocalSavesDelta] = useState<Record<string, number>>({});
  const [localCommentsCount, setLocalCommentsCount] = useState<Record<string, number>>({});

  const [activeCommentsClipId, setActiveCommentsClipId] = useState<string | null>(null);
  const [commentsList, setCommentsList] = useState<CommentItem[]>([]);
  const [newCommentText, setNewCommentText] = useState('');
  const [replyingToCommentId, setReplyingToCommentId] = useState<string | null>(null);
  const [loadingComments, setLoadingComments] = useState(false);
  const [publisherUsers, setPublisherUsers] = useState<Record<string, { name?: string; profileImage?: string }>>({});

  const [isPaused, setIsPaused] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [showPlayAnim, setShowPlayAnim] = useState(false);
  const [showDoubleTapHeart, setShowDoubleTapHeart] = useState(false);
  const [selectedAudioForModal, setSelectedAudioForModal] = useState<{
    title: string;
    artist: string;
    url: string;
    cover: string;
  } | null>(null);

  // Drag / Swipe state
  const [dragState, setDragState] = useState<{ clipId: string; offsetPx: number } | null>(null);
  const touchStartXRef = useRef<number>(0);
  const touchStartYRef = useRef<number>(0);
  const touchDeltaXRef = useRef<number>(0);
  const draggingClipIdRef = useRef<string | null>(null);
  const dragDirectionRef = useRef<'horizontal' | 'vertical' | null>(null);
  const hasDraggedRef = useRef<boolean>(false);
  const lastTapRef = useRef<number>(0);
  const singleTapTimeoutRef = useRef<number | null>(null);

  const enrichedClips = useMemo(
    () =>
      clips.map((clip, idx) => {
        const ownerId = clip.userId || clip.publisherId || '';
        const owner = ownerId ? publisherUsers[ownerId] : undefined;
        const isCurrentProfile = ownerId && ownerId === currentUserId;
        return {
          ...clip,
          uniqueKey: `${clip.id}_${idx}`,
          publisherName:
            owner?.name || (isCurrentProfile ? currentUserName : clip.publisherName) || 'Membro Bazar',
          publisherAvatar:
            owner?.profileImage || (isCurrentProfile ? currentUserAvatar : clip.publisherAvatar) || '',
        };
      }),
    [clips, publisherUsers, currentUserId, currentUserName, currentUserAvatar]
  );

  const currentClip = enrichedClips[activeIndex] || enrichedClips[0];

  const handleClose = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.src = '';
      audioRef.current = null;
    }
    videoRefs.current.forEach((video) => {
      video.pause();
      video.removeAttribute('src');
      video.load();
    });
    videoRefs.current.clear();
    preloadVideoRefs.current.forEach((video) => {
      video.pause();
      video.removeAttribute('src');
      video.load();
    });
    preloadVideoRefs.current.clear();
    onClose();
  }, [onClose]);

  // History API Back Button: fecha gavetas internas primeiro, depois fecha o modal
  const handleBackNavigation = useCallback(() => {
    if (selectedAudioForModal) {
      setSelectedAudioForModal(null);
      return;
    }
    if (activeCommentsClipId) {
      setActiveCommentsClipId(null);
      return;
    }
    if (activeInsightsId) {
      setActiveInsightsId(null);
      return;
    }
    handleClose();
  }, [selectedAudioForModal, activeCommentsClipId, activeInsightsId, handleClose]);

  useModalBackHandler(true, handleBackNavigation, 'profile-media-modal');

  // Limpeza garantida ao desmontar
  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow === 'hidden' ? '' : prevOverflow;
      if (singleTapTimeoutRef.current) window.clearTimeout(singleTapTimeoutRef.current);
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.src = '';
      }
      preloadVideoRefs.current.forEach((video) => {
        video.pause();
        video.removeAttribute('src');
        video.load();
      });
      preloadVideoRefs.current.clear();
    };
  }, []);

  // Carregar lista de guardados do utilizador atual
  useEffect(() => {
    if (!currentUserId) return;
    let cancelled = false;
    getDoc(doc(db, 'users', currentUserId))
      .then((snap) => {
        if (cancelled || !snap.exists()) return;
        const saved: string[] = snap.data().savedClips || [];
        setSavedClipIds(new Set(saved));
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [currentUserId]);

  // Buscar dados reais dos criadores
  useEffect(() => {
    let cancelled = false;
    const loadPublisherUsers = async () => {
      const ids = Array.from(
        new Set(clips.map((clip) => clip.userId || clip.publisherId).filter((id): id is string => Boolean(id)))
      );
      if (!ids.length) return;
      try {
        const chunks: string[][] = [];
        for (let i = 0; i < ids.length; i += 30) chunks.push(ids.slice(i, i + 30));
        const snapshots = await Promise.all(
          chunks.map((chunk) => getDocs(query(collection(db, 'users'), where(documentId(), 'in', chunk))))
        );
        if (cancelled) return;
        const next: Record<string, { name?: string; profileImage?: string }> = {};
        snapshots.forEach((snap) =>
          snap.forEach((item) => {
            const data = item.data();
            next[item.id] = { name: data.name, profileImage: data.profileImage };
          })
        );
        setPublisherUsers(next);
      } catch {
        // fallback silencioso
      }
    };
    void loadPublisherUsers();
    return () => {
      cancelled = true;
    };
  }, [clips]);

  useEffect(() => {
    const likesMap: Record<string, string[]> = {};
    const commentsMap: Record<string, number> = {};
    clips.forEach((clip) => {
      likesMap[clip.id] = clip.likedBy || [];
      if (typeof clip.commentsCount === 'number') {
        commentsMap[clip.id] = clip.commentsCount;
      }
    });
    setLocalLikes(likesMap);
    setLocalCommentsCount(commentsMap);
  }, [clips]);

  useEffect(() => {
    setIsPaused(false);
    setShowPlayAnim(false);
  }, [activeIndex]);

  // Pré-aquecimento inteligente do próximo vídeo + limpeza de memória fora do ecrã
  useEffect(() => {
    if (!enrichedClips.length) return;

    const wanted = new Set(
      enrichedClips
        .slice(activeIndex + 1, activeIndex + 2)
        .filter((c) => !c.isTextPost && !(c.imageUrls?.length) && getClipVideoUrl(c))
        .map((c) => c.uniqueKey!)
    );

    preloadVideoRefs.current.forEach((video, key) => {
      if (!wanted.has(key)) {
        video.pause();
        video.removeAttribute('src');
        video.load();
        preloadVideoRefs.current.delete(key);
      }
    });

    enrichedClips.slice(activeIndex + 1, activeIndex + 2).forEach((clip) => {
      const key = clip.uniqueKey!;
      const vUrl = getClipVideoUrl(clip);
      if (wanted.has(key) && !preloadVideoRefs.current.has(key) && vUrl) {
        const video = document.createElement('video');
        video.preload = 'metadata';
        video.muted = true;
        video.playsInline = true;
        video.src = vUrl.includes('#t=') ? vUrl : `${vUrl}#t=0.001`;
        video.load();
        preloadVideoRefs.current.set(key, video);
      }
    });
  }, [activeIndex, enrichedClips]);

  // Sincronização de reprodução de vídeo e áudio ativo
  useEffect(() => {
    if (!currentClip) return;

    let currentAudio: HTMLAudioElement | null = null;
    const isBlockedByOverlay = Boolean(selectedAudioForModal || activeCommentsClipId);

    videoRefs.current.forEach((video, id) => {
      if (id === currentClip.id && !isPaused && !isBlockedByOverlay) {
        video.muted = isMuted;
        video.play().catch(() => {
          video.muted = true;
          video.play().catch(() => {});
        });
      } else {
        video.pause();
      }
    });

    const hasPhotos = getClipImages(currentClip).length > 0;
    const isText = currentClip.isTextPost;
    const audioTrack =
      currentClip.audioTrackUrl ||
      currentClip.audioUrl ||
      (hasPhotos || isText ? getClipVideoUrl(currentClip) : null);

    if (audioTrack && !isPaused && !isMuted && !isBlockedByOverlay) {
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
  }, [activeIndex, isPaused, isMuted, currentClip, selectedAudioForModal, activeCommentsClipId]);

  // Posicionar no clip clicado inicialmente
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
  }, [initialClipId, enrichedClips.length]);

  const handleScroll = () => {
    if (!containerRef.current || containerRef.current.clientHeight === 0) return;
    const index = Math.round(containerRef.current.scrollTop / containerRef.current.clientHeight);
    if (index >= 0 && index < enrichedClips.length && index !== activeIndex) {
      setActiveIndex(index);
      setActiveInsightsId(null);
      setActiveCommentsClipId(null);
    }
  };

  const handleLikeToggle = useCallback(
    async (clip: ClipItem, forceLikeOnly = false) => {
      if (!currentUserId) {
        onShowToast?.('Inicia sessão para gostar.');
        return;
      }
      const currentLikes = localLikes[clip.id] || clip.likedBy || [];
      const isLiked = currentLikes.includes(currentUserId);
      if (forceLikeOnly && isLiked) return;

      const updatedLikes = isLiked
        ? currentLikes.filter((id) => id !== currentUserId)
        : [...currentLikes, currentUserId];

      setLocalLikes((prev) => ({ ...prev, [clip.id]: updatedLikes }));
      try {
        const clipRef = doc(db, 'clips', clip.id);
        const likeSubRef = doc(db, 'clips', clip.id, 'likes', currentUserId);
        if (isLiked) {
          await updateDoc(clipRef, { likedBy: arrayRemove(currentUserId), likesCount: increment(-1) });
          await deleteDoc(likeSubRef).catch(() => {});
        } else {
          await updateDoc(clipRef, { likedBy: arrayUnion(currentUserId), likesCount: increment(1) });
          await setDoc(likeSubRef, { timestamp: serverTimestamp() }).catch(() => {});
          const ownerId = clip.userId || clip.publisherId;
          if (ownerId && ownerId !== currentUserId) {
            void triggerSocialNotification(
              ownerId,
              'clip_like',
              currentUserId,
              currentUserName,
              currentUserAvatar,
              { clipId: clip.id, textPreview: clip.title || 'o teu corte' }
            );
          }
        }
      } catch {
        setLocalLikes((prev) => ({ ...prev, [clip.id]: currentLikes }));
      }
    },
    [currentUserId, currentUserName, currentUserAvatar, localLikes, onShowToast]
  );

  const handleSaveToggle = useCallback(
    async (e: React.MouseEvent, clip: ClipItem) => {
      e.stopPropagation();
      if (!currentUserId) {
        onShowToast?.('Inicia sessão para guardar.');
        return;
      }
      const wasSaved = savedClipIds.has(clip.id);
      const nextSet = new Set(savedClipIds);
      if (wasSaved) nextSet.delete(clip.id);
      else nextSet.add(clip.id);

      setSavedClipIds(nextSet);
      setLocalSavesDelta((prev) => ({ ...prev, [clip.id]: (prev[clip.id] || 0) + (wasSaved ? -1 : 1) }));
      onShowToast?.(wasSaved ? 'Removido dos guardados.' : 'Guardado no teu perfil!');

      try {
        await updateDoc(doc(db, 'users', currentUserId), {
          savedClips: wasSaved ? arrayRemove(clip.id) : arrayUnion(clip.id),
        });
        await updateDoc(doc(db, 'clips', clip.id), {
          savesCount: increment(wasSaved ? -1 : 1),
        }).catch(() => {});
      } catch {
        setSavedClipIds(savedClipIds);
        setLocalSavesDelta((prev) => ({ ...prev, [clip.id]: (prev[clip.id] || 0) + (wasSaved ? 1 : -1) }));
      }
    },
    [currentUserId, savedClipIds, onShowToast]
  );

  const handleMediaTap = (e: React.MouseEvent, clip: ClipItem) => {
    if (hasDraggedRef.current) {
      hasDraggedRef.current = false;
      return;
    }
    if ((e.target as HTMLElement).closest('button') || (e.target as HTMLElement).closest('.action-area')) return;

    const now = Date.now();
    if (now - lastTapRef.current < 260) {
      // Duplo toque → Gosto instantâneo
      if (singleTapTimeoutRef.current) {
        window.clearTimeout(singleTapTimeoutRef.current);
        singleTapTimeoutRef.current = null;
      }
      lastTapRef.current = 0;
      setShowDoubleTapHeart(true);
      setTimeout(() => setShowDoubleTapHeart(false), 750);
      void handleLikeToggle(clip, true);
      return;
    }

    lastTapRef.current = now;
    singleTapTimeoutRef.current = window.setTimeout(() => {
      setIsPaused((prev) => !prev);
      setShowPlayAnim(true);
      setTimeout(() => setShowPlayAnim(false), 650);
      singleTapTimeoutRef.current = null;
    }, 240);
  };

  // Drag / Swipe horizontal para carrosséis de fotos
  const handlePhotoDragStart = (e: React.TouchEvent | React.MouseEvent, clipId: string) => {
    const clientX = 'touches' in e ? e.touches[0].clientX : (e as React.MouseEvent).clientX;
    const clientY = 'touches' in e ? e.touches[0].clientY : (e as React.MouseEvent).clientY;
    touchStartXRef.current = clientX;
    touchStartYRef.current = clientY;
    touchDeltaXRef.current = 0;
    draggingClipIdRef.current = clipId;
    dragDirectionRef.current = null;
    hasDraggedRef.current = false;
  };

  const handlePhotoDragMove = (e: React.TouchEvent | React.MouseEvent, clip: ClipItem) => {
    if (draggingClipIdRef.current !== clip.id) return;
    const clientX = 'touches' in e ? e.touches[0].clientX : (e as React.MouseEvent).clientX;
    const clientY = 'touches' in e ? e.touches[0].clientY : (e as React.MouseEvent).clientY;
    const deltaX = clientX - touchStartXRef.current;
    const deltaY = clientY - touchStartYRef.current;

    if (Math.abs(deltaX) > 6 || Math.abs(deltaY) > 6) {
      hasDraggedRef.current = true;
    }

    const total = getClipImages(clip).length;
    if (total <= 1) return;

    if (!dragDirectionRef.current) {
      if (Math.abs(deltaX) > Math.abs(deltaY) && Math.abs(deltaX) > 6) {
        dragDirectionRef.current = 'horizontal';
      } else if (Math.abs(deltaY) > Math.abs(deltaX) && Math.abs(deltaY) > 6) {
        dragDirectionRef.current = 'vertical';
      }
    }

    if (dragDirectionRef.current !== 'horizontal') return;
    touchDeltaXRef.current = deltaX;
    setDragState({ clipId: clip.id, offsetPx: deltaX });
  };

  const handlePhotoDragEnd = (clip: ClipItem) => {
    if (draggingClipIdRef.current !== clip.id) {
      draggingClipIdRef.current = null;
      setDragState(null);
      return;
    }
    if (dragDirectionRef.current === 'horizontal') {
      const total = getClipImages(clip).length;
      const current = photoIndexes[clip.id] || 0;
      const delta = touchDeltaXRef.current;
      let next = current;
      if (delta <= -SWIPE_THRESHOLD_PX && current < total - 1) next = current + 1;
      else if (delta >= SWIPE_THRESHOLD_PX && current > 0) next = current - 1;
      if (next !== current) {
        setPhotoIndexes((prev) => ({ ...prev, [clip.id]: next }));
      }
    }
    draggingClipIdRef.current = null;
    touchDeltaXRef.current = 0;
    dragDirectionRef.current = null;
    setDragState(null);
  };

  const photoWheelAccumRef = useRef<number>(0);
  const photoWheelLastRef = useRef<number>(0);
  const photoWheelResetRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const handlePhotoWheel = (e: React.WheelEvent, clip: ClipItem) => {
    const total = getClipImages(clip).length;
    if (total <= 1) return;
    if (Math.abs(e.deltaX) <= Math.abs(e.deltaY) || Math.abs(e.deltaX) < 3) return;

    const now = Date.now();
    if (now - photoWheelLastRef.current < 340) return;

    photoWheelAccumRef.current += e.deltaX;
    if (photoWheelResetRef.current) clearTimeout(photoWheelResetRef.current);
    photoWheelResetRef.current = setTimeout(() => {
      photoWheelAccumRef.current = 0;
    }, 180);

    if (Math.abs(photoWheelAccumRef.current) >= 35) {
      const direction = photoWheelAccumRef.current > 0 ? 1 : -1;
      photoWheelAccumRef.current = 0;
      photoWheelLastRef.current = now;
      setPhotoIndexes((prev) => {
        const current = prev[clip.id] || 0;
        const next = Math.max(0, Math.min(total - 1, current + direction));
        return { ...prev, [clip.id]: next };
      });
    }
  };

  const handleShare = async (event: React.MouseEvent, clip: ClipItem) => {
    event.stopPropagation();
    const shareUrl = `${window.location.origin}/clips?clip=${encodeURIComponent(clip.id)}`;
    if (navigator.share) {
      try {
        await navigator.share({
          title: `${clip.title || 'Corte'} — Bazar Social`,
          text: 'Vê isto na Bazar Social!',
          url: shareUrl,
        });
        return;
      } catch {
        // utilizador cancelou partilha
      }
    }
    try {
      await navigator.clipboard.writeText(shareUrl);
      onShowToast?.('Link copiado!');
    } catch {
      onShowToast?.('Não foi possível copiar o link.');
    }
  };

  useEffect(() => {
    if (!activeCommentsClipId) return;
    let cancelled = false;
    const fetchComments = async () => {
      setLoadingComments(true);
      try {
        const q = query(
          collection(db, 'clips', activeCommentsClipId, 'comments'),
          orderBy('createdAt', 'desc'),
          limit(40)
        );
        const snap = await getDocs(q);
        if (cancelled) return;
        const list = snap.docs.map((item) => ({ id: item.id, ...item.data() } as CommentItem));
        setCommentsList(list);
        setLocalCommentsCount((prev) => ({ ...prev, [activeCommentsClipId]: Math.max(prev[activeCommentsClipId] || 0, list.length) }));
      } catch {
        if (!cancelled) setCommentsList([]);
      } finally {
        if (!cancelled) setLoadingComments(false);
      }
    };
    void fetchComments();
    return () => {
      cancelled = true;
    };
  }, [activeCommentsClipId]);

  const handleSendComment = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!newCommentText.trim() || !currentUserId || !activeCommentsClipId) return;
    try {
      const replyTarget = replyingToCommentId
        ? commentsList.find((c) => c.id === replyingToCommentId)
        : undefined;
      const textToSend = replyTarget
        ? `@${replyTarget.userName} ${newCommentText.trim()}`
        : newCommentText.trim();
      const commentData = {
        userId: currentUserId,
        userName: currentUserName,
        userAvatar: currentUserAvatar,
        text: textToSend,
        createdAt: serverTimestamp(),
      };
      const commentRef = await addDoc(collection(db, 'clips', activeCommentsClipId, 'comments'), commentData);
      setCommentsList((prev) => [{ id: commentRef.id, ...commentData, createdAt: new Date() } as CommentItem, ...prev]);
      setLocalCommentsCount((prev) => ({
        ...prev,
        [activeCommentsClipId]: (prev[activeCommentsClipId] || 0) + 1,
      }));
      await updateDoc(doc(db, 'clips', activeCommentsClipId), { commentsCount: increment(1) }).catch(() => {});

      const targetClip = enrichedClips.find((c) => c.id === activeCommentsClipId);
      const ownerId = targetClip?.userId || targetClip?.publisherId;
      if (ownerId && ownerId !== currentUserId) {
        void triggerSocialNotification(ownerId, 'comment', currentUserId, currentUserName, currentUserAvatar, {
          clipId: activeCommentsClipId,
          textPreview: textToSend.slice(0, 80),
        });
      }
      if (replyTarget && replyTarget.userId !== currentUserId && replyTarget.userId !== ownerId) {
        void triggerSocialNotification(
          replyTarget.userId,
          'mention',
          currentUserId,
          currentUserName,
          currentUserAvatar,
          { clipId: activeCommentsClipId, textPreview: textToSend.slice(0, 80) }
        );
      }

      setNewCommentText('');
      setReplyingToCommentId(null);
      onShowToast?.('Comentário publicado!');
    } catch {
      onShowToast?.('Erro ao publicar comentário.');
    }
  };

  const handleDeleteComment = async (commentId: string) => {
    if (!activeCommentsClipId) return;
    try {
      await deleteDoc(doc(db, 'clips', activeCommentsClipId, 'comments', commentId));
      setCommentsList((prev) => prev.filter((c) => c.id !== commentId));
      setLocalCommentsCount((prev) => ({
        ...prev,
        [activeCommentsClipId]: Math.max(0, (prev[activeCommentsClipId] || 1) - 1),
      }));
      await updateDoc(doc(db, 'clips', activeCommentsClipId), { commentsCount: increment(-1) }).catch(() => {});
      onShowToast?.('Comentário apagado.');
    } catch {
      // ignora
    }
  };

  const handleToggleCommentLike = async (commentId: string) => {
    if (!currentUserId || !activeCommentsClipId) return;
    let wasLiked = false;
    setCommentsList((prev) =>
      prev.map((c) => {
        if (c.id === commentId) {
          wasLiked = c.likedBy?.includes(currentUserId) || false;
          const newLikedBy = wasLiked
            ? (c.likedBy || []).filter((id) => id !== currentUserId)
            : [...(c.likedBy || []), currentUserId];
          return { ...c, likedBy: newLikedBy };
        }
        return c;
      })
    );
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
    } catch {
      // ignora
    }
  };

  if (!currentClip) return null;

  return (
    <div className="fixed inset-0 h-[100dvh] w-full bg-black z-[500] flex items-center justify-center p-0 md:p-4 select-none animate-fade-in">
      {/* CABEÇALHO SUPERIOR FLUTUANTE */}
      <div
        className="fixed top-0 inset-x-0 px-4 pb-3 flex items-center justify-between z-[700] pointer-events-none"
        style={{ paddingTop: 'max(14px, env(safe-area-inset-top))' }}
      >
        <button
          type="button"
          onClick={handleClose}
          className="pointer-events-auto min-w-[44px] min-h-[44px] bg-black/50 hover:bg-black/75 backdrop-blur-xl border border-white/15 rounded-full text-white flex items-center justify-center active:scale-95 transition-all shadow-xl"
          aria-label="Voltar ao perfil"
        >
          <ChevronLeft size={24} />
        </button>

        <div className="flex items-center gap-2 pointer-events-auto">
          <button
            type="button"
            onClick={() => setIsMuted((prev) => !prev)}
            className="min-w-[44px] min-h-[44px] bg-black/50 hover:bg-black/75 backdrop-blur-xl border border-white/15 rounded-full text-white flex items-center justify-center active:scale-95 transition-all shadow-xl"
            aria-label={isMuted ? 'Ativar som' : 'Silenciar'}
          >
            {isMuted ? <VolumeX size={18} /> : <Volume2 size={18} />}
          </button>

          {(isOwner || currentClip.userId === currentUserId || currentClip.publisherId === currentUserId) && (
            <button
              type="button"
              onClick={() => setActiveInsightsId(activeInsightsId === currentClip.id ? null : currentClip.id)}
              className="min-h-[44px] text-xs bg-red-600/90 hover:bg-red-600 backdrop-blur-xl border border-red-400/30 text-white px-4 rounded-full font-bold shadow-lg flex items-center gap-1.5 active:scale-95 transition-all"
            >
              <Activity size={14} />
              {activeInsightsId === currentClip.id ? 'Fechar' : 'Insights'}
            </button>
          )}
        </div>
      </div>

      {/* FEED VERTICAL MAGNÉTICO FULL-SCREEN */}
      <div
        ref={containerRef}
        onScroll={handleScroll}
        className="w-full h-[100dvh] md:max-w-[430px] md:h-[min(92dvh,880px)] md:rounded-[32px] overflow-y-auto snap-y snap-mandatory scrollbar-none bg-black relative md:border md:border-white/10 md:shadow-[0_24px_70px_rgba(0,0,0,0.85)]"
        style={{ WebkitOverflowScrolling: 'touch', touchAction: 'pan-y' }}
      >
        {enrichedClips.map((clip, index) => {
          const distance = Math.abs(activeIndex - index);
          const isRendered = distance <= 2;
          if (!isRendered) {
            return <div key={clip.id} className="w-full h-full snap-start bg-black shrink-0" />;
          }

          const isActive = index === activeIndex;
          const shouldMountVideo = distance <= 1;

          const clipViews = getClipViews(clip);
          const clipUniqueViews = getUniqueViews(clip);
          const clipLikesArray = localLikes[clip.id] || clip.likedBy || [];
          const isLiked = currentUserId ? clipLikesArray.includes(currentUserId) : false;
          const clipLikesCount = Math.max(clipLikesArray.length, Number(clip.likesCount) || 0);
          const isSaved = savedClipIds.has(clip.id);
          const clipSavesCount = Math.max(0, (Number(clip.savesCount) || 0) + (localSavesDelta[clip.id] || 0));
          const clipCommentsCount = localCommentsCount[clip.id] ?? Number(clip.commentsCount) ?? 0;

          const retentionStr = getClipRetentionReal(clip, clipViews);
          const watchTimeExactStr = formatWatchTimeReal(clip);

          const images = getClipImages(clip);
          const hasPhotos = images.length > 0;
          const videoUrl = getClipVideoUrl(clip);
          const isText = clip.isTextPost || (!hasPhotos && !videoUrl && clip.description);

          const currentPhotoIdx = photoIndexes[clip.id] || 0;
          const showInsights = activeInsightsId === clip.id;
          const showComments = activeCommentsClipId === clip.id;

          const audioUrl = clip.audioTrackUrl || clip.audioUrl || videoUrl;
          const audioName = clip.audioTitle || clip.audioName || clip.title || 'Som Original Bazar Social';
          const audioCover = clip.audioCoverUrl || clip.coverUrl || clip.thumbnailUrl || clip.publisherAvatar || images[0] || '';
          const publisherId = clip.userId || clip.publisherId;

          const isDraggingThisClip = dragState?.clipId === clip.id;
          const dragOffsetPx = isDraggingThisClip ? dragState!.offsetPx : 0;

          return (
            <section
              key={clip.id}
              className="relative w-full h-full min-h-full snap-start snap-always shrink-0 overflow-hidden bg-black"
              onClick={(e) => handleMediaTap(e, clip)}
              onPointerDown={() => {
                hasDraggedRef.current = false;
              }}
            >
              {/* CAMADA DE MÍDIA FULL-BLEED */}
              <div className="absolute inset-0 bg-black z-0 flex items-center justify-center">
                {hasPhotos ? (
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
                    onTouchCancel={() => handlePhotoDragEnd(clip)}
                    onWheel={(e) => handlePhotoWheel(e, clip)}
                  >
                    <div
                      className={`flex h-full w-full ${isDraggingThisClip ? '' : 'transition-transform duration-300 ease-out'}`}
                      style={{ transform: `translateX(calc(-${currentPhotoIdx * 100}% + ${dragOffsetPx}px))` }}
                    >
                      {images.map((imgUrl, pIdx) => (
                        <div
                          key={pIdx}
                          className="w-full h-full flex-shrink-0 flex items-center justify-center bg-black relative"
                        >
                          <div
                            className="absolute inset-0 bg-cover bg-center opacity-35 blur-2xl scale-110 pointer-events-none"
                            style={{ backgroundImage: `url("${imgUrl}")` }}
                          />
                          <img
                            src={imgUrl}
                            alt=""
                            referrerPolicy="no-referrer"
                            className="relative z-10 w-full h-full object-contain pointer-events-none select-none"
                            draggable={false}
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                ) : videoUrl && shouldMountVideo ? (
                  <video
                    ref={(el) => {
                      if (el) videoRefs.current.set(clip.id, el);
                      else videoRefs.current.delete(clip.id);
                    }}
                    src={videoUrl.includes('#t=') ? videoUrl : `${videoUrl}#t=0.001`}
                    poster={clip.coverUrl || clip.posterUrl || clip.thumbnailUrl}
                    loop
                    playsInline
                    muted={isMuted}
                    preload={isActive ? 'auto' : 'metadata'}
                    className="w-full h-full object-cover md:object-contain pointer-events-none"
                  />
                ) : videoUrl ? (
                  <div className="w-full h-full bg-zinc-950 flex items-center justify-center">
                    {clip.coverUrl || clip.thumbnailUrl ? (
                      <img
                        src={clip.coverUrl || clip.thumbnailUrl}
                        alt=""
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover opacity-60"
                      />
                    ) : null}
                  </div>
                ) : isText ? (
                  <div
                    className={`absolute inset-0 flex items-center justify-center p-8 text-center text-white ${clip.bgColor || 'bg-gradient-to-br from-red-900 via-zinc-950 to-black'} z-10 pointer-events-none`}
                  >
                    <p className="text-2xl font-black leading-relaxed drop-shadow-md pointer-events-none">
                      {clip.description || clip.title}
                    </p>
                  </div>
                ) : (
                  <div className="absolute inset-0 bg-zinc-950 flex items-center justify-center text-zinc-500 text-xs pointer-events-none">
                    Mídia indisponível
                  </div>
                )}
              </div>

              {/* FEEDBACK DE PAUSA / PLAY */}
              {isActive && (isPaused || showPlayAnim) && (
                <div className="absolute inset-0 m-auto w-20 h-20 bg-black/45 backdrop-blur-md rounded-full flex items-center justify-center text-white shadow-2xl z-20 pointer-events-none">
                  {isPaused ? <Play size={38} className="ml-1" fill="currentColor" /> : <Pause size={38} fill="currentColor" />}
                </div>
              )}

              {/* FEEDBACK DE DUPLO TOQUE (CORAÇÃO) */}
              {isActive && showDoubleTapHeart && (
                <div className="absolute inset-0 m-auto w-28 h-28 flex items-center justify-center z-30 pointer-events-none animate-bounce">
                  <Heart size={84} className="fill-red-500 text-red-500 drop-shadow-[0_10px_30px_rgba(239,68,68,0.65)]" />
                </div>
              )}

              {/* INDICADOR DE SLIDES */}
              {hasPhotos && images.length > 1 && (
                <div className="absolute bottom-[155px] left-1/2 -translate-x-1/2 z-30 flex items-center gap-1.5 pointer-events-none">
                  {images.map((_, pIdx) => (
                    <div
                      key={pIdx}
                      className={`h-1.5 rounded-full transition-all duration-300 ${pIdx === currentPhotoIdx ? 'w-6 bg-red-600 shadow-md' : 'w-1.5 bg-white/50'}`}
                    />
                  ))}
                </div>
              )}

              {/* BARRA LATERAL DIREITA TRANSLÚCIDA (GOSTO, COMENTÁRIOS, GUARDAR, PARTILHA, USAR SOM) */}
              <div
                className="action-area absolute right-3 z-40 flex flex-col items-center gap-4 pointer-events-auto"
                style={{ bottom: 'calc(env(safe-area-inset-bottom, 0px) + 28px)' }}
              >
                {/* Gosto */}
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    void handleLikeToggle(clip);
                  }}
                  className="flex flex-col items-center gap-1 active:scale-90 transition-transform"
                  aria-label="Gostar"
                >
                  <div
                    className={`w-12 h-12 rounded-full backdrop-blur-xl shadow-lg border flex items-center justify-center ${
                      isLiked ? 'bg-red-500/25 border-red-500/50' : 'bg-black/45 border-white/15'
                    }`}
                  >
                    <Heart size={24} className={isLiked ? 'fill-red-500 text-red-500' : 'text-white'} />
                  </div>
                  <span className="text-[11px] font-bold text-white drop-shadow tabular-nums">
                    {formatCount(clipLikesCount)}
                  </span>
                </button>

                {/* Comentários */}
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setActiveCommentsClipId(showComments ? null : clip.id);
                  }}
                  className="flex flex-col items-center gap-1 active:scale-90 transition-transform"
                  aria-label="Comentários"
                >
                  <div className="w-12 h-12 rounded-full backdrop-blur-xl bg-black/45 border border-white/15 text-white shadow-lg flex items-center justify-center">
                    <MessageCircle size={24} />
                  </div>
                  <span className="text-[11px] font-bold text-white drop-shadow tabular-nums">
                    {formatCount(clipCommentsCount)}
                  </span>
                </button>

                {/* Guardar */}
                <button
                  type="button"
                  onClick={(e) => void handleSaveToggle(e, clip)}
                  className="flex flex-col items-center gap-1 active:scale-90 transition-transform"
                  aria-label="Guardar"
                >
                  <div
                    className={`w-12 h-12 rounded-full backdrop-blur-xl shadow-lg border flex items-center justify-center ${
                      isSaved ? 'bg-amber-500/25 border-amber-400/50' : 'bg-black/45 border-white/15'
                    }`}
                  >
                    <Bookmark size={22} className={isSaved ? 'fill-amber-400 text-amber-400' : 'text-white'} />
                  </div>
                  <span className="text-[11px] font-bold text-white drop-shadow tabular-nums">
                    {formatCount(clipSavesCount)}
                  </span>
                </button>

                {/* Partilhar */}
                <button
                  type="button"
                  onClick={(e) => void handleShare(e, clip)}
                  className="flex flex-col items-center gap-1 active:scale-90 transition-transform"
                  aria-label="Partilhar"
                >
                  <div className="w-12 h-12 rounded-full backdrop-blur-xl bg-black/45 border border-white/15 text-white shadow-lg flex items-center justify-center">
                    <Share2 size={22} />
                  </div>
                  <span className="text-[10px] font-bold text-white drop-shadow">Partilhar</span>
                </button>

                {/* Disco de Som (Usar Som) */}
                {audioUrl && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedAudioForModal({
                        title: audioName,
                        artist: clip.audioArtist || clip.publisherName || 'Comunidade',
                        url: audioUrl,
                        cover: audioCover,
                      });
                    }}
                    className="mt-1 w-11 h-11 rounded-full bg-zinc-900 border-2 border-white/30 overflow-hidden flex items-center justify-center shadow-xl active:scale-90 transition-transform"
                    style={{ animation: isActive && !isPaused ? 'spin 6s linear infinite' : 'none' }}
                    aria-label="Usar som"
                  >
                    {audioCover ? (
                      <img
                        src={audioCover}
                        alt=""
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <Music size={16} className="text-red-500" />
                    )}
                  </button>
                )}
              </div>

              {/* PAINEL DE INSIGHTS DO POST (100% DADOS REAIS, ZERO BARRAS FICTÍCIAS) */}
              {showInsights && (
                <div className="action-area absolute inset-x-3 bottom-[110px] bg-zinc-950/95 backdrop-blur-3xl border border-white/15 rounded-3xl p-5 text-xs text-white z-[60] space-y-4 shadow-2xl animate-fade-in pointer-events-auto max-w-lg mx-auto">
                  <div className="flex justify-between items-center border-b border-white/10 pb-3">
                    <span className="font-bold text-red-400 flex items-center gap-1.5">
                      <Sparkles size={14} /> Desempenho Real do Conteúdo
                    </span>
                    <button
                      type="button"
                      onClick={() => setActiveInsightsId(null)}
                      className="text-zinc-400 hover:text-white p-1.5 rounded-full hover:bg-white/10"
                      aria-label="Fechar insights"
                    >
                      <X size={16} />
                    </button>
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-center">
                    <div className="bg-white/5 border border-white/5 p-3 rounded-2xl">
                      <p className="text-[9px] text-zinc-400 uppercase font-bold tracking-wider flex items-center justify-center gap-1">
                        <Eye size={10} /> Views
                      </p>
                      <p className="font-black text-lg mt-1 text-white tabular-nums">{formatCount(clipViews)}</p>
                      <p className="text-[9px] text-zinc-500 tabular-nums">{formatCount(clipUniqueViews)} únicos</p>
                    </div>

                    <div className="bg-white/5 border border-white/5 p-3 rounded-2xl">
                      <p className="text-[9px] text-amber-300 uppercase font-bold tracking-wider flex items-center justify-center gap-1">
                        <Clock size={10} /> Tempo
                      </p>
                      <p className="font-black text-base mt-1 text-amber-400 tabular-nums">{watchTimeExactStr}</p>
                      <p className="text-[9px] text-zinc-500">assistido</p>
                    </div>

                    <div className="bg-white/5 border border-white/5 p-3 rounded-2xl">
                      <p className="text-[9px] text-zinc-400 uppercase font-bold tracking-wider">Retenção</p>
                      <p className="font-black text-lg mt-1 text-emerald-400 tabular-nums">{retentionStr}</p>
                      <p className="text-[9px] text-zinc-500">real</p>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-center pt-1 border-t border-white/10">
                    <div>
                      <p className="text-[10px] text-zinc-400">Gostos</p>
                      <p className="font-bold text-sm text-white tabular-nums">{formatCount(clipLikesCount)}</p>
                    </div>
                    <div>
                      <p className="text-[10px] text-zinc-400">Comentários</p>
                      <p className="font-bold text-sm text-white tabular-nums">{formatCount(clipCommentsCount)}</p>
                    </div>
                    <div>
                      <p className="text-[10px] text-zinc-400">Guardados</p>
                      <p className="font-bold text-sm text-white tabular-nums">{formatCount(clipSavesCount)}</p>
                    </div>
                  </div>
                </div>
              )}

              {/* GAVETA DE COMENTÁRIOS */}
              {showComments && (
                <div
                  className={`action-area absolute inset-x-0 bottom-0 h-[68%] ${isDay ? 'bg-white text-zinc-900 border-zinc-200' : 'bg-zinc-950 text-white border-white/15'} backdrop-blur-2xl border-t rounded-t-[30px] p-5 z-[70] flex flex-col shadow-2xl animate-slide-up pointer-events-auto`}
                  style={{ paddingBottom: 'max(16px, env(safe-area-inset-bottom))' }}
                >
                  <div className={`flex justify-between items-center border-b ${isDay ? 'border-zinc-200' : 'border-white/10'} pb-3`}>
                    <span className="font-bold text-sm tabular-nums">
                      Comentários ({formatCount(Math.max(clipCommentsCount, commentsList.length))})
                    </span>
                    <button
                      type="button"
                      onClick={() => setActiveCommentsClipId(null)}
                      className={`p-2 rounded-full ${isDay ? 'bg-zinc-100 text-zinc-700' : 'bg-white/10 text-white'} cursor-pointer`}
                      aria-label="Fechar comentários"
                    >
                      <X size={16} />
                    </button>
                  </div>

                  <div className="flex-1 overflow-y-auto py-3 space-y-3">
                    {loadingComments ? (
                      <div className="flex justify-center py-10">
                        <div className="animate-spin rounded-full h-5 w-5 border-t-2 border-red-500" />
                      </div>
                    ) : commentsList.length === 0 ? (
                      <p className={`text-center text-xs ${isDay ? 'text-zinc-400' : 'text-zinc-500'} py-10`}>
                        Sê o primeiro a comentar!
                      </p>
                    ) : (
                      commentsList.map((comment) => {
                        const isMyComment = comment.userId === currentUserId;
                        const commentLiked = comment.likedBy?.includes(currentUserId || '');

                        return (
                          <div key={comment.id} className="flex items-start gap-2.5">
                            <div className="w-8 h-8 rounded-full bg-zinc-800 overflow-hidden flex items-center justify-center text-xs font-bold shrink-0 text-white">
                              {comment.userAvatar ? (
                                <img
                                  src={comment.userAvatar}
                                  alt=""
                                  referrerPolicy="no-referrer"
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                comment.userName.charAt(0).toUpperCase()
                              )}
                            </div>
                            <div
                              className={`flex-1 ${isDay ? 'bg-zinc-100 border-zinc-200' : 'bg-white/5 border-white/5'} border p-3 rounded-2xl`}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <p className={`font-bold text-[11px] ${isDay ? 'text-zinc-700' : 'text-zinc-300'}`}>
                                  {comment.userName}
                                </p>
                                <div className="flex items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() => handleToggleCommentLike(comment.id)}
                                    className="flex items-center gap-1 text-[10px] text-zinc-400 hover:text-red-500 tabular-nums"
                                  >
                                    <Heart size={12} className={commentLiked ? 'fill-red-500 text-red-500' : ''} />
                                    <span>{comment.likedBy?.length || 0}</span>
                                  </button>
                                  {isMyComment && (
                                    <button
                                      type="button"
                                      onClick={() => handleDeleteComment(comment.id)}
                                      className="text-zinc-400 hover:text-red-500 p-1"
                                      aria-label="Apagar comentário"
                                    >
                                      <Trash2 size={12} />
                                    </button>
                                  )}
                                </div>
                              </div>
                              <p className={`text-xs mt-1 ${isDay ? 'text-zinc-900' : 'text-white'} leading-relaxed`}>
                                {comment.text}
                              </p>
                              <button
                                type="button"
                                onClick={() => setReplyingToCommentId(comment.id)}
                                className="mt-2 text-[10px] font-bold text-red-500 flex items-center gap-1 hover:underline"
                              >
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
                      <button type="button" onClick={() => setReplyingToCommentId(null)} className="font-bold underline">
                        Cancelar
                      </button>
                    </div>
                  )}

                  <form onSubmit={handleSendComment} className="pt-3 border-t border-white/10 flex items-center gap-2">
                    <input
                      type="text"
                      value={newCommentText}
                      onChange={(e) => setNewCommentText(e.target.value)}
                      placeholder="Escreve um comentário..."
                      className={`flex-1 ${isDay ? 'bg-zinc-100 text-zinc-900 border-zinc-300' : 'bg-white/10 text-white border-white/10'} border rounded-full px-4 py-3 text-xs outline-none focus:border-red-500 transition`}
                    />
                    <button
                      type="submit"
                      disabled={!newCommentText.trim()}
                      className="min-w-[44px] min-h-[44px] bg-red-600 hover:bg-red-700 disabled:opacity-40 rounded-full text-white flex items-center justify-center shadow-lg transition cursor-pointer"
                      aria-label="Enviar comentário"
                    >
                      <Send size={16} />
                    </button>
                  </form>
                </div>
              )}

              {/* METADADOS NO FUNDO À ESQUERDA */}
              <div
                className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/45 to-transparent pt-16 px-4 text-white z-20 pointer-events-none"
                style={{ paddingBottom: 'max(20px, env(safe-area-inset-bottom))' }}
              >
                <div className="max-w-[76%]">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      if (publisherId && onOpenProfile) onOpenProfile(publisherId);
                    }}
                    className="action-area flex items-center gap-2.5 mb-2 pointer-events-auto cursor-pointer group text-left"
                  >
                    <div className="w-9 h-9 rounded-full bg-zinc-800 border-2 border-red-500 overflow-hidden flex items-center justify-center text-xs font-bold shadow-md shrink-0">
                      {clip.publisherAvatar ? (
                        <img
                          src={clip.publisherAvatar}
                          alt=""
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        clip.publisherName?.charAt(0).toUpperCase() || 'B'
                      )}
                    </div>
                    <span className="font-bold text-sm text-white drop-shadow-md group-hover:underline truncate">
                      {clip.publisherName || 'Membro Bazar'}
                    </span>
                  </button>

                  {clip.title && (
                    <p className="font-bold text-[15px] leading-snug line-clamp-2 tracking-tight drop-shadow-md">
                      {clip.title}
                    </p>
                  )}
                  {clip.description && (
                    <p className="text-xs text-zinc-200/95 mt-1 line-clamp-2 leading-relaxed drop-shadow-md">
                      {clip.description}
                    </p>
                  )}

                  <div className="flex items-center gap-2 mt-2.5 text-[11px] font-bold text-zinc-200 tabular-nums">
                    <span className="inline-flex items-center gap-1">
                      <Play size={11} fill="currentColor" /> {formatCount(clipViews)} visualizações
                    </span>
                  </div>

                  {audioUrl && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedAudioForModal({
                          title: audioName,
                          artist: clip.audioArtist || clip.publisherName || 'Comunidade',
                          url: audioUrl,
                          cover: audioCover,
                        });
                      }}
                      className="action-area pointer-events-auto mt-2.5 inline-flex items-center gap-2 bg-black/50 hover:bg-black/70 backdrop-blur-md px-3 py-1.5 rounded-full border border-white/15 max-w-full active:scale-95 transition-transform cursor-pointer shadow-lg"
                    >
                      <Music size={12} className="text-red-400 shrink-0" />
                      <span className="text-[11px] font-bold text-white truncate">{audioName}</span>
                      <ChevronRight size={13} className="text-white/60 shrink-0" />
                    </button>
                  )}
                </div>
              </div>
            </section>
          );
        })}
      </div>

      <AudioDetailsModalIntegrated
        isOpen={Boolean(selectedAudioForModal)}
        onClose={() => setSelectedAudioForModal(null)}
        audioInfo={selectedAudioForModal || undefined}
        isDay={isDay}
        onUseSound={(url, name, cover) => {
          if (onUseAudioTrack) {
            onUseAudioTrack(url, name, cover);
          } else if (onShowToast) {
            onShowToast(`Áudio "${name}" selecionado!`);
          }
        }}
      />
    </div>
  );
};

export default ProfileMediaModal;