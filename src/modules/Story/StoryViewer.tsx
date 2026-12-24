// ============================================================================
// StoryViewer.tsx — Bazar Social Stories 2.0 (100dvh + Áudio + Swipe + 24h + Views)
// ============================================================================
import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { X, Eye, Trash2, Volume2, VolumeX, Send, Clock, MessageCircle, Music } from 'lucide-react';
import { db } from '../../shared/services/firebase';
import { doc, getDoc, updateDoc, arrayUnion, deleteDoc } from 'firebase/firestore';
import { triggerSocialNotification } from '../../shared/services/NotificationService';
import { useModalBackHandler } from '../../shared/hook/useModalBackHandler';

export interface StoryItem {
  id: string;
  userId: string;
  userName: string;
  userAvatar: string;
  mediaUrl?: string;
  mediaType: 'image' | 'video' | 'text';
  caption?: string;
  textContent?: string;
  bgColor?: string;
  rotation?: number;
  filter?: 'none' | 'grayscale' | 'sepia' | 'contrast';
  audioTrackUrl?: string | null;
  audioTitle?: string | null;
  audioArtist?: string | null;
  viewedBy?: string[];
  reactions?: { userId: string; emoji: string }[] | Record<string, unknown>;
  comments?: { userId: string; userName: string; text: string; createdAt: any }[];
  createdAt?: any;
  createdAtMs?: number;
  createdAtFormatted?: string;
  expiresAt?: any;
  expiresAtMs?: number;
  expiresAtFormatted?: string;
}

interface StoryViewerProps {
  stories: StoryItem[];
  initialIndex?: number;
  currentUserId?: string;
  currentUserName?: string;
  onClose: () => void;
  onShowToast?: (msg: string) => void;
  isOwner?: boolean;
  isDay?: boolean;
}

interface ViewerProfile {
  id: string;
  name: string;
  avatar?: string;
}

const QUICK_EMOJIS = ['❤️', '🔥', '👏', '😂', '😮'];
const DAY_MS = 24 * 60 * 60 * 1000;

function resolveTimestampMs(value: any): number | null {
  if (!value) return null;
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (value instanceof Date) return value.getTime();
  if (typeof value?.toMillis === 'function') return value.toMillis();
  if (typeof value?.toDate === 'function') return value.toDate().getTime();
  const parsed = new Date(value).getTime();
  return Number.isNaN(parsed) ? null : parsed;
}

export function isStoryActive24h(story: StoryItem, now = Date.now()): boolean {
  const expMs = story.expiresAtMs || resolveTimestampMs(story.expiresAt);
  if (expMs) return expMs > now;
  const createdMs = story.createdAtMs || resolveTimestampMs(story.createdAt);
  if (createdMs) return now - createdMs < DAY_MS;
  return true;
}

function formatStoryTimeMeta(story: StoryItem): string {
  const now = Date.now();
  const createdMs = story.createdAtMs || resolveTimestampMs(story.createdAt);
  const expMs =
    story.expiresAtMs || resolveTimestampMs(story.expiresAt) || (createdMs ? createdMs + DAY_MS : null);

  if (!createdMs && !expMs) return story.createdAtFormatted || 'Ativo 24h';

  const ageHours = createdMs ? Math.max(0, Math.floor((now - createdMs) / 3_600_000)) : 0;
  const ageMins = createdMs ? Math.max(1, Math.floor((now - createdMs) / 60_000)) : 1;
  const ageLabel = ageHours >= 1 ? `há ${ageHours}h` : `há ${ageMins}m`;

  if (!expMs) return ageLabel;
  const hoursLeft = Math.max(1, Math.ceil((expMs - now) / 3_600_000));
  return `${ageLabel} · ${hoursLeft}h restantes`;
}

