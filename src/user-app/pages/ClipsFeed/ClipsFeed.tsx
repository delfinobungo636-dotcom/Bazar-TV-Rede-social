// ==========================================
// ClipFeed — Bazar TV Cortes V27 (PWA Fullscreen, Zero Buffer & Resiliência)
// ==========================================

import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { AudioDetailsModal } from './AudioDetailsModal';
import { ImmersivePublishModal } from '../../pages/Profile/ImmersivePublishModal';
import { ClipShareModal } from './ClipShareModal';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  collection, getDocs, query, orderBy, doc, updateDoc,
  arrayUnion, arrayRemove, getDoc, increment, addDoc,
  serverTimestamp, Timestamp, setDoc, deleteDoc, limit, startAfter, runTransaction
} from 'firebase/firestore';
import {
  Heart, Share2, Bookmark, Music, Sparkles, MessageCircle,
  Camera, Loader2, CheckCircle2, Play, Plus, X, ChevronLeft, ChevronRight
} from 'lucide-react';

// Importações dos serviços
import { db } from '../../../shared/services/firebase';
import { useAuth } from '../../../modules/auth/auth.hooks';
import { CommentsPanel } from './CommentsPanel';
import { triggerSocialNotification } from '../../../shared/services/NotificationService';
import { toggleFollowUser } from '../../../shared/services/followService';
import { downloadVideoWithBumper } from '../../../shared/services/ffmpegService';
import {
  getPlaybackPolicy,
  safelyPauseMedia,
  safelyPlayMedia,
} from '../../../shared/services/mediaPlayback';

export interface ClipItem {
  id: string;
  publisherId: string;
  authorName: string;
  authorImage: string;
  videoUrl: string;
  coverUrl?: string;
  thumbnailUrl?: string;
  imageUrls?: string[];
  audioTrackUrl?: string;
  title: string;
  description: string;
  createdAt: any;
  likedBy?: string[];
  savedBy?: string[];
  viewedBy?: string[];
  guestViewedBy?: string[];
  viewsCount?: number;
  completionsCount?: number;
  commentsCount?: number;
  authorFollowersCount?: number;
  uniqueKey?: string;
  engagementScore?: number;
  isUnseen?: boolean;
  isTextPost?: boolean;
  bgColor?: string;
}

interface StoryInfo {
  id: string;
  userId: string;
  caption: string;
  userName: string;
  userImage?: string;
  createdAt: any;
  viewedBy?: string[];
}

const PHOTO_TOP_OFFSET_PX = 64;
const SWIPE_THRESHOLD_PX = 50;

type ClipFeedCache = {
  clips: ClipItem[];
  stories: Record<string, StoryInfo>;
  savedClipIds: string[];
  followingUserIds: string[];
  createdAt: number;
  lastVisibleDoc: any;
};

const CLIP_FEED_CACHE_TTL = 5 * 60 * 1000;
const clipFeedMemoryCache = new Map<string, ClipFeedCache>();
const feedPositionMemory = new Map<string, number>();
const profileMemoryCache = new Map<string, any>();

const getFeedCacheKey = (uid?: string | null) => (uid ? `user:${uid}` : 'guest');
const getCachedFeed = (key: string) => {
  const cached = clipFeedMemoryCache.get(key);
  if (!cached) return null;
  if (Date.now() - cached.createdAt > CLIP_FEED_CACHE_TTL) {
    clipFeedMemoryCache.delete(key);
    return null;
  }
  return cached;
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

const ClipFeed: React.FC = () => {
  const activeClipIdRef = useRef<string | null>(null);
  const activeClipIndexRef = useRef<number>(0);
  const [soundEnabled, setSoundEnabled] = useState(false);
  const [hasInteracted, setHasInteracted] = useState(false);

  const { user } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const isDay = useTimeBasedTheme();

  const targetClipId = searchParams.get('clip');

  const mediaRefs = useRef<{ [key: string]: HTMLVideoElement | HTMLAudioElement | null }>({});
  const containerRef = useRef<HTMLDivElement | null>(null);
  const countedViewIds = useRef<Set<string>>(new Set());
  const countedCompletionIds = useRef<Set<string>>(new Set());

  const [baseClips, setBaseClips] = useState<ClipItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [lastVisible, setLastVisible] = useState<any>(null);
  const [loadingMore, setLoadingMore] = useState(false);

  // Estado de buffering individual para cada vídeo
  const [bufferingClips, setBufferingClips] = useState<Record<string, boolean>>({});

  const feedCacheKey = getFeedCacheKey(user?.uid);
  const [activeClipIndex, setActiveClipIndex] = useState<number>(() => {
    const initial = feedPositionMemory.get(feedCacheKey) ?? 0;
    activeClipIndexRef.current = initial;
    return initial;
  });

  const [isPaused, setIsPaused] = useState(false);
  const [isImmersiveMode, setIsImmersiveMode] = useState(false);
  const holdTimeoutRef = useRef<any>(null);

  const [photoIndexes, setPhotoIndexes] = useState<Record<string, number>>({});
  const [dragState, setDragState] = useState<{ clipId: string; offsetPx: number } | null>(null);
  const touchStartXRef = useRef<number>(0);
  const touchStartYRef = useRef<number>(0);
  const touchDeltaXRef = useRef<number>(0);
  const photoDragAxisRef = useRef<'horizontal' | 'vertical' | null>(null);
  const draggingClipIdRef = useRef<string | null>(null);
  const suppressMediaTapUntilRef = useRef<number>(0);
  const wheelAccumXRef = useRef<number>(0);
  const wheelLastTriggerRef = useRef<number>(0);
  const wheelResetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [savedClipIds, setSavedClipIds] = useState<string[]>([]);
  const [followingUserIds, setFollowingUserIds] = useState<string[]>([]);
  const [openCommentsForClipId, setOpenCommentsForClipId] = useState<string | null>(null);

  const [selectedAudioClip, setSelectedAudioClip] = useState<ClipItem | null>(null);
  const [selectedSoundToPublish, setSelectedSoundToPublish] = useState<{ url: string; title: string } | null>(null);
  const [isImmersivePublishOpen, setIsImmersivePublishOpen] = useState(false);

  const [isStoryModalOpen, setIsStoryModalOpen] = useState(false);
  const [storyCaption, setStoryCaption] = useState('');
  const [uploadingStory, setUploadingStory] = useState(false);
  const [storiesByUser, setStoriesByUser] = useState<Record<string, StoryInfo>>({});
  const [activeStoryView, setActiveStoryView] = useState<StoryInfo | null>(null);

  const [shareTargetClip, setShareTargetClip] = useState<ClipItem | null>(null);
  const [shareToast, setShareToast] = useState<string | null>(null);

  const [isDownloading, setIsDownloading] = useState(false);
  const [downloadProgress, setDownloadProgress] = useState(0);

  const showShareToast = useCallback((msg: string) => {
    setShareToast(msg);
    setTimeout(() => setShareToast(null), 2500);
  }, []);

  const handleTouchStartOrMouseDown = () => {
    if (holdTimeoutRef.current) clearTimeout(holdTimeoutRef.current);
    holdTimeoutRef.current = setTimeout(() => setIsImmersiveMode(true), 800);
  };

  const cancelHoldTimer = () => {
    if (holdTimeoutRef.current) {
      clearTimeout(holdTimeoutRef.current);
      holdTimeoutRef.current = null;
    }
  };

  const handleTouchEndOrMouseUp = () => {
    cancelHoldTimer();
    if (isImmersiveMode) setIsImmersiveMode(false);
  };

  // Sincronização de Mute nativo
  useEffect(() => {
    Object.values(mediaRefs.current).forEach((media) => {
      if (media) {
        media.muted = !soundEnabled;
      }
    });
  }, [soundEnabled]);

  // Registro de Presença na Rede (NOC Telemetria)
  useEffect(() => {
    let presenceDocRef: any = null;
    const registerPresence = async () => {
      let guestId = localStorage.getItem('bazar_guest_id');
      if (!guestId) {
        guestId = `guest_${Math.random().toString(36).substring(2, 9)}_${Date.now()}`;
        localStorage.setItem('bazar_guest_id', guestId);
      }
      const sessionId = user ? user.uid : guestId;
      presenceDocRef = doc(db, 'active_sessions', sessionId);

      try {
        await setDoc(
          presenceDocRef,
          {
            userId: sessionId,
            title: user ? `Criador: ${user.displayName || user.email}` : 'Espectador Anónimo (Feed)',
            resolution: 'Vertical 9:16 (Auto)',
            deviceType: /Mobi|Android/i.test(navigator.userAgent) ? 'mobile' : 'desktop',
            timestamp: serverTimestamp(),
            province: 'Cabinda / Luanda',
          },
          { merge: true }
        );
      } catch (err) {}
    };

    registerPresence();
    const interval = setInterval(registerPresence, 300000);
    return () => {
      clearInterval(interval);
      if (presenceDocRef) deleteDoc(presenceDocRef).catch(() => {});
    };
  }, [user]);

  // Carregamento Inicial do Feed
  useEffect(() => {
    let cancelled = false;
    const cacheKey = getFeedCacheKey(user?.uid);
    const cached = getCachedFeed(cacheKey);

    if (cached) {
      const cachedClips = cached.clips.map((c) => ({
        ...c,
        isUnseen: user ? !c.viewedBy?.includes(user.uid) : true,
      }));
      setBaseClips(cachedClips);
      setStoriesByUser(cached.stories);
      setSavedClipIds(cached.savedClipIds);
      setFollowingUserIds(cached.followingUserIds);
      setLastVisible(cached.lastVisibleDoc);
      setLoading(false);
      return () => {
        cancelled = true;
      };
    }

    const fetchFeed = async () => {
      try {
        const clipsQuery = query(collection(db, 'clips'), orderBy('createdAt', 'desc'), limit(15));
        const storiesQuery = query(collection(db, 'stories'), orderBy('createdAt', 'desc'), limit(100));
        const [clipsSnapshot, storiesSnapshot] = await Promise.all([
          getDocs(clipsQuery),
          getDocs(storiesQuery),
        ]);
        if (cancelled) return;

        setLastVisible(clipsSnapshot.docs[clipsSnapshot.docs.length - 1]);

        let fetchedClips: ClipItem[] = clipsSnapshot.docs.map(
          (docSnap) => ({ id: docSnap.id, ...docSnap.data() } as ClipItem)
        );
        const uniquePublishers = [...new Set(fetchedClips.map((c) => c.publisherId).filter(Boolean))];
        const profilesMap: Record<string, any> = {};

        await Promise.all(
          uniquePublishers.map(async (uid) => {
            if (profileMemoryCache.has(uid)) {
              profilesMap[uid] = profileMemoryCache.get(uid);
              return;
            }
            try {
              const snap = await getDoc(doc(db, 'users', uid));
              if (snap.exists()) {
                profilesMap[uid] = snap.data();
                profileMemoryCache.set(uid, profilesMap[uid]);
              }
            } catch {}
          })
        );

        fetchedClips = fetchedClips.map((clip) => ({
          ...clip,
          authorName:
            profilesMap[clip.publisherId]?.name ||
            profilesMap[clip.publisherId]?.displayName ||
            clip.authorName ||
            'Utilizador',
          authorImage:
            profilesMap[clip.publisherId]?.profileImage ||
            profilesMap[clip.publisherId]?.photoURL ||
            profilesMap[clip.publisherId]?.avatar ||
            clip.authorImage ||
            '',
          isUnseen: user ? !clip.viewedBy?.includes(user.uid) : true,
        }));

        const latestByUser: Record<string, StoryInfo> = {};
        storiesSnapshot.docs.forEach((d) => {
          const data = d.data();
          const uid = data.userId;
          if (uid && !latestByUser[uid]) latestByUser[uid] = { id: d.id, ...data } as StoryInfo;
        });

        let orderedClips = [...fetchedClips];
        if (targetClipId) {
          const targetIndex = orderedClips.findIndex((c) => c.id === targetClipId);
          if (targetIndex > 0) {
            const [target] = orderedClips.splice(targetIndex, 1);
            orderedClips.unshift(target);
          }
        } else {
          for (let i = orderedClips.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [orderedClips[i], orderedClips[j]] = [orderedClips[j], orderedClips[i]];
          }
        }

        let saved: string[] = [];
        let following: string[] = [];
        if (user) {
          try {
            const userSnap = await getDoc(doc(db, 'users', user.uid));
            if (userSnap.exists()) {
              const data = userSnap.data();
              saved = Array.isArray(data.savedClips) ? data.savedClips : [];
              following = Array.isArray(data.following) ? data.following : [];
            }
          } catch {}
        }

        const cachePayload: ClipFeedCache = {
          clips: orderedClips,
          stories: latestByUser,
          savedClipIds: saved,
          followingUserIds: following,
          createdAt: Date.now(),
          lastVisibleDoc: clipsSnapshot.docs[clipsSnapshot.docs.length - 1],
        };
        clipFeedMemoryCache.set(cacheKey, cachePayload);

        if (!cancelled) {
          setBaseClips(orderedClips);
          setStoriesByUser(latestByUser);
          setSavedClipIds(saved);
          setFollowingUserIds(following);
        }
      } catch (error) {
        console.error('Erro ao carregar cortes:', error);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    fetchFeed();
    return () => {
      cancelled = true;
    };
  }, [user, targetClipId]);

  // Carregamento Infinito (Pagination)
  const fetchMoreClips = useCallback(async () => {
    if (loadingMore || !lastVisible) return;
    setLoadingMore(true);
    try {
      const nextQuery = query(
        collection(db, 'clips'),
        orderBy('createdAt', 'desc'),
        startAfter(lastVisible),
        limit(15)
      );
      const snapshot = await getDocs(nextQuery);

      if (snapshot.empty) {
        setLastVisible(null);
        return;
      }

      setLastVisible(snapshot.docs[snapshot.docs.length - 1]);
      let newClips: ClipItem[] = snapshot.docs.map(
        (docSnap) => ({ id: docSnap.id, ...docSnap.data() } as ClipItem)
      );

      newClips = newClips.map((clip) => {
        const cachedProfile = profileMemoryCache.get(clip.publisherId);
        return {
          ...clip,
          authorName: cachedProfile?.name || clip.authorName || 'Utilizador',
          authorImage: cachedProfile?.profileImage || clip.authorImage || '',
          isUnseen: user ? !clip.viewedBy?.includes(user.uid) : true,
        };
      });

      for (let i = newClips.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [newClips[i], newClips[j]] = [newClips[j], newClips[i]];
      }

      setBaseClips((prev) => [...prev, ...newClips]);
    } catch (e) {
      console.error(e);
    } finally {
      setLoadingMore(false);
    }
  }, [lastVisible, loadingMore, user]);

  const clips = useMemo(
    () =>
      baseClips.map((clip, idx) => ({
        ...clip,
        uniqueKey: `${clip.id}_${idx}`,
      })),
    [baseClips]
  );

  // Observer e Gestão do Vídeo Ativo
  useEffect(() => {
    if (clips.length === 0 || !containerRef.current) return;

    const savedIndex = feedPositionMemory.get(feedCacheKey);
    if (typeof savedIndex === 'number' && savedIndex > 0) {
      requestAnimationFrame(() => {
        containerRef.current?.scrollTo({ top: savedIndex * window.innerHeight, behavior: 'auto' });
      });
    }

    const observerOptions = { root: containerRef.current, threshold: 0.6 };
    const handleIntersection: IntersectionObserverCallback = (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;

        const uniqueKey = entry.target.getAttribute('data-unique-key');
        const clipId = entry.target.getAttribute('data-clip-id');
        const indexStr = entry.target.getAttribute('data-index');

        if (indexStr !== null) {
          const newIndex = parseInt(indexStr, 10);

          if (activeClipIndexRef.current !== newIndex) {
            activeClipIndexRef.current = newIndex;
            setActiveClipIndex(newIndex);
            activeClipIdRef.current = clipId;
            feedPositionMemory.set(feedCacheKey, newIndex);

            if (newIndex >= clips.length - 4 && !loadingMore && lastVisible) {
              fetchMoreClips();
            }

            setIsPaused(false);
            const mediaElement = mediaRefs.current[uniqueKey || ''];
            if (mediaElement) {
              mediaElement.currentTime = 0;
              mediaElement.muted = !soundEnabled;
              safelyPlayMedia(mediaElement).catch(() => {
                setIsPaused(true);
              });
            }
            if (clipId) registerView(clipId);
          }
        }
      });
    };

    const observer = new IntersectionObserver(handleIntersection, observerOptions);
    document.querySelectorAll('.clip-item-container').forEach((node) => observer.observe(node));

    return () => observer.disconnect();
  }, [clips.length, fetchMoreClips, loadingMore, lastVisible, feedCacheKey, soundEnabled]);

  const registerView = useCallback(
    async (clipId: string) => {
      if (countedViewIds.current.has(clipId)) return;
      countedViewIds.current.add(clipId);

      let viewerId = user?.uid;
      if (!viewerId) {
        viewerId = localStorage.getItem('bazar_guest_id') ?? undefined;
        if (!viewerId) {
          viewerId = `guest_${Math.random().toString(36).slice(2, 10)}_${Date.now()}`;
          localStorage.setItem('bazar_guest_id', viewerId);
        }
      }

      const clipRef = doc(db, 'clips', clipId);
      const viewRef = doc(db, 'clips', clipId, 'views', viewerId);
      const dateKey = new Date().toISOString().slice(0, 10);

      try {
        const wasCounted = await runTransaction(db, async (transaction) => {
          const [clipSnap, viewSnap] = await Promise.all([
            transaction.get(clipRef),
            transaction.get(viewRef),
          ]);

          if (!clipSnap.exists()) return false;

          const clipData = clipSnap.data();
          const alreadyInArray =
            Array.isArray(clipData.viewedBy) && clipData.viewedBy.includes(viewerId);

          if (viewSnap.exists() || alreadyInArray) {
            if (!viewSnap.exists()) {
              transaction.set(viewRef, { timestamp: serverTimestamp(), isGuest: !user });
            }
            return false;
          }

          transaction.set(viewRef, { timestamp: serverTimestamp(), isGuest: !user });
          transaction.update(clipRef, {
            viewedBy: arrayUnion(viewerId),
            viewsCount: increment(1),
            [`analytics.viewsByDate.${dateKey}`]: increment(1),
          });

          return true;
        });

        if (wasCounted) {
          setBaseClips((prev) =>
            prev.map((clip) => {
              if (clip.id !== clipId) return clip;
              return {
                ...clip,
                viewedBy: Array.from(new Set([...(clip.viewedBy || []), viewerId!])),
                viewsCount: (clip.viewsCount || 0) + 1,
              };
            })
          );
        }
      } catch (error) {
        countedViewIds.current.delete(clipId);
        console.error('Erro ao registar visualização:', error);
      }
    },
    [user]
  );

  const registerCompletion = useCallback((clipId: string) => {
    if (countedCompletionIds.current.has(clipId)) return;
    countedCompletionIds.current.add(clipId);
    const now = new Date();
    const dateKey = now.toISOString().split('T')[0];
    updateDoc(doc(db, 'clips', clipId), {
      completionsCount: increment(1),
      [`analytics.completionsByDate.${dateKey}`]: increment(1),
    }).catch(() => {});
  }, []);

  const handlePublishStory = async () => {
    if (!user || !storyCaption.trim()) return;
    setUploadingStory(true);
    try {
      const newStoryData = {
        userId: user.uid,
        caption: storyCaption.trim(),
        userName: user.displayName || 'Utilizador',
        userImage: user.photoURL || '',
        createdAt: serverTimestamp(),
        viewedBy: [],
      };
      const docRef = await addDoc(collection(db, 'stories'), newStoryData);
      setStoriesByUser((prev) => ({
        ...prev,
        [user.uid]: { id: docRef.id, ...newStoryData, createdAt: Timestamp.now() } as StoryInfo,
      }));
      setStoryCaption('');
      setIsStoryModalOpen(false);
    } catch (error) {
      console.error('Erro ao publicar história:', error);
    } finally {
      setUploadingStory(false);
    }
  };

  const handleMediaTap = (uniqueKey: string) => {
    if (Date.now() < suppressMediaTapUntilRef.current) return;
    const media = mediaRefs.current[uniqueKey];
    if (!soundEnabled) setSoundEnabled(true);
    if (!hasInteracted) setHasInteracted(true);

    if (media) {
      if (media.paused) {
        safelyPlayMedia(media).then((success) => {
          if (success) setIsPaused(false);
        });
      } else {
        safelyPauseMedia(media);
        setIsPaused(true);
      }
    } else {
      setIsPaused(!isPaused);
    }
  };

  const goToProfile = (e: React.MouseEvent, publisherId: string) => {
    e.preventDefault();
    e.stopPropagation();
    if (publisherId) navigate(`/profile/${publisherId}`);
  };

  const handleAvatarClick = async (e: React.MouseEvent, publisherId: string) => {
    e.preventDefault();
    e.stopPropagation();
    if (!publisherId) return;
    const story = storiesByUser[publisherId];
    const alreadySeen = story && user ? (story.viewedBy || []).includes(user.uid) : !story;
    if (story && !alreadySeen) {
      setActiveStoryView(story);
      if (user) {
        try {
          await updateDoc(doc(db, 'stories', story.id), { viewedBy: arrayUnion(user.uid) });
          setStoriesByUser((prev) => ({
            ...prev,
            [publisherId]: { ...story, viewedBy: [...(story.viewedBy || []), user.uid] },
          }));
        } catch (err) {}
      }
    } else {
      navigate(`/profile/${publisherId}`);
    }
  };

  const handleFollowUser = async (publisherId: string, e?: React.MouseEvent) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    if (!user) return alert('Precisas de estar autenticado para seguir.');

    const isFollowing = followingUserIds.includes(publisherId);

    if (isFollowing) {
      setFollowingUserIds((prev) => prev.filter((id) => id !== publisherId));
      setBaseClips((prev) =>
        prev.map((c) =>
          c.publisherId === publisherId
            ? { ...c, authorFollowersCount: Math.max(0, (c.authorFollowersCount || 0) - 1) }
            : c
        )
      );
    } else {
      setFollowingUserIds((prev) => [...prev, publisherId]);
      setBaseClips((prev) =>
        prev.map((c) =>
          c.publisherId === publisherId
            ? { ...c, authorFollowersCount: (c.authorFollowersCount || 0) + 1 }
            : c
        )
      );
    }

    try {
      await toggleFollowUser(user.uid, publisherId, isFollowing);
      if (!isFollowing) {
        await triggerSocialNotification(
          publisherId,
          'follow',
          user.uid,
          user.displayName || 'Utilizador',
          user.photoURL || ''
        );
      }
    } catch (err) {
      console.error('Erro ao sincronizar follow:', err);
    }
  };

  const handleLike = async (clip: ClipItem) => {
    if (!user) return alert('Precisas de estar autenticado.');
    const userLiked = clip.likedBy?.includes(user.uid);
    const clipRef = doc(db, 'clips', clip.id);
    const likeSubRef = doc(db, 'clips', clip.id, 'likes', user.uid);

    try {
      if (userLiked) {
        setBaseClips((prev) =>
          prev.map((c) =>
            c.id === clip.id ? { ...c, likedBy: c.likedBy?.filter((id) => id !== user.uid) } : c
          )
        );
        await updateDoc(clipRef, { likedBy: arrayRemove(user.uid) });
        await deleteDoc(likeSubRef).catch(() => {});
      } else {
        setBaseClips((prev) =>
          prev.map((c) =>
            c.id === clip.id ? { ...c, likedBy: [...(c.likedBy || []), user.uid] } : c
          )
        );
        await updateDoc(clipRef, { likedBy: arrayUnion(user.uid) });
        await setDoc(likeSubRef, { userId: user.uid, createdAt: serverTimestamp() }).catch(() => {});

        if (clip.publisherId !== user.uid) {
          await triggerSocialNotification(
            clip.publisherId,
            'clip_like',
            user.uid,
            user.displayName || 'Utilizador',
            user.photoURL || '',
            { clipId: clip.id }
          );
        }
      }
    } catch (err) {
      console.error('Erro no like:', err);
    }
  };

  const handleSaveClip = async (clip: ClipItem) => {
    if (!user) return alert('Precisas de estar autenticado.');
    const isSaved = savedClipIds.includes(clip.id);
    const userRef = doc(db, 'users', user.uid);
    const clipRef = doc(db, 'clips', clip.id);
    const userSaveRef = doc(db, 'users', user.uid, 'savedClips', clip.id);

    try {
      if (isSaved) {
        setSavedClipIds((prev) => prev.filter((id) => id !== clip.id));
        await updateDoc(userRef, { savedClips: arrayRemove(clip.id) });
        await updateDoc(clipRef, { savedBy: arrayRemove(user.uid) });
        await deleteDoc(userSaveRef).catch(() => {});
      } else {
        setSavedClipIds((prev) => [...prev, clip.id]);
        await updateDoc(userRef, { savedClips: arrayUnion(clip.id) });
        await updateDoc(clipRef, { savedBy: arrayUnion(user.uid) });
        await setDoc(userSaveRef, { timestamp: serverTimestamp() }).catch(() => {});
      }
    } catch (err) {}
  };

  const copyClipLink = async (clip: ClipItem, feedback: string = 'Link copiado!') => {
    const shareUrl = `${window.location.origin}/clips?clip=${clip.id}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      showShareToast(feedback);
    } catch (err) {
      showShareToast('Não foi possível copiar o link.');
    }
  };

  const handleNativeShare = async (clip: ClipItem) => {
    const shareUrl = `${window.location.origin}/clips?clip=${clip.id}`;
    const shareData = {
      title: `${clip.title} — Bazar Social`,
      text: `Vê este corte: ${clip.title}`,
      url: shareUrl,
    };
    try {
      if (navigator.share) await navigator.share(shareData);
      else copyClipLink(clip);
    } catch (err) {}
  };

  const handleDownloadWithBumper = async (clip: ClipItem) => {
    if (!clip.videoUrl) return showShareToast('Vídeo indisponível para download.');
    try {
      setIsDownloading(true);
      setDownloadProgress(10);
      showShareToast('A gerar vídeo com vinheta Bazar Social...');

      await downloadVideoWithBumper({
        videoUrl: clip.videoUrl,
        authorName: clip.authorName || 'Membro Bazar',
        title: clip.title || 'Corte Bazar Social',
        onProgress: (progress) => setDownloadProgress(progress),
      });

      showShareToast('Download concluído com sucesso!');
    } catch (err) {
      console.error('Erro no download FFmpeg:', err);
      showShareToast('Erro ao processar vinheta. A descarregar original...');
      window.open(clip.videoUrl, '_blank');
    } finally {
      setIsDownloading(false);
      setDownloadProgress(0);
      setShareTargetClip(null);
    }
  };

  const startPhotoDrag = (clientX: number, clientY: number, clipId: string) => {
    touchStartXRef.current = clientX;
    touchStartYRef.current = clientY;
    touchDeltaXRef.current = 0;
    photoDragAxisRef.current = null;
    draggingClipIdRef.current = clipId;
  };

  const movePhotoDrag = (clientX: number, clientY: number, clip: ClipItem) => {
    if (draggingClipIdRef.current !== clip.id) return;
    const total = clip.imageUrls?.length || 1;
    if (total <= 1) return;

    const dx = clientX - touchStartXRef.current;
    const dy = clientY - touchStartYRef.current;

    if (Math.abs(dx) > 6 || Math.abs(dy) > 6) {
      cancelHoldTimer();
    }

    if (!photoDragAxisRef.current) {
      if (Math.abs(dx) > Math.abs(dy) && Math.abs(dx) > 6) {
        photoDragAxisRef.current = 'horizontal';
      } else if (Math.abs(dy) > Math.abs(dx) && Math.abs(dy) > 6) {
        photoDragAxisRef.current = 'vertical';
      } else {
        return;
      }
    }

    if (photoDragAxisRef.current !== 'horizontal') return;

    touchDeltaXRef.current = dx;
    setDragState({ clipId: clip.id, offsetPx: dx });
  };

  const endPhotoDrag = (clip: ClipItem) => {
    if (draggingClipIdRef.current !== clip.id) {
      draggingClipIdRef.current = null;
      photoDragAxisRef.current = null;
      setDragState(null);
      return;
    }
    const wasHorizontal = photoDragAxisRef.current === 'horizontal';
    const total = clip.imageUrls?.length || 1;
    const current = photoIndexes[clip.id] || 0;
    const delta = touchDeltaXRef.current;
    if (wasHorizontal && Math.abs(delta) > 8) {
      suppressMediaTapUntilRef.current = Date.now() + 250;
      let next = current;
      if (delta <= -SWIPE_THRESHOLD_PX && current < total - 1) next = current + 1;
      else if (delta >= SWIPE_THRESHOLD_PX && current > 0) next = current - 1;
      if (next !== current) setPhotoIndexes((prev) => ({ ...prev, [clip.id]: next }));
    }
    draggingClipIdRef.current = null;
    photoDragAxisRef.current = null;
    touchDeltaXRef.current = 0;
    setDragState(null);
  };

  const handlePhotoTouchStart = (e: React.TouchEvent, clipId: string) => {
    if (e.touches.length !== 1) return;
    startPhotoDrag(e.touches[0].clientX, e.touches[0].clientY, clipId);
  };

  const handlePhotoTouchMove = (e: React.TouchEvent, clip: ClipItem) => {
    if (e.touches.length !== 1) return;
    movePhotoDrag(e.touches[0].clientX, e.touches[0].clientY, clip);
  };

  const handlePhotoTouchEnd = (clip: ClipItem) => {
    endPhotoDrag(clip);
  };

  const handlePhotoMouseDown = (e: React.MouseEvent, clipId: string) => {
    if (e.button !== 0) return;
    startPhotoDrag(e.clientX, e.clientY, clipId);
  };

  const handlePhotoMouseMove = (e: React.MouseEvent, clip: ClipItem) => {
    if (draggingClipIdRef.current !== clip.id) return;
    movePhotoDrag(e.clientX, e.clientY, clip);
  };

  const handlePhotoMouseUp = (clip: ClipItem) => {
    if (draggingClipIdRef.current !== clip.id) return;
    endPhotoDrag(clip);
  };

  // Suporte nativo para gesto horizontal com 2 dedos no trackpad (Mac/Windows)
  const handlePhotoWheel = (e: React.WheelEvent, clip: ClipItem) => {
    const total = clip.imageUrls?.length || 1;
    if (total <= 1) return;
    if (Math.abs(e.deltaX) <= Math.abs(e.deltaY) || Math.abs(e.deltaX) < 3) return;

    const now = Date.now();
    if (now - wheelLastTriggerRef.current < 340) return;

    wheelAccumXRef.current += e.deltaX;
    if (wheelResetTimerRef.current) clearTimeout(wheelResetTimerRef.current);
    wheelResetTimerRef.current = setTimeout(() => {
      wheelAccumXRef.current = 0;
    }, 180);

    if (Math.abs(wheelAccumXRef.current) >= 35) {
      const direction = wheelAccumXRef.current > 0 ? 1 : -1;
      wheelAccumXRef.current = 0;
      wheelLastTriggerRef.current = now;
      setPhotoIndexes((prev) => {
        const current = prev[clip.id] || 0;
        const next = Math.max(0, Math.min(total - 1, current + direction));
        return { ...prev, [clip.id]: next };
      });
    }
  };

  const stepPhotoSlide = (e: React.MouseEvent, clipId: string, total: number, delta: number) => {
    e.stopPropagation();
    setPhotoIndexes((prev) => {
      const current = prev[clipId] || 0;
      const next = Math.max(0, Math.min(total - 1, current + delta));
      return { ...prev, [clipId]: next };
    });
  };

  // Navegação por teclado no computador (Setas Cima/Baixo para vídeos, Esquerda/Direita para slides de fotos)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || (e.target as HTMLElement | null)?.isContentEditable) return;
      if (openCommentsForClipId || selectedAudioClip || isImmersivePublishOpen || isStoryModalOpen || activeStoryView || shareTargetClip) return;

      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        const container = containerRef.current;
        if (!container || clips.length === 0) return;
        e.preventDefault();
        const delta = e.key === 'ArrowDown' ? 1 : -1;
        const nextIndex = Math.max(0, Math.min(clips.length - 1, activeClipIndexRef.current + delta));
        container.scrollTo({ top: nextIndex * container.clientHeight, behavior: 'smooth' });
      } else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        const activeClip = clips[activeClipIndexRef.current];
        const total = activeClip?.imageUrls?.length || 0;
        if (!activeClip || total <= 1) return;
        e.preventDefault();
        const delta = e.key === 'ArrowRight' ? 1 : -1;
        setPhotoIndexes((prev) => {
          const current = prev[activeClip.id] || 0;
          const next = Math.max(0, Math.min(total - 1, current + delta));
          return { ...prev, [activeClip.id]: next };
        });
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [clips, openCommentsForClipId, selectedAudioClip, isImmersivePublishOpen, isStoryModalOpen, activeStoryView, shareTargetClip]);

  if (loading) {
    return (
      <div className="fixed inset-0 z-40 bg-zinc-950 flex flex-col items-center justify-center text-white">
        <div className="w-10 h-10 border-4 border-red-600 border-t-transparent rounded-full animate-spin" />
        <span className="mt-3 text-xs font-bold text-zinc-400">A carregar Bazar Social...</span>
      </div>
    );
  }

  if (baseClips.length === 0) {
    return (
      <div className="fixed inset-0 z-40 bg-zinc-950 text-white flex flex-col items-center justify-center p-6 text-center">
        <Sparkles size={40} className="text-red-500 mb-3 animate-pulse" />
        <h2 className="text-lg font-black mb-2">Sem cortes disponíveis</h2>
        <button
          onClick={(e) => goToProfile(e, user?.uid || '')}
          className="bg-red-600 text-white font-bold text-xs px-5 py-3 rounded-xl mt-3"
        >
          Ir Para O Meu Perfil
        </button>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className="fixed inset-0 z-40 w-screen h-[100dvh] overflow-y-scroll overscroll-y-contain snap-y snap-mandatory bg-black text-white scrollbar-none select-none"
      style={{
        WebkitOverflowScrolling: 'touch',
        paddingTop: 'env(safe-area-inset-top)',
        paddingBottom: 'env(safe-area-inset-bottom)',
      }}
    >
      {clips.map((clip, idx) => {
        const isLiked = user ? clip.likedBy?.includes(user.uid) : false;
        const isSaved = savedClipIds.includes(clip.id);
        const isOwnAccount = user?.uid === clip.publisherId;
        const isFollowing = followingUserIds.includes(clip.publisherId);
        const story = storiesByUser[clip.publisherId];
        const hasUnseenStory = story && (!user || !(story.viewedBy || []).includes(user.uid));

        const distance = Math.abs(activeClipIndex - idx);
        const isActive = distance === 0;
        const isRendered = distance <= 3;
        const shouldLoadMedia = distance <= 3;

        const playbackPolicy = getPlaybackPolicy(
          isActive ? 'active' : 'nearby',
          isActive,
          soundEnabled
        );
        const isBuffering = bufferingClips[clip.id] || false;

        if (!isRendered) {
          return (
            <div
              key={clip.uniqueKey}
              data-unique-key={clip.uniqueKey}
              data-clip-id={clip.id}
              data-index={idx}
              className="clip-item-container h-[100dvh] w-full snap-start bg-zinc-950"
            />
          );
        }

        const hasPhotos = clip.imageUrls && clip.imageUrls.length > 0;
        const totalPhotos = clip.imageUrls?.length || 0;
        const currentPhotoIdx = photoIndexes[clip.id] || 0;
        const activePhotoUrl = hasPhotos ? clip.imageUrls![currentPhotoIdx] : '';
        const isDraggingThisClip = dragState?.clipId === clip.id;
        const dragOffsetPx = isDraggingThisClip ? dragState!.offsetPx : 0;
        const isAudioTrackPresent = Boolean(clip.audioTrackUrl);

        return (
          <div
            key={clip.uniqueKey}
            data-unique-key={clip.uniqueKey}
            data-clip-id={clip.id}
            data-index={idx}
            className="clip-item-container h-[100dvh] w-full snap-start snap-always relative flex items-center justify-center bg-zinc-950 overflow-hidden"
            onTouchStart={handleTouchStartOrMouseDown}
            onTouchMove={cancelHoldTimer}
            onTouchEnd={handleTouchEndOrMouseUp}
            onTouchCancel={handleTouchEndOrMouseUp}
            onMouseDown={handleTouchStartOrMouseDown}
            onMouseUp={handleTouchEndOrMouseUp}
          >
            {!shouldLoadMedia ? (
              <div className="absolute inset-0 w-full h-full bg-zinc-950 overflow-hidden">
                <div
                  className="absolute inset-0 bg-cover bg-center opacity-30 blur-2xl scale-110 pointer-events-none"
                  style={{
                    backgroundImage: `url(${
                      clip.coverUrl || clip.imageUrls?.[0] || clip.authorImage || ''
                    })`,
                  }}
                />
              </div>
            ) : clip.isTextPost ? (
              <div
                className={`absolute inset-0 w-full h-full flex items-center justify-center p-8 ${
                  clip.bgColor || 'bg-gradient-to-br from-red-600 to-black'
                } cursor-pointer`}
                onClick={() => handleMediaTap(clip.uniqueKey!)}
              >
                <p className="text-white text-xl sm:text-2xl font-black text-center leading-relaxed drop-shadow-md">
                  {clip.description}
                </p>
              </div>
            ) : (
              <div
                className="absolute inset-0 w-full h-full"
                onClick={() => handleMediaTap(clip.uniqueKey!)}
              >
                {hasPhotos ? (
                  <div className="absolute inset-0 w-full h-full bg-zinc-950 overflow-hidden">
                    {isAudioTrackPresent && (
                      <audio
                        ref={(el) => {
                          mediaRefs.current[clip.uniqueKey!] = el;
                        }}
                        src={clip.audioTrackUrl}
                        loop
                        preload={isActive ? 'auto' : 'metadata'}
                        muted={!soundEnabled || !isActive}
                      />
                    )}
                    <div
                      className="absolute inset-0 bg-cover bg-center opacity-30 filter blur-xl scale-110 pointer-events-none transition-[background-image] duration-500"
                      style={{ backgroundImage: `url(${activePhotoUrl})` }}
                    />
                    <div
                      className={`absolute inset-x-0 bottom-0 flex items-center overflow-hidden touch-pan-y ${totalPhotos > 1 ? 'cursor-grab active:cursor-grabbing' : ''}`}
                      style={{ top: `${PHOTO_TOP_OFFSET_PX}px` }}
                      onTouchStart={(e) => handlePhotoTouchStart(e, clip.id)}
                      onTouchMove={(e) => handlePhotoTouchMove(e, clip)}
                      onTouchEnd={() => handlePhotoTouchEnd(clip)}
                      onTouchCancel={() => handlePhotoTouchEnd(clip)}
                      onMouseDown={(e) => handlePhotoMouseDown(e, clip.id)}
                      onMouseMove={(e) => handlePhotoMouseMove(e, clip)}
                      onMouseUp={() => handlePhotoMouseUp(clip)}
                      onMouseLeave={() => handlePhotoMouseUp(clip)}
                      onWheel={(e) => handlePhotoWheel(e, clip)}
                    >
                      <div
                        className={`flex h-full w-full ${
                          isDraggingThisClip ? '' : 'transition-transform duration-300 ease-out'
                        }`}
                        style={{
                          transform: `translateX(calc(-${currentPhotoIdx * 100}% + ${dragOffsetPx}px))`,
                        }}
                      >
                        {clip.imageUrls!.map((url, pIdx) => (
                          <div
                            key={pIdx}
                            className="w-full h-full flex-shrink-0 flex items-center justify-center px-2"
                          >
                            <img
                              src={url}
                              alt=""
                              className="max-h-full w-full object-contain select-none pointer-events-none"
                              draggable={false}
                            />
                          </div>
                        ))}
                      </div>
                    </div>
                    {totalPhotos > 1 && !isImmersiveMode && (
                      <>
                        {currentPhotoIdx > 0 && (
                          <button
                            type="button"
                            aria-label="Foto anterior"
                            onClick={(e) => stepPhotoSlide(e, clip.id, totalPhotos, -1)}
                            className="hidden sm:flex absolute left-4 top-1/2 -translate-y-1/2 z-30 w-10 h-10 rounded-full bg-black/45 hover:bg-black/75 border border-white/15 backdrop-blur-md text-white items-center justify-center transition-all cursor-pointer active:scale-90"
                          >
                            <ChevronLeft size={22} />
                          </button>
                        )}
                        {currentPhotoIdx < totalPhotos - 1 && (
                          <button
                            type="button"
                            aria-label="Próxima foto"
                            onClick={(e) => stepPhotoSlide(e, clip.id, totalPhotos, 1)}
                            className="hidden sm:flex absolute right-20 top-1/2 -translate-y-1/2 z-30 w-10 h-10 rounded-full bg-black/45 hover:bg-black/75 border border-white/15 backdrop-blur-md text-white items-center justify-center transition-all cursor-pointer active:scale-90"
                          >
                            <ChevronRight size={22} />
                          </button>
                        )}
                        <div className="absolute bottom-32 inset-x-0 flex justify-center items-center gap-1.5 z-30">
                          {clip.imageUrls!.map((_, pIdx) => (
                            <button
                              key={pIdx}
                              type="button"
                              aria-label={`Slide ${pIdx + 1}`}
                              onClick={(e) => {
                                e.stopPropagation();
                                setPhotoIndexes((prev) => ({ ...prev, [clip.id]: pIdx }));
                              }}
                              className={`h-1.5 rounded-full transition-all cursor-pointer ${
                                currentPhotoIdx === pIdx ? 'w-6 bg-red-500' : 'w-1.5 bg-white/40 hover:bg-white/70'
                              }`}
                            />
                          ))}
                        </div>
                      </>
                    )}
                  </div>
                ) : (
                  <div className="absolute inset-0 w-full h-full bg-zinc-950 overflow-hidden">
                    {/* Capa de fundo mantida durante o carregamento (Evita ecrã preto) */}
                    <div
                      className="absolute inset-0 bg-cover bg-center opacity-40 blur-2xl scale-110 pointer-events-none transition-opacity duration-500"
                      style={{
                        backgroundImage: `url(${
                          clip.coverUrl || clip.imageUrls?.[0] || clip.authorImage || ''
                        })`,
                      }}
                    />

                    <video
                      ref={(el) => {
                        mediaRefs.current[clip.uniqueKey!] = el;
                      }}
                      src={`${clip.videoUrl}#t=0.001`}
                      poster={clip.coverUrl || clip.imageUrls?.[0] || ''}
                      className="h-full w-full object-cover sm:object-contain absolute inset-0 cursor-pointer z-10"
                      loop
                      playsInline
                      preload={isActive ? 'auto' : 'metadata'}
                      muted={!soundEnabled || !isActive || playbackPolicy.muted}
                      onWaiting={() => setBufferingClips((prev) => ({ ...prev, [clip.id]: true }))}
                      onPlaying={() => setBufferingClips((prev) => ({ ...prev, [clip.id]: false }))}
                      onCanPlay={() => setBufferingClips((prev) => ({ ...prev, [clip.id]: false }))}
                      onEnded={() => registerCompletion(clip.id)}
                    />

                    {/* Loader de Buffering TikTok Style */}
                    {isBuffering && isActive && (
                      <div className="absolute inset-0 flex items-center justify-center z-20 bg-black/20 pointer-events-none">
                        <Loader2 size={36} className="text-red-500 animate-spin drop-shadow-lg" />
                      </div>
                    )}
                  </div>
                )}

                {isActive && isPaused && !isImmersiveMode && !isBuffering && (
                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-30">
                    <div className="bg-black/40 p-5 rounded-full backdrop-blur-md animate-fade-in shadow-2xl border border-white/10">
                      <Play size={50} className="text-white opacity-90 ml-2" fill="white" />
                    </div>
                  </div>
                )}
                <div className="absolute inset-0 bg-gradient-to-b from-black/25 via-transparent to-black/90 pointer-events-none z-20" />
              </div>
            )}

            {shouldLoadMedia && !isImmersiveMode && (
              <>
                <div className="absolute bottom-[calc(env(safe-area-inset-bottom)+5.5rem)] left-4 right-20 z-50 space-y-2 pointer-events-auto">
                  <div className="flex items-center gap-2 w-fit">
                    <div
                      onClick={(e) => handleAvatarClick(e, clip.publisherId)}
                      className="relative cursor-pointer z-50 pointer-events-auto"
                    >
                      <div
                        className={`w-10 h-10 rounded-full overflow-hidden bg-zinc-800 shadow-md ${
                          hasUnseenStory ? 'ring-2 ring-red-500' : 'border border-white/20'
                        }`}
                      >
                        {clip.authorImage ? (
                          <img
                            src={clip.authorImage}
                            alt={clip.authorName}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center font-bold text-white bg-zinc-800 text-sm">
                            {clip.authorName ? clip.authorName.charAt(0).toUpperCase() : '?'}
                          </div>
                        )}
                      </div>

                      {isOwnAccount ? (
                        <button
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            setIsStoryModalOpen(true);
                          }}
                          className="absolute -bottom-1 -right-1 bg-blue-600 text-white rounded-full p-0.5 shadow-md border border-black/50 pointer-events-auto"
                        >
                          <Plus size={10} strokeWidth={3} />
                        </button>
                      ) : (
                        !isFollowing && (
                          <button
                            onClick={(e) => handleFollowUser(clip.publisherId, e)}
                            className="absolute -bottom-1 -right-1 bg-white text-black rounded-full p-0.5 shadow-md border border-black/20 hover:scale-110 transition-transform pointer-events-auto"
                          >
                            <Plus size={10} strokeWidth={3} />
                          </button>
                        )
                      )}
                    </div>

                    <div
                      onClick={(e) => goToProfile(e, clip.publisherId)}
                      className="cursor-pointer py-1 z-50 pointer-events-auto"
                    >
                      <div className="flex items-center gap-1">
                        <span className="font-bold text-[15px] drop-shadow-md hover:underline">
                          {clip.authorName || 'Utilizador'}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-1 pr-2 pointer-events-auto">
                    <h2 className="font-bold text-sm text-white drop-shadow-md">{clip.title}</h2>
                    <p className="text-[13px] text-zinc-300 drop-shadow-md line-clamp-2">
                      {clip.description}
                    </p>
                  </div>
                </div>

                <div className="absolute right-3 bottom-[calc(env(safe-area-inset-bottom)+6.5rem)] z-40 flex flex-col items-center gap-4 pointer-events-auto">
                  <button
                    onClick={() => handleLike(clip)}
                    className="flex flex-col items-center gap-1 group"
                  >
                    <div className="p-2.5 rounded-full bg-black/40 backdrop-blur-md text-white shadow-lg transition-transform hover:scale-110">
                      <Heart size={26} className={isLiked ? 'fill-red-500 text-red-500' : ''} />
                    </div>
                    <span className="text-[12px] font-bold drop-shadow-md">
                      {clip.likedBy?.length || 0}
                    </span>
                  </button>

                  <button
                    onClick={() => setOpenCommentsForClipId(clip.id)}
                    className="flex flex-col items-center gap-1 group"
                  >
                    <div className="p-2.5 rounded-full bg-black/40 backdrop-blur-md text-white shadow-lg transition-transform hover:scale-110">
                      <MessageCircle size={26} />
                    </div>
                    <span className="text-[12px] font-bold drop-shadow-md">
                      {clip.commentsCount || 0}
                    </span>
                  </button>

                  <button
                    onClick={() => handleSaveClip(clip)}
                    className="flex flex-col items-center gap-1 group"
                  >
                    <div className="p-2.5 rounded-full bg-black/40 backdrop-blur-md text-white shadow-lg transition-transform hover:scale-110">
                      <Bookmark size={24} className={isSaved ? 'fill-white' : ''} />
                    </div>
                    <span className="text-[12px] font-bold drop-shadow-md">
                      {clip.savedBy?.length || 0}
                    </span>
                  </button>

                  <button
                    onClick={() => setShareTargetClip(clip)}
                    className="flex flex-col items-center gap-1 group"
                  >
                    <div className="p-2.5 rounded-full bg-black/40 backdrop-blur-md text-white shadow-lg transition-transform hover:scale-110">
                      <Share2 size={24} />
                    </div>
                    <span className="text-[12px] font-bold drop-shadow-md">Partilhar</span>
                  </button>

                  <button
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      setSelectedAudioClip(clip);
                    }}
                    className="relative w-11 h-11 rounded-full bg-gradient-to-tr from-zinc-900 via-zinc-800 to-black p-1 border border-zinc-700 shadow-xl flex items-center justify-center animate-spin duration-[4000ms] active:scale-90 transition-transform mt-2 cursor-pointer"
                  >
                    <div className="w-full h-full rounded-full border border-dashed border-zinc-600 flex items-center justify-center bg-zinc-950">
                      <Music size={14} className="text-red-500" />
                    </div>
                    <div className="absolute w-3.5 h-3.5 rounded-full bg-red-600 border border-white" />
                  </button>
                </div>
              </>
            )}
          </div>
        );
      })}

      {loadingMore && (
        <div className="fixed bottom-20 left-1/2 -translate-x-1/2 z-[300]">
          <Loader2 size={24} className="text-white animate-spin drop-shadow-lg" />
        </div>
      )}

      <AudioDetailsModal
        isOpen={!!selectedAudioClip}
        onClose={() => setSelectedAudioClip(null)}
        audioInfo={{
          title: selectedAudioClip?.title || 'Música Comercial / Original',
          artist: selectedAudioClip?.authorName || 'Membro Bazar',
          url: selectedAudioClip?.audioTrackUrl || selectedAudioClip?.videoUrl,
          coverUrl: selectedAudioClip?.imageUrls?.[0] || selectedAudioClip?.authorImage,
        }}
        isDay={isDay}
        onUseSound={(audioUrl: string, audioTitle: string) => {
          setSelectedAudioClip(null);
          setSelectedSoundToPublish({ url: audioUrl, title: audioTitle });
          setIsImmersivePublishOpen(true);
        }}
      />

      <ImmersivePublishModal
        isOpen={isImmersivePublishOpen}
        onClose={() => {
          setIsImmersivePublishOpen(false);
          setSelectedSoundToPublish(null);
        }}
        currentUser={user}
        onShowToast={showShareToast}
        initialAudioUrl={selectedSoundToPublish?.url}
        initialAudioName={selectedSoundToPublish?.title}
        initialStep="photos-details"
      />

      <ClipShareModal
        isOpen={!!shareTargetClip}
        onClose={() => setShareTargetClip(null)}
        clip={shareTargetClip}
        onDownload={handleDownloadWithBumper}
        isDownloading={isDownloading}
        downloadProgress={downloadProgress}
        onCopyLink={(c) => copyClipLink(c)}
        onNativeShare={(c) => handleNativeShare(c)}
      />

      {openCommentsForClipId && (
        <CommentsPanel
          clipId={openCommentsForClipId}
          initialCommentsCount={
            baseClips.find((c) => c.id === openCommentsForClipId)?.commentsCount || 0
          }
          onClose={() => setOpenCommentsForClipId(null)}
          onCommentsCountChange={(id: string, newCount: number) =>
            setBaseClips((prev) =>
              prev.map((c) => (c.id === id ? { ...c, commentsCount: newCount } : c))
            )
          }
        />
      )}

      {shareToast && (
        <div className="fixed bottom-24 left-1/2 -translate-x-1/2 z-[500] bg-white text-black px-5 py-2.5 rounded-full shadow-2xl flex items-center gap-2 text-xs font-bold max-w-[85vw] text-center">
          <CheckCircle2 size={15} className="text-green-600 shrink-0" />
          <span className="truncate">{shareToast}</span>
        </div>
      )}

      {isStoryModalOpen && (
        <div
          className="fixed inset-0 z-[120] bg-black/80 backdrop-blur-md flex items-center justify-center p-4 pointer-events-auto"
          onClick={() => setIsStoryModalOpen(false)}
        >
          <div
            className="bg-zinc-900 border border-zinc-800 w-full max-w-sm rounded-2xl p-5 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
              <div className="flex items-center gap-2">
                <Camera size={18} className="text-red-500" />
                <h3 className="font-black text-sm text-white">Criar Nova História</h3>
              </div>
              <button
                onClick={() => setIsStoryModalOpen(false)}
                className="text-zinc-400 hover:text-white"
              >
                <X size={18} />
              </button>
            </div>
            <textarea
              value={storyCaption}
              onChange={(e) => setStoryCaption(e.target.value)}
              placeholder="O que está a acontecer agora?"
              className="w-full bg-zinc-800 border border-zinc-700 rounded-xl p-3 text-xs text-white outline-none focus:border-red-600 h-24 resize-none"
            />
            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setIsStoryModalOpen(false)}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-zinc-800 text-zinc-400 hover:text-white"
              >
                Cancelar
              </button>
              <button
                onClick={handlePublishStory}
                disabled={uploadingStory || !storyCaption.trim()}
                className="px-5 py-2 rounded-xl text-xs font-bold bg-red-600 hover:bg-red-700 text-white disabled:bg-zinc-800 flex items-center gap-2"
              >
                {uploadingStory && <Loader2 size={12} className="animate-spin" />} Publicar Story
              </button>
            </div>
          </div>
        </div>
      )}

      {activeStoryView && (
        <div
          className="fixed inset-0 z-[130] bg-black flex items-center justify-center pointer-events-auto"
          onClick={() => setActiveStoryView(null)}
        >
          <div className="w-full max-w-sm h-[80vh] bg-gradient-to-br from-zinc-900 to-black rounded-2xl border border-zinc-800 flex flex-col p-6 relative">
            <button
              onClick={() => setActiveStoryView(null)}
              className="absolute top-4 right-4 text-white/80 hover:text-white"
            >
              <X size={22} />
            </button>
            <div className="flex-1 flex items-center justify-center">
              <p className="text-white text-lg font-bold text-center leading-relaxed">
                {activeStoryView.caption}
              </p>
            </div>
            <button
              onClick={(e) => {
                setActiveStoryView(null);
                goToProfile(e, activeStoryView.userId);
              }}
              className="mt-4 bg-red-600 hover:bg-red-700 text-white font-bold text-xs py-3 rounded-xl"
            >
              Ver Perfil
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default ClipFeed;