export const StoryViewer: React.FC<StoryViewerProps> = ({
  stories,
  initialIndex = 0,
  currentUserId,
  currentUserName = 'Membro Bazar',
  onClose,
  onShowToast,
  isOwner = false,
}) => {
  const activeStories = useMemo(() => stories.filter((s) => isStoryActive24h(s)), [stories]);

  const [currentIndex, setCurrentIndex] = useState(() =>
    Math.min(initialIndex, Math.max(0, activeStories.length - 1))
  );
  const [progress, setProgress] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [commentText, setCommentText] = useState('');
  const [showInsights, setShowInsights] = useState(false);
  const [viewerProfiles, setViewerProfiles] = useState<ViewerProfile[]>([]);
  const [floatingEmoji, setFloatingEmoji] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement>(null);
  const bgAudioRef = useRef<HTMLAudioElement | null>(null);
  const touchStartX = useRef<number | null>(null);
  const touchStartY = useRef<number | null>(null);

  const story = activeStories[currentIndex];
  const IMAGE_DURATION = 6000;

  // Botão físico/gesto voltar fecha insights primeiro ou fecha o StoryViewer
  useModalBackHandler(true, () => {
    if (showInsights) {
      setShowInsights(false);
      setIsPaused(false);
    } else {
      onClose();
    }
  }, 'story-viewer');

  useEffect(() => {
    if (activeStories.length === 0) onClose();
  }, [activeStories.length, onClose]);

  useEffect(() => {
    if (story && currentUserId && !story.viewedBy?.includes(currentUserId) && !isOwner) {
      updateDoc(doc(db, 'stories', story.id), {
        viewedBy: arrayUnion(currentUserId),
      }).catch(() => {});
    }
  }, [currentIndex, story, currentUserId, isOwner]);

  // Reprodução sincronizada da música/áudio de fundo do Story
  useEffect(() => {
    if (bgAudioRef.current) {
      bgAudioRef.current.pause();
      bgAudioRef.current.src = '';
      bgAudioRef.current = null;
    }

    if (!story?.audioTrackUrl || isPaused || showInsights) return;

    const audio = new Audio(story.audioTrackUrl);
    audio.loop = true;
    audio.muted = isMuted;
    audio.play().catch(() => {});
    bgAudioRef.current = audio;

    return () => {
      audio.pause();
      audio.src = '';
      if (bgAudioRef.current === audio) bgAudioRef.current = null;
    };
  }, [story?.id, story?.audioTrackUrl, isPaused, showInsights, isMuted]);

  // Carrega nomes e fotos reais de quem viu o Story na gaveta de atividade
  useEffect(() => {
    if (!showInsights || !story?.viewedBy?.length) {
      setViewerProfiles([]);
      return;
    }
    let cancelled = false;
    const loadViewers = async () => {
      const ids = Array.from(new Set(story.viewedBy || [])).slice(0, 40);
      const snaps = await Promise.all(ids.map((id) => getDoc(doc(db, 'users', id)).catch(() => null)));
      if (cancelled) return;
      const list: ViewerProfile[] = snaps
        .filter((s): s is NonNullable<typeof s> => Boolean(s && s.exists()))
        .map((s) => {
          const d = s.data() || {};
          return {
            id: s.id,
            name: d.name || d.displayName || 'Membro Bazar',
            avatar: d.profileImage || d.photoURL || '',
          };
        });
      setViewerProfiles(list);
    };
    void loadViewers();
    return () => {
      cancelled = true;
    };
  }, [showInsights, story?.id, story?.viewedBy]);

  const handleNext = useCallback(() => {
    if (currentIndex < activeStories.length - 1) {
      setCurrentIndex((prev) => prev + 1);
      setProgress(0);
    } else {
      onClose();
    }
  }, [currentIndex, activeStories.length, onClose]);

  const handlePrev = useCallback(() => {
    if (currentIndex > 0) {
      setCurrentIndex((prev) => prev - 1);
      setProgress(0);
    }
  }, [currentIndex]);

  useEffect(() => {
    if (!story || story.mediaType === 'video' || isPaused || showInsights) return;

    const startTime = Date.now() - (progress / 100) * IMAGE_DURATION;
    let frameId: number;

    const tick = () => {
      const elapsed = Date.now() - startTime;
      const pct = (elapsed / IMAGE_DURATION) * 100;
      if (pct >= 100) {
        handleNext();
      } else {
        setProgress(pct);
        frameId = requestAnimationFrame(tick);
      }
    };

    frameId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frameId);
  }, [currentIndex, story, isPaused, showInsights, handleNext]);

  const handleTimeUpdate = () => {
    if (videoRef.current && !isPaused) {
      const current = videoRef.current.currentTime;
      const total = videoRef.current.duration;
      if (total > 0) setProgress((current / total) * 100);
    }
  };

  const pauseStory = () => {
    setIsPaused(true);
    videoRef.current?.pause();
    bgAudioRef.current?.pause();
  };

  const resumeStory = () => {
    setIsPaused(false);
    videoRef.current?.play().catch(() => {});
    bgAudioRef.current?.play().catch(() => {});
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0].clientX;
    touchStartY.current = e.touches[0].clientY;
    pauseStory();
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    resumeStory();
    if (touchStartX.current === null || touchStartY.current === null) return;
    const dx = e.changedTouches[0].clientX - touchStartX.current;
    const dy = e.changedTouches[0].clientY - touchStartY.current;
    touchStartX.current = null;
    touchStartY.current = null;

    // Deslize para baixo fecha o Story (estilo Instagram)
    if (dy > 90 && Math.abs(dy) > Math.abs(dx)) {
      onClose();
      return;
    }
    // Deslize horizontal navega entre Stories
    if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy)) {
      if (dx < 0) handleNext();
      else handlePrev();
    }
  };

  const handleSendReaction = async (emoji: string) => {
    if (!story || !currentUserId) return;
    setFloatingEmoji(emoji);
    window.setTimeout(() => setFloatingEmoji(null), 900);

    try {
      await updateDoc(doc(db, 'stories', story.id), {
        reactions: arrayUnion({ userId: currentUserId, emoji }),
      });
      void triggerSocialNotification(
        story.userId,
        'story_like',
        currentUserId,
        currentUserName,
        '',
        { textPreview: `Reagiu com ${emoji} ao teu Story`, storyId: story.id }
      );
      onShowToast?.(`Reação ${emoji} enviada!`);
    } catch {
      // Ignora
    }
  };

  const handleSendComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentText.trim() || !story || !currentUserId) return;
    const text = commentText.trim();
    try {
      await updateDoc(doc(db, 'stories', story.id), {
        comments: arrayUnion({
          userId: currentUserId,
          userName: currentUserName,
          text,
          createdAt: new Date().toISOString(),
        }),
      });
      void triggerSocialNotification(
        story.userId,
        'story_reply',
        currentUserId,
        currentUserName,
        '',
        { textPreview: text, storyId: story.id }
      );
      setCommentText('');
      onShowToast?.('Resposta enviada!');
    } catch {
      onShowToast?.('Não foi possível enviar a resposta.');
    }
  };

  const handleDeleteStory = async () => {
    if (!story) return;
    pauseStory();
    try {
      await deleteDoc(doc(db, 'stories', story.id));
      onShowToast?.('Story eliminado.');
      onClose();
    } catch {
      onShowToast?.('Erro ao eliminar o Story.');
      resumeStory();
    }
  };

  const getFilterClass = () => {
    switch (story?.filter) {
      case 'grayscale':
        return 'grayscale';
      case 'sepia':
        return 'sepia';
      case 'contrast':
        return 'contrast-125';
      default:
        return '';
    }
  };

  if (!story) return null;

  const reactionsList = Array.isArray(story.reactions) ? story.reactions : [];
  const commentsList = Array.isArray(story.comments) ? story.comments : [];
  const hasSound = story.mediaType === 'video' || Boolean(story.audioTrackUrl);

  return (
    <div className="fixed inset-0 z-[2200] h-[100dvh] w-full bg-black flex items-center justify-center select-none overflow-hidden">
      <div
        className="relative w-full h-full md:max-w-[440px] md:h-[96dvh] md:rounded-[32px] overflow-hidden bg-zinc-950 flex flex-col md:border md:border-white/10 shadow-2xl"
        onMouseDown={pauseStory}
        onMouseUp={resumeStory}
        onMouseLeave={resumeStory}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
      >
        {/* Top Scrim */}
        <div className="absolute top-0 inset-x-0 h-36 bg-gradient-to-b from-black/80 via-black/40 to-transparent z-20 pointer-events-none" />

        {/* Barras de Progresso Segmentadas */}
        <div
          className="absolute inset-x-3 z-30 flex gap-1.5"
          style={{ top: 'calc(0.75rem + env(safe-area-inset-top, 0px))' }}
        >
          {activeStories.map((s, idx) => (
            <div key={s.id} className="flex-1 bg-white/25 h-[3px] rounded-full overflow-hidden">
              <div
                className="bg-white h-full transition-all ease-linear"
                style={{
                  width:
                    idx < currentIndex ? '100%' : idx === currentIndex ? `${progress}%` : '0%',
                  transitionDuration:
                    story.mediaType !== 'video' && !isPaused && idx === currentIndex
                      ? '100ms'
                      : '0ms',
                }}
              />
            </div>
          ))}
        </div>

        {/* Cabeçalho do Autor */}
        <div
          className="absolute inset-x-4 z-30 flex items-center justify-between gap-2"
          style={{ top: 'calc(1.75rem + env(safe-area-inset-top, 0px))' }}
        >
          <div className="flex items-center gap-3 min-w-0">
            <img
              src={
                story.userAvatar ||
                `https://ui-avatars.com/api/?name=${encodeURIComponent(story.userName)}&background=dc2626&color=fff`
              }
              alt={story.userName}
              referrerPolicy="no-referrer"
              className="w-10 h-10 rounded-full object-cover border-2 border-red-500 shrink-0"
            />
            <div className="min-w-0">
              <span className="text-sm font-bold text-white block truncate drop-shadow">
                {story.userName}
              </span>
              <span className="text-[11px] text-zinc-200 flex items-center gap-1 drop-shadow truncate">
                <Clock size={10} className="shrink-0" /> {formatStoryTimeMeta(story)}
              </span>
              {story.audioTitle && (
                <span className="text-[11px] text-white/90 flex items-center gap-1 mt-0.5 truncate drop-shadow">
                  <Music size={10} className="text-red-400 shrink-0" /> {story.audioTitle}
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 text-white shrink-0">
            {hasSound && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setIsMuted((m) => !m);
                }}
                className="w-10 h-10 bg-black/45 backdrop-blur-md rounded-full flex items-center justify-center"
                aria-label={isMuted ? 'Ativar som' : 'Silenciar'}
              >
                {isMuted ? <VolumeX size={18} /> : <Volume2 size={18} />}
              </button>
            )}
            {isOwner && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  void handleDeleteStory();
                }}
                className="w-10 h-10 bg-red-600/85 rounded-full flex items-center justify-center"
                title="Eliminar Story"
              >
                <Trash2 size={17} />
              </button>
            )}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onClose();
              }}
              className="w-10 h-10 bg-black/45 backdrop-blur-md rounded-full flex items-center justify-center"
              aria-label="Fechar"
            >
              <X size={20} />
            </button>
          </div>
        </div>

        {/* Conteúdo Edge-to-Edge */}
        <div className="w-full h-full flex items-center justify-center bg-black relative">
          {story.mediaType === 'text' ? (
            <div
              className={`w-full h-full ${story.bgColor || 'bg-zinc-900'} p-8 flex items-center justify-center text-center`}
            >
              <p className="text-white font-black text-2xl sm:text-3xl drop-shadow-2xl leading-snug">
                {story.textContent}
              </p>
            </div>
          ) : story.mediaType === 'video' ? (
            <video
              ref={videoRef}
              src={story.mediaUrl}
              autoPlay
              muted={isMuted}
              playsInline
              onEnded={handleNext}
              onTimeUpdate={handleTimeUpdate}
              style={{ transform: `rotate(${story.rotation || 0}deg)` }}
              className={`w-full h-full object-cover ${getFilterClass()}`}
            />
          ) : (
            <img
              src={story.mediaUrl}
              alt="Story"
              referrerPolicy="no-referrer"
              style={{ transform: `rotate(${story.rotation || 0}deg)` }}
              className={`w-full h-full object-cover ${getFilterClass()}`}
            />
          )}

          {floatingEmoji && (
            <div className="absolute inset-0 flex items-center justify-center z-40 pointer-events-none">
              <span className="text-7xl animate-bounce drop-shadow-2xl">{floatingEmoji}</span>
            </div>
          )}

          {story.caption && (
            <div className="absolute bottom-32 inset-x-5 z-20 text-center pointer-events-none">
              <span className="text-white text-xs font-semibold px-4 py-2 bg-black/60 backdrop-blur-md rounded-2xl inline-block border border-white/10">
                {story.caption}
              </span>
            </div>
          )}

          {/* Zonas de Toque Esquerda/Direita */}
          <div
            onClick={(e) => {
              e.stopPropagation();
              handlePrev();
            }}
            className="absolute inset-y-0 left-0 w-[34%] z-20 cursor-pointer"
          />
          <div
            onClick={(e) => {
              e.stopPropagation();
              handleNext();
            }}
            className="absolute inset-y-0 right-0 w-[66%] z-20 cursor-pointer"
          />
        </div>

        {/* Barra Inferior */}
        <div
          className="absolute bottom-0 inset-x-3 z-30 flex flex-col gap-2.5 pt-8 bg-gradient-to-t from-black/90 via-black/50 to-transparent"
          style={{ paddingBottom: 'calc(1rem + env(safe-area-inset-bottom, 0px))' }}
          onMouseDown={(e) => e.stopPropagation()}
          onTouchStart={(e) => e.stopPropagation()}
        >
          {isOwner ? (
            <button
              type="button"
              onClick={() => {
                pauseStory();
                setShowInsights(true);
              }}
              className="mx-auto flex items-center gap-2 bg-white/15 backdrop-blur-md text-white text-xs font-bold px-5 py-2.5 min-h-[44px] rounded-full border border-white/15"
            >
              <Eye size={15} className="text-red-500" />
              <span className="tabular-nums">
                {story.viewedBy?.length || 0} visualizações · {reactionsList.length} reações
              </span>
            </button>
          ) : (
            <>
              <div className="flex items-center justify-center gap-2">
                {QUICK_EMOJIS.map((emoji) => (
                  <button
                    key={emoji}
                    type="button"
                    onClick={() => void handleSendReaction(emoji)}
                    className="w-11 h-11 rounded-full bg-black/55 backdrop-blur-md border border-white/15 flex items-center justify-center text-xl active:scale-95 transition-transform"
                  >
                    {emoji}
                  </button>
                ))}
              </div>

              <form
                onSubmit={handleSendComment}
                className="flex items-center gap-2 bg-black/70 backdrop-blur-md p-1.5 rounded-full border border-white/15"
              >
                <input
                  type="text"
                  placeholder="Responder ao Story..."
                  value={commentText}
                  onFocus={pauseStory}
                  onBlur={resumeStory}
                  onChange={(e) => setCommentText(e.target.value)}
                  className="flex-1 bg-transparent px-4 py-2 text-xs text-white placeholder:text-zinc-400 outline-none"
                />
                <button
                  type="submit"
                  className="w-10 h-10 bg-red-600 hover:bg-red-700 text-white rounded-full flex items-center justify-center active:scale-95"
                  aria-label="Enviar resposta"
                >
                  <Send size={15} />
                </button>
              </form>
            </>
          )}
        </div>

        {/* Gaveta de Visualizações & Respostas Reais */}
        {showInsights && (
          <div
            className="absolute inset-0 bg-black/95 backdrop-blur-2xl z-[3000] flex flex-col p-5 text-white"
            onMouseDown={(e) => e.stopPropagation()}
            onTouchStart={(e) => e.stopPropagation()}
          >
            <div
              className="flex items-center justify-between pb-4 border-b border-white/10"
              style={{ paddingTop: 'calc(0.5rem + env(safe-area-inset-top, 0px))' }}
            >
              <h3 className="font-bold text-sm flex items-center gap-2">
                <Eye size={17} className="text-red-500" /> Atividade do Story
              </h3>
              <button
                type="button"
                onClick={() => {
                  setShowInsights(false);
                  resumeStory();
                }}
                className="w-10 h-10 bg-white/10 rounded-full flex items-center justify-center"
              >
                <X size={18} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto py-5 space-y-5">
              <div className="grid grid-cols-3 gap-2.5">
                <div className="p-3.5 rounded-2xl bg-zinc-900 border border-white/10">
                  <p className="text-[11px] text-zinc-400">Vistas</p>
                  <p className="text-xl font-black tabular-nums mt-1">{story.viewedBy?.length || 0}</p>
                </div>
                <div className="p-3.5 rounded-2xl bg-zinc-900 border border-white/10">
                  <p className="text-[11px] text-zinc-400">Reações</p>
                  <p className="text-xl font-black tabular-nums mt-1">{reactionsList.length}</p>
                </div>
                <div className="p-3.5 rounded-2xl bg-zinc-900 border border-white/10">
                  <p className="text-[11px] text-zinc-400">Respostas</p>
                  <p className="text-xl font-black tabular-nums mt-1">{commentsList.length}</p>
                </div>
              </div>

              {viewerProfiles.length > 0 && (
                <div className="space-y-2">
                  <h4 className="text-xs font-bold text-zinc-400">Quem viu ({viewerProfiles.length})</h4>
                  {viewerProfiles.map((v) => (
                    <div
                      key={v.id}
                      className="flex items-center gap-3 p-2.5 rounded-2xl bg-zinc-900 border border-white/10"
                    >
                      <img
                        src={
                          v.avatar ||
                          `https://ui-avatars.com/api/?name=${encodeURIComponent(v.name)}&background=27272a&color=fff`
                        }
                        alt={v.name}
                        referrerPolicy="no-referrer"
                        className="w-9 h-9 rounded-full object-cover"
                      />
                      <span className="text-xs font-bold truncate">{v.name}</span>
                    </div>
                  ))}
                </div>
              )}

              {commentsList.length > 0 && (
                <div className="space-y-2.5">
                  <h4 className="text-xs font-bold text-zinc-400 flex items-center gap-1.5">
                    <MessageCircle size={14} /> Respostas recebidas
                  </h4>
                  {commentsList.map((c, idx) => (
                    <div key={idx} className="p-3 rounded-2xl bg-zinc-900 border border-white/10">
                      <p className="text-xs font-bold">{c.userName}</p>
                      <p className="text-xs text-zinc-300 mt-0.5">{c.text}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};