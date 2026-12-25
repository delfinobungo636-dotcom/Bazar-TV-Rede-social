// ============================================================================
// ImmersivePublishModal.tsx — Bazar TV Full-Screen Social Camera & Upload Studio
// ============================================================================
import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  X,
  Type,
  RefreshCw,
  Image as ImageIcon,
  Loader2,
  Camera,
  Trash2,
  Music,
  Palette,
  ChevronLeft,
  ChevronRight,
  Play,
  Pause,
  Check,
  Search,
  Volume2,
  VolumeX,
  Plus,
  Square,
  Sliders,
  MapPin,
  Upload,
  Grid,
} from 'lucide-react';
import { db, storage } from '../../../shared/services/firebase';
import { ref, uploadBytesResumable, getDownloadURL } from 'firebase/storage';
import { collection, doc, serverTimestamp, writeBatch } from 'firebase/firestore';
import { COLLECTIONS, slugifyProvince } from '../../../shared/db/nosqlSchema';
import { publishClipToFeedBuckets } from '../../../shared/services/scalableEngagementService';
import { useModalBackHandler } from '../../../shared/hook/useModalBackHandler';

interface ImmersivePublishModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser: any;
  onShowToast: (msg: string) => void;
  onPublishSuccess?: () => void;
  initialAudioUrl?: string;
  initialAudioName?: string;
  initialStep?: PublishStep;
}

type PublishStep = 'camera' | 'details' | 'photos-details' | 'text-details';
type CaptureMode = 'video' | 'photo' | 'slides';
type FilterId = 'normal' | 'cinema' | 'quente' | 'pb' | 'vibrante';

const CAMERA_FILTERS: { id: FilterId; label: string; css: string }[] = [
  { id: 'normal', label: 'Normal', css: 'none' },
  { id: 'cinema', label: 'Cinema', css: 'contrast(1.14) saturate(0.92) brightness(0.96)' },
  { id: 'quente', label: 'Luanda', css: 'sepia(0.18) saturate(1.25) contrast(1.06)' },
  { id: 'pb', label: 'P&B', css: 'grayscale(1) contrast(1.18)' },
  { id: 'vibrante', label: 'Vibrante', css: 'saturate(1.42) contrast(1.08)' },
];

const ANGOLA_PROVINCES = [
  'Luanda',
  'Cabinda',
  'Benguela',
  'Huambo',
  'Huíla',
  'Namibe',
  'Cuanza Sul',
  'Malanje',
  'Uíge',
  'Lunda Sul',
  'Angola',
];

const BG_COLORS = [
  'bg-gradient-to-br from-red-600 via-rose-800 to-black',
  'bg-gradient-to-br from-blue-600 via-indigo-950 to-black',
  'bg-gradient-to-br from-emerald-600 via-teal-950 to-black',
  'bg-gradient-to-br from-purple-700 via-fuchsia-950 to-black',
  'bg-gradient-to-br from-amber-500 via-orange-800 to-black',
  'bg-zinc-900',
];

interface TrackItem {
  id: string;
  name: string;
  author: string;
  url: string;
  cover: string;
}

function formatTimer(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export const ImmersivePublishModal: React.FC<ImmersivePublishModalProps> = ({
  isOpen,
  onClose,
  currentUser,
  onShowToast,
  onPublishSuccess,
  initialAudioUrl,
  initialAudioName,
  initialStep = 'camera',
}) => {
  const [step, setStep] = useState<PublishStep>(initialStep);
  const [captureMode, setCaptureMode] = useState<CaptureMode>('video');
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [cameraReady, setCameraReady] = useState(false);
  const [cameraError, setCameraError] = useState(false);
  const [showGrid, setShowGrid] = useState(false);
  const [activeFilter, setActiveFilter] = useState<FilterId>('normal');
  const [showFiltersBar, setShowFiltersBar] = useState(false);

  // Gravação real de vídeo pela câmara
  const [isRecording, setIsRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const recordTimerRef = useRef<number | null>(null);

  // Mídia selecionada / capturada
  const [selectedVideo, setSelectedVideo] = useState<File | null>(null);
  const [videoPreviewUrl, setVideoPreviewUrl] = useState<string | null>(null);
  const [selectedPhotos, setSelectedPhotos] = useState<File[]>([]);
  const [photoPreviewUrls, setPhotoPreviewUrls] = useState<string[]>([]);
  const [activePhotoIdx, setActivePhotoIdx] = useState<number>(0);

  // Áudio
  const [selectedAudioUrl, setSelectedAudioUrl] = useState<string>('');
  const [selectedAudioName, setSelectedAudioName] = useState<string>('Adicionar música');
  const [isMusicModalOpen, setIsMusicModalOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [apiTracks, setApiTracks] = useState<TrackItem[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [playingTrackId, setPlayingTrackId] = useState<string | null>(null);
  const [isMainPreviewPlaying, setIsMainPreviewPlaying] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  // Texto e Metadados
  const [textContent, setTextContent] = useState('');
  const [selectedBgColor, setSelectedBgColor] = useState(BG_COLORS[0]);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [province, setProvince] = useState<string>(() => {
    if (typeof window === 'undefined') return 'Luanda';
    return localStorage.getItem('bazar_user_province') || 'Luanda';
  });
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);

  const videoInputRef = useRef<HTMLInputElement>(null);
  const photosInputRef = useRef<HTMLInputElement>(null);
  const cameraVideoRef = useRef<HTMLVideoElement | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);

  const currentFilterCss =
    CAMERA_FILTERS.find((f) => f.id === activeFilter)?.css || 'none';

  const stopCamera = useCallback(() => {
    if (recordTimerRef.current) {
      window.clearInterval(recordTimerRef.current);
      recordTimerRef.current = null;
    }
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      try {
        recorderRef.current.stop();
      } catch {
        // Ignora
      }
    }
    setIsRecording(false);
    setRecordSeconds(0);
    mediaStreamRef.current?.getTracks().forEach((t) => t.stop());
    mediaStreamRef.current = null;
    setCameraReady(false);
  }, []);

  const startCamera = useCallback(
    async (mode: 'environment' | 'user') => {
      stopCamera();
      setCameraError(false);
      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraError(true);
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: mode },
            width: { ideal: 1080 },
            height: { ideal: 1920 },
          },
          audio: true,
        });
        mediaStreamRef.current = stream;
        if (cameraVideoRef.current) {
          cameraVideoRef.current.srcObject = stream;
          await cameraVideoRef.current.play().catch(() => {});
        }
        setCameraReady(true);
      } catch {
        // Tenta apenas vídeo se o microfone for recusado
        try {
          const videoOnly = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: { ideal: mode } },
            audio: false,
          });
          mediaStreamRef.current = videoOnly;
          if (cameraVideoRef.current) {
            cameraVideoRef.current.srcObject = videoOnly;
            await cameraVideoRef.current.play().catch(() => {});
          }
          setCameraReady(true);
        } catch {
          setCameraError(true);
        }
      }
    },
    [stopCamera]
  );

  const stopAudio = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    setPlayingTrackId(null);
    setIsMainPreviewPlaying(false);
  }, []);

  const resetForm = useCallback(() => {
    setSelectedVideo(null);
    setVideoPreviewUrl(null);
    setSelectedPhotos([]);
    setPhotoPreviewUrls([]);
    setActivePhotoIdx(0);
    setTextContent('');
    setTitle('');
    setDescription('');
    setSelectedAudioUrl('');
    setSelectedAudioName('Adicionar música');
    setSearchQuery('');
    setProgress(0);
    setUploading(false);
    setActiveFilter('normal');
  }, []);

  const handleBackPress = useCallback(() => {
    if (isMusicModalOpen) {
      setIsMusicModalOpen(false);
      return;
    }
    if (step !== 'camera') {
      stopAudio();
      setStep('camera');
      return;
    }
    onClose();
  }, [isMusicModalOpen, step, stopAudio, onClose]);

  useModalBackHandler(isOpen, handleBackPress, 'immersive-publish-studio');

  useEffect(() => {
    if (!isOpen) {
      document.body.style.overflow = '';
      stopCamera();
      stopAudio();
      resetForm();
      return;
    }

    document.body.style.overflow = 'hidden';
    if (initialAudioUrl) {
      setSelectedAudioUrl(initialAudioUrl);
      setSelectedAudioName(initialAudioName || 'Áudio Selecionado');
    }
    setStep(initialStep);

    return () => {
      document.body.style.overflow = '';
      stopCamera();
      stopAudio();
    };
  }, [isOpen, initialAudioUrl, initialAudioName, initialStep, stopCamera, stopAudio, resetForm]);

  useEffect(() => {
    if (isOpen && step === 'camera') {
      void startCamera(facingMode);
    } else {
      stopCamera();
    }
  }, [isOpen, step, facingMode, startCamera, stopCamera]);

  useEffect(() => {
    if (!isMusicModalOpen) return;
    const timer = window.setTimeout(async () => {
      setIsSearching(true);
      try {
        const term = searchQuery.trim() === '' ? 'Kuduro Afrobeat' : searchQuery;
        const res = await fetch(
          `https://itunes.apple.com/search?term=${encodeURIComponent(term)}&entity=song&limit=15`
        );
        const data = await res.json();
        const tracks: TrackItem[] = (data.results || [])
          .filter((t: any) => t.previewUrl)
          .map((t: any) => ({
            id: String(t.trackId),
            name: t.trackName,
            author: t.artistName,
            url: t.previewUrl,
            cover: t.artworkUrl100 || t.artworkUrl60,
          }));
        setApiTracks(tracks);
      } catch {
        setApiTracks([]);
      } finally {
        setIsSearching(false);
      }
    }, 350);

    return () => window.clearTimeout(timer);
  }, [searchQuery, isMusicModalOpen]);

  const playAudio = (url: string, trackId?: string) => {
    stopAudio();
    const audio = new Audio(url);
    audioRef.current = audio;
    audio.play().catch(() => {});
    if (trackId) {
      setPlayingTrackId(trackId);
      audio.onended = () => setPlayingTrackId(null);
    } else {
      setIsMainPreviewPlaying(true);
      audio.onended = () => setIsMainPreviewPlaying(false);
    }
  };

  const toggleMainPreview = () => {
    if (isMainPreviewPlaying) {
      audioRef.current?.pause();
      setIsMainPreviewPlaying(false);
    } else if (selectedAudioUrl) {
      if (audioRef.current && audioRef.current.src === selectedAudioUrl) {
        audioRef.current.play().catch(() => {});
        setIsMainPreviewPlaying(true);
      } else {
        playAudio(selectedAudioUrl);
      }
    }
  };

  // Captura foto diretamente da câmara ao vivo
  const captureLivePhoto = () => {
    const videoEl = cameraVideoRef.current;
    if (!videoEl || !cameraReady) {
      photosInputRef.current?.click();
      return;
    }

    const canvas = document.createElement('canvas');
    canvas.width = videoEl.videoWidth || 1080;
    canvas.height = videoEl.videoHeight || 1920;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (currentFilterCss !== 'none') {
      ctx.filter = currentFilterCss;
    }
    if (facingMode === 'user') {
      ctx.translate(canvas.width, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(videoEl, 0, 0, canvas.width, canvas.height);

    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        const file = new File([blob], `bazar_foto_${Date.now()}.jpg`, { type: 'image/jpeg' });
        const nextPhotos = [...selectedPhotos, file].slice(0, 10);
        setSelectedPhotos(nextPhotos);
        setPhotoPreviewUrls(nextPhotos.map((f) => URL.createObjectURL(f)));
        setActivePhotoIdx(nextPhotos.length - 1);
        setStep('photos-details');
      },
      'image/jpeg',
      0.92
    );
  };

  // Inicia/para gravação real de vídeo pela câmara
  const toggleVideoRecording = () => {
    if (!mediaStreamRef.current || !cameraReady || typeof MediaRecorder === 'undefined') {
      videoInputRef.current?.click();
      return;
    }

    if (isRecording) {
      if (recordTimerRef.current) {
        window.clearInterval(recordTimerRef.current);
        recordTimerRef.current = null;
      }
      recorderRef.current?.stop();
      setIsRecording(false);
      return;
    }

    try {
      recordedChunksRef.current = [];
      const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9,opus')
        ? 'video/webm;codecs=vp9,opus'
        : MediaRecorder.isTypeSupported('video/mp4')
          ? 'video/mp4'
          : 'video/webm';

      const recorder = new MediaRecorder(mediaStreamRef.current, { mimeType });
      recorderRef.current = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) recordedChunksRef.current.push(ev.data);
      };

      recorder.onstop = () => {
        const blob = new Blob(recordedChunksRef.current, { type: mimeType });
        if (blob.size === 0) return;
        const ext = mimeType.includes('mp4') ? 'mp4' : 'webm';
        const file = new File([blob], `bazar_clip_${Date.now()}.${ext}`, { type: mimeType });
        setSelectedVideo(file);
        setVideoPreviewUrl(URL.createObjectURL(file));
        setStep('details');
      };

      recorder.start(250);
      setIsRecording(true);
      setRecordSeconds(0);
      recordTimerRef.current = window.setInterval(() => {
        setRecordSeconds((prev) => {
          if (prev >= 59) {
            recorder.stop();
            setIsRecording(false);
            if (recordTimerRef.current) window.clearInterval(recordTimerRef.current);
            return 60;
          }
          return prev + 1;
        });
      }, 1000);
    } catch {
      videoInputRef.current?.click();
    }
  };

  const handlePrimaryShutter = () => {
    if (captureMode === 'video') {
      toggleVideoRecording();
    } else if (captureMode === 'photo') {
      captureLivePhoto();
    } else {
      photosInputRef.current?.click();
    }
  };

  const handleVideoSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 120 * 1024 * 1024) {
      onShowToast('Vídeo muito pesado (máximo 120MB).');
      return;
    }
    stopCamera();
    setSelectedVideo(file);
    setVideoPreviewUrl(URL.createObjectURL(file));
    setStep('details');
  };

  const handlePhotosSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    const accepted = files
      .filter((f) => f.type.startsWith('image/'))
      .slice(0, 10 - selectedPhotos.length);
    const nextPhotos = [...selectedPhotos, ...accepted];
    setSelectedPhotos(nextPhotos);
    setPhotoPreviewUrls(nextPhotos.map((f) => URL.createObjectURL(f)));
    setActivePhotoIdx(nextPhotos.length - 1);
    setStep('photos-details');
  };

  const removePhoto = (indexToRemove: number) => {
    const updated = selectedPhotos.filter((_, i) => i !== indexToRemove);
    setSelectedPhotos(updated);
    setPhotoPreviewUrls(updated.map((f) => URL.createObjectURL(f)));
    if (activePhotoIdx >= updated.length) setActivePhotoIdx(Math.max(0, updated.length - 1));
    if (updated.length === 0) setStep('camera');
  };

  const executeUpload = async (
    data: { title: string; description: string; tags?: string; isTextPost?: boolean; bgColor?: string },
    files: File[]
  ) => {
    if (!currentUser?.uid) {
      onShowToast('Inicia sessão para publicar.');
      return;
    }

    setUploading(true);
    setProgress(4);

    try {
      const urls: string[] = [];
      for (let i = 0; i < files.length; i++) {
        const storageRef = ref(storage, `clips/${currentUser.uid}/${Date.now()}_${files[i].name}`);
        const uploadTask = uploadBytesResumable(storageRef, files[i]);

        const url = await new Promise<string>((resolve, reject) => {
          uploadTask.on(
            'state_changed',
            (snap) => {
              const fileProgress = (snap.bytesTransferred / snap.totalBytes) * 100;
              const overall = 4 + Math.round((i / files.length) * 86 + (fileProgress / files.length) * 0.86);
              setProgress(overall);
            },
            (err) => reject(err),
            async () => resolve(await getDownloadURL(uploadTask.snapshot.ref))
          );
        });
        urls.push(url);
      }

      setProgress(94);

      const isVideoUpload = files.length === 1 && files[0].type.startsWith('video');
      const isImagesUpload = files.length > 0 && files[0].type.startsWith('image');
      const createdAtMs = Date.now();
      const provinceSlug = slugifyProvince(province);
      const authorName = currentUser.name || currentUser.displayName || 'Membro Bazar';
      const authorAvatar = currentUser.profileImage || currentUser.photoURL || '';

      const clipRef = doc(collection(db, COLLECTIONS.CLIPS));
      const userVaultRef = doc(collection(db, COLLECTIONS.userPublishedClips(currentUser.uid)), clipRef.id);

      const leanDoc = {
        title: data.title.trim() || (data.isTextPost ? textContent.slice(0, 48) : 'Novo corte no Bazar Social'),
        description: data.description.trim(),
        tags: data.tags || `BAZAR SOCIAL · ${province}`,
        isTextPost: Boolean(data.isTextPost),
        bgColor: data.bgColor || null,
        videoUrl: isVideoUpload ? urls[0] : '',
        imageUrls: isImagesUpload ? urls : [],
        coverUrl: isImagesUpload ? urls[0] : '',
        audioTrackUrl: selectedAudioUrl || null,
        audioTitle: selectedAudioUrl ? selectedAudioName : null,
        province,
        provinceSlug,
        schemaVersion: 2,
        userId: currentUser.uid,
        publisherId: currentUser.uid,
        publisherName: authorName,
        publisherAvatar: authorAvatar,
        viewsCount: 0,
        likesCount: 0,
        savesCount: 0,
        commentsCount: 0,
        sharesCount: 0,
        completionsCount: 0,
        createdAt: serverTimestamp(),
        createdAtMs,
      };

      const batch = writeBatch(db);
      batch.set(clipRef, leanDoc);
      batch.set(userVaultRef, {
        clipId: clipRef.id,
        title: leanDoc.title,
        coverUrl: leanDoc.coverUrl,
        videoUrl: leanDoc.videoUrl,
        province,
        createdAt: serverTimestamp(),
        createdAtMs,
      });
      await batch.commit();

      // Fan-out para buckets regionais + pasta de métricas + Upstash Redis
      void publishClipToFeedBuckets({
        clipId: clipRef.id,
        publisherId: currentUser.uid,
        authorName,
        authorImage: authorAvatar,
        title: leanDoc.title,
        description: leanDoc.description,
        videoUrl: leanDoc.videoUrl,
        coverUrl: leanDoc.coverUrl,
        province,
        createdAtMs,
      });

      setProgress(100);
      onShowToast('Publicado com sucesso no Bazar Social!');
      onPublishSuccess?.();
      onClose();
    } catch {
      onShowToast('Erro ao publicar. Verifica a ligação e tenta novamente.');
      setUploading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[1000] h-[100dvh] w-full bg-[#050505] text-white flex flex-col select-none overflow-hidden">
      <input
        type="file"
        accept="video/*"
        ref={videoInputRef}
        onClick={(e) => (e.currentTarget.value = '')}
        onChange={handleVideoSelect}
        className="hidden"
      />
      <input
        type="file"
        accept="image/*"
        multiple
        ref={photosInputRef}
        onClick={(e) => (e.currentTarget.value = '')}
        onChange={handlePhotosSelect}
        className="hidden"
      />

      {/* ==================== 1. CÂMARA FULL-SCREEN ==================== */}
      {step === 'camera' && (
        <div className="relative flex-1 w-full h-full bg-black overflow-hidden">
          <video
            ref={cameraVideoRef}
            autoPlay
            playsInline
            muted
            style={{
              filter: currentFilterCss,
              transform: facingMode === 'user' ? 'scaleX(-1)' : 'none',
            }}
            className="absolute inset-0 w-full h-full object-cover"
          />

          {/* Grelha de regra dos terços */}
          {showGrid && (
            <div className="absolute inset-0 pointer-events-none z-10 grid grid-cols-3 grid-rows-3">
              {Array.from({ length: 9 }).map((_, idx) => (
                <div key={idx} className="border border-white/15" />
              ))}
            </div>
          )}

          {/* Fallback elegante se a câmara não tiver permissão no navegador */}
          {cameraError && (
            <div className="absolute inset-0 z-10 bg-gradient-to-b from-zinc-950 via-[#120709] to-black flex flex-col items-center justify-center px-6 text-center">
              <div className="w-16 h-16 rounded-2xl bg-red-600/15 border border-red-500/30 flex items-center justify-center text-red-500 mb-4">
                <Camera size={28} />
              </div>
              <h3 className="text-lg font-bold tracking-tight">Câmara em espera</h3>
              <p className="text-xs text-zinc-400 max-w-xs mt-1.5 leading-relaxed">
                Permite o acesso à câmara no navegador ou carrega diretamente da tua galeria de vídeos e fotos.
              </p>
              <div className="flex items-center gap-3 mt-6">
                <button
                  type="button"
                  onClick={() => videoInputRef.current?.click()}
                  className="px-5 py-3 rounded-full bg-red-600 hover:bg-red-700 text-xs font-bold flex items-center gap-2 transition-transform active:scale-95"
                >
                  <Upload size={15} /> Carregar Vídeo
                </button>
                <button
                  type="button"
                  onClick={() => photosInputRef.current?.click()}
                  className="px-5 py-3 rounded-full bg-white/10 hover:bg-white/20 text-xs font-bold flex items-center gap-2 transition-transform active:scale-95"
                >
                  <ImageIcon size={15} /> Fotos / Slides
                </button>
              </div>
            </div>
          )}

          {/* Barra Superior Flutuante */}
          <div
            className="absolute top-0 inset-x-0 px-4 pb-4 flex items-center justify-between z-20 bg-gradient-to-b from-black/75 via-black/30 to-transparent"
            style={{ paddingTop: 'calc(0.9rem + env(safe-area-inset-top, 0px))' }}
          >
            <button
              type="button"
              onClick={onClose}
              className="w-11 h-11 rounded-full bg-black/45 backdrop-blur-md flex items-center justify-center text-white active:scale-95"
              aria-label="Fechar estúdio"
            >
              <X size={22} />
            </button>

            <button
              type="button"
              onClick={() => setIsMusicModalOpen(true)}
              className="max-w-[200px] px-4 py-2 rounded-full bg-black/50 backdrop-blur-md border border-white/15 flex items-center gap-2 text-xs font-semibold truncate active:scale-95"
            >
              <Music size={14} className="text-red-500 shrink-0" />
              <span className="truncate">{selectedAudioName}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowGrid((prev) => !prev)}
              className={`w-11 h-11 rounded-full backdrop-blur-md flex items-center justify-center active:scale-95 transition-colors ${
                showGrid ? 'bg-red-600 text-white' : 'bg-black/45 text-white'
              }`}
              title="Grelha de enquadramento"
              aria-label="Alternar grelha"
            >
              <Grid size={19} />
            </button>
          </div>

          {/* Temporizador de Gravação Ativa */}
          {isRecording && (
            <div className="absolute top-20 left-1/2 -translate-x-1/2 z-30 px-4 py-1.5 rounded-full bg-red-600 text-white text-xs font-bold tabular-nums shadow-lg">
              REC · {formatTimer(recordSeconds)} / 01:00
            </div>
          )}

          {/* Barra Lateral Direita de Ferramentas de Criação */}
          <div className="absolute right-4 top-1/2 -translate-y-1/2 flex flex-col gap-5 z-20">
            <button
              type="button"
              onClick={() => setFacingMode((m) => (m === 'environment' ? 'user' : 'environment'))}
              className="flex flex-col items-center gap-1 active:scale-95"
            >
              <span className="w-11 h-11 rounded-full bg-black/50 backdrop-blur-md border border-white/15 flex items-center justify-center">
                <RefreshCw size={19} />
              </span>
              <span className="text-[10px] font-semibold drop-shadow">Virar</span>
            </button>

            <button
              type="button"
              onClick={() => setShowFiltersBar((prev) => !prev)}
              className="flex flex-col items-center gap-1 active:scale-95"
            >
              <span
                className={`w-11 h-11 rounded-full backdrop-blur-md border flex items-center justify-center ${
                  activeFilter !== 'normal'
                    ? 'bg-red-600 border-red-400'
                    : 'bg-black/50 border-white/15'
                }`}
              >
                <Sliders size={19} />
              </span>
              <span className="text-[10px] font-semibold drop-shadow">Filtros</span>
            </button>

            <button
              type="button"
              onClick={() => setStep('text-details')}
              className="flex flex-col items-center gap-1 active:scale-95"
            >
              <span className="w-11 h-11 rounded-full bg-black/50 backdrop-blur-md border border-white/15 flex items-center justify-center">
                <Type size={19} />
              </span>
              <span className="text-[10px] font-semibold drop-shadow">Texto</span>
            </button>
          </div>

          {/* Controlos Inferiores + Seletor de Filtros + Seletor de Modo */}
          <div
            className="absolute bottom-0 inset-x-0 px-6 pt-8 bg-gradient-to-t from-black via-black/75 to-transparent z-20 space-y-5"
            style={{ paddingBottom: 'calc(1.25rem + env(safe-area-inset-bottom, 0px))' }}
          >
            {showFiltersBar && (
              <div className="flex items-center justify-center gap-2 overflow-x-auto no-scrollbar pb-1">
                {CAMERA_FILTERS.map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setActiveFilter(f.id)}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-colors ${
                      activeFilter === f.id
                        ? 'bg-white text-black'
                        : 'bg-white/10 text-zinc-200 hover:bg-white/20'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            )}

            {/* Linha Principal: Galeria | Obturador | Vídeo Galeria */}
            <div className="flex items-center justify-around max-w-sm mx-auto">
              <button
                type="button"
                onClick={() => photosInputRef.current?.click()}
                className="flex flex-col items-center gap-1.5 active:scale-95"
              >
                <div className="w-12 h-12 rounded-2xl border-2 border-white/40 overflow-hidden bg-zinc-900 flex items-center justify-center">
                  {currentUser?.profileImage ? (
                    <img
                      src={currentUser.profileImage}
                      alt=""
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <ImageIcon size={20} className="text-white" />
                  )}
                </div>
                <span className="text-[10px] font-semibold text-zinc-300">Galeria</span>
              </button>

              {/* Obturador Real */}
              <button
                type="button"
                onClick={handlePrimaryShutter}
                aria-label={isRecording ? 'Parar gravação' : 'Capturar'}
                className={`w-20 h-20 rounded-full border-4 flex items-center justify-center transition-all active:scale-90 ${
                  isRecording
                    ? 'border-red-500 bg-red-600/20'
                    : 'border-white bg-white/15'
                }`}
              >
                {isRecording ? (
                  <div className="w-8 h-8 rounded-lg bg-red-600 flex items-center justify-center">
                    <Square size={14} fill="white" className="text-white" />
                  </div>
                ) : (
                  <div
                    className={`w-16 h-16 rounded-full transition-colors ${
                      captureMode === 'video' ? 'bg-red-600' : 'bg-white'
                    }`}
                  />
                )}
              </button>

              <button
                type="button"
                onClick={() => videoInputRef.current?.click()}
                className="flex flex-col items-center gap-1.5 active:scale-95"
              >
                <div className="w-12 h-12 rounded-2xl border border-white/25 bg-black/50 backdrop-blur-md flex items-center justify-center">
                  <Upload size={20} className="text-white" />
                </div>
                <span className="text-[10px] font-semibold text-zinc-300">Carregar</span>
              </button>
            </div>

            {/* Seletor de Modo Estilo Plataforma Social */}
            <div className="flex items-center justify-center gap-6 text-xs font-bold">
              {(
                [
                  ['video', 'Vídeo'],
                  ['photo', 'Foto'],
                  ['slides', 'Slides'],
                ] as [CaptureMode, string][]
              ).map(([mode, label]) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => {
                    if (isRecording) return;
                    setCaptureMode(mode);
                    if (mode === 'slides' && selectedPhotos.length > 0) {
                      setStep('photos-details');
                    }
                  }}
                  className={`pb-1 transition-colors whitespace-nowrap ${
                    captureMode === mode
                      ? 'text-white border-b-2 border-red-500'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ==================== 2. DETALHES DO VÍDEO ==================== */}
      {step === 'details' && videoPreviewUrl && (
        <div className="flex-1 flex flex-col bg-[#080808] overflow-hidden">
          <header
            className="px-4 pb-3 border-b border-white/10 flex items-center justify-between"
            style={{ paddingTop: 'calc(0.9rem + env(safe-area-inset-top, 0px))' }}
          >
            <button
              type="button"
              onClick={() => setStep('camera')}
              className="p-2 rounded-full hover:bg-white/10"
            >
              <ChevronLeft size={22} />
            </button>
            <h2 className="font-bold text-sm">Publicar Vídeo</h2>
            <button
              type="button"
              disabled={uploading}
              onClick={() =>
                selectedVideo &&
                executeUpload({ title, description, tags: `BAZAR SOCIAL · ${province}` }, [selectedVideo])
              }
              className="px-4 py-2 rounded-full bg-red-600 hover:bg-red-700 text-white text-xs font-bold disabled:opacity-50"
            >
              Publicar
            </button>
          </header>

          <div className="flex-1 overflow-y-auto p-5 max-w-2xl w-full mx-auto space-y-6">
            <div className="flex flex-col sm:flex-row gap-4">
              <div className="w-36 h-60 mx-auto sm:mx-0 bg-black rounded-2xl overflow-hidden border border-white/10 shrink-0 shadow-xl">
                <video
                  src={videoPreviewUrl}
                  className="w-full h-full object-cover"
                  autoPlay
                  loop
                  controls
                  playsInline
                />
              </div>

              <div className="flex-1 space-y-4">
                <div>
                  <label className="text-xs font-semibold text-zinc-400 block mb-1.5">Título</label>
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Escreve um título forte para o teu corte..."
                    className="w-full bg-zinc-900 border border-white/10 rounded-2xl px-4 py-3 text-sm text-white placeholder:text-zinc-500 outline-none focus:border-red-500"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-zinc-400 block mb-1.5">Legenda e hashtags</label>
                  <textarea
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Conta a história deste momento... #Luanda #BazarSocial"
                    rows={4}
                    className="w-full bg-zinc-900 border border-white/10 rounded-2xl px-4 py-3 text-sm text-white placeholder:text-zinc-500 outline-none focus:border-red-500 resize-none"
                  />
                </div>
              </div>
            </div>

            {/* Província (para o Bucket Regional NoSQL + Upstash Redis) */}
            <div>
              <label className="text-xs font-semibold text-zinc-400 flex items-center gap-1.5 mb-2">
                <MapPin size={14} className="text-red-500" /> Província de alcance prioritário
              </label>
              <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
                {ANGOLA_PROVINCES.map((prov) => (
                  <button
                    key={prov}
                    type="button"
                    onClick={() => setProvince(prov)}
                    className={`px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors ${
                      province === prov
                        ? 'bg-red-600 text-white'
                        : 'bg-zinc-900 text-zinc-400 border border-white/10 hover:text-white'
                    }`}
                  >
                    {prov}
                  </button>
                ))}
              </div>
            </div>

            {uploading && (
              <div className="rounded-2xl p-4 bg-zinc-900 border border-white/10 space-y-2">
                <div className="flex justify-between text-xs font-bold">
                  <span className="flex items-center gap-2">
                    <Loader2 size={14} className="animate-spin text-red-500" /> A publicar corte...
                  </span>
                  <span className="text-red-500 font-mono tabular-nums">{progress}%</span>
                </div>
                <div className="w-full h-1.5 bg-black rounded-full overflow-hidden">
                  <div
                    className="h-full bg-red-600 transition-all duration-300"
                    style={{ width: `${progress}%` }}
                  />
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==================== 3. FOTOS / SLIDESHOW ==================== */}
      {step === 'photos-details' && (
        <div className="flex-1 flex flex-col bg-[#080808] overflow-hidden">
          <header
            className="px-4 pb-3 border-b border-white/10 flex items-center justify-between"
            style={{ paddingTop: 'calc(0.9rem + env(safe-area-inset-top, 0px))' }}
          >
            <button
              type="button"
              onClick={() => {
                stopAudio();
                setStep('camera');
              }}
              className="p-2 rounded-full hover:bg-white/10"
            >
              <ChevronLeft size={22} />
            </button>
            <h2 className="font-bold text-sm">Slides ({photoPreviewUrls.length}/10)</h2>
            <button
              type="button"
              disabled={uploading || photoPreviewUrls.length === 0}
              onClick={() => {
                stopAudio();
                void executeUpload({ title, description, tags: `SLIDES · ${province}` }, selectedPhotos);
              }}
              className="px-4 py-2 rounded-full bg-red-600 hover:bg-red-700 text-white text-xs font-bold disabled:opacity-50"
            >
              Publicar
            </button>
          </header>

          <div className="flex-1 overflow-y-auto p-5 max-w-2xl w-full mx-auto space-y-5">
            {photoPreviewUrls.length === 0 ? (
              <button
                type="button"
                onClick={() => photosInputRef.current?.click()}
                className="w-full h-72 border-2 border-dashed border-zinc-700 hover:border-red-500 rounded-3xl flex flex-col items-center justify-center gap-3 bg-zinc-900/50 transition-colors"
              >
                <div className="w-14 h-14 rounded-2xl bg-red-600/15 text-red-500 flex items-center justify-center">
                  <ImageIcon size={28} />
                </div>
                <span className="font-bold text-sm">Selecionar fotos para o carrossel</span>
                <span className="text-xs text-zinc-400">Até 10 imagens com música de fundo</span>
              </button>
            ) : (
              <div className="relative w-full h-80 bg-black rounded-3xl overflow-hidden border border-white/10 flex items-center justify-center">
                <img
                  src={photoPreviewUrls[activePhotoIdx]}
                  alt={`Slide ${activePhotoIdx + 1}`}
                  className="w-full h-full object-contain"
                />

                {photoPreviewUrls.length > 1 && (
                  <>
                    {activePhotoIdx > 0 && (
                      <button
                        type="button"
                        onClick={() => setActivePhotoIdx((p) => p - 1)}
                        className="absolute left-3 p-2.5 rounded-full bg-black/65 text-white"
                      >
                        <ChevronLeft size={18} />
                      </button>
                    )}
                    {activePhotoIdx < photoPreviewUrls.length - 1 && (
                      <button
                        type="button"
                        onClick={() => setActivePhotoIdx((p) => p + 1)}
                        className="absolute right-3 p-2.5 rounded-full bg-black/65 text-white"
                      >
                        <ChevronRight size={18} />
                      </button>
                    )}
                  </>
                )}

                <button
                  type="button"
                  onClick={() => removePhoto(activePhotoIdx)}
                  className="absolute top-3 right-3 p-2.5 rounded-full bg-red-600 text-white"
                  aria-label="Remover foto"
                >
                  <Trash2 size={16} />
                </button>

                {selectedAudioUrl && (
                  <button
                    type="button"
                    onClick={toggleMainPreview}
                    className="absolute bottom-3 right-3 p-3 rounded-full bg-black/75 border border-white/15 text-white"
                  >
                    {isMainPreviewPlaying ? (
                      <Volume2 size={18} className="text-red-500" />
                    ) : (
                      <VolumeX size={18} />
                    )}
                  </button>
                )}
              </div>
            )}

            {/* Tira de miniaturas dos slides */}
            <div className="flex gap-2.5 overflow-x-auto pb-1">
              {photoPreviewUrls.map((url, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setActivePhotoIdx(idx)}
                  className={`w-14 h-16 rounded-xl overflow-hidden shrink-0 border-2 transition-all ${
                    activePhotoIdx === idx ? 'border-red-500 scale-105' : 'border-transparent opacity-60'
                  }`}
                >
                  <img src={url} className="w-full h-full object-cover" alt="" />
                </button>
              ))}
              {selectedPhotos.length < 10 && (
                <button
                  type="button"
                  onClick={() => photosInputRef.current?.click()}
                  className="w-14 h-16 rounded-xl shrink-0 border-2 border-dashed border-zinc-700 bg-zinc-900 flex items-center justify-center text-zinc-400 hover:text-white hover:border-white"
                >
                  <Plus size={22} />
                </button>
              )}
            </div>

            {/* Música */}
            <button
              type="button"
              onClick={() => setIsMusicModalOpen(true)}
              className="w-full flex items-center justify-between border border-white/10 bg-zinc-900 rounded-2xl p-3.5 text-xs font-semibold"
            >
              <span className="flex items-center gap-2.5 truncate">
                <span className="w-8 h-8 rounded-full bg-red-600/20 text-red-500 flex items-center justify-center shrink-0">
                  <Music size={15} />
                </span>
                <span className="truncate">{selectedAudioName}</span>
              </span>
              <span className="text-red-400 shrink-0">Escolher som</span>
            </button>

            <div className="space-y-3">
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Título do carrossel..."
                className="w-full bg-zinc-900 border border-white/10 rounded-2xl px-4 py-3 text-sm text-white placeholder:text-zinc-500 outline-none focus:border-red-500"
              />
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Escreve uma legenda..."
                rows={3}
                className="w-full bg-zinc-900 border border-white/10 rounded-2xl px-4 py-3 text-sm text-white placeholder:text-zinc-500 outline-none focus:border-red-500 resize-none"
              />
            </div>

            {uploading && (
              <div className="rounded-2xl p-4 bg-zinc-900 border border-white/10 space-y-2">
                <div className="flex justify-between text-xs font-bold">
                  <span className="flex items-center gap-2">
                    <Loader2 size={14} className="animate-spin text-red-500" /> A publicar slides...
                  </span>
                  <span className="text-red-500 font-mono tabular-nums">{progress}%</span>
                </div>
                <div className="w-full h-1.5 bg-black rounded-full overflow-hidden">
                  <div
                    className="h-full bg-red-600 transition-all duration-300"
                    style={{ width: `${progress}%` }}
                  />
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==================== 4. PUBLICAÇÃO DE TEXTO FULL-SCREEN ==================== */}
      {step === 'text-details' && (
        <div className={`fixed inset-0 z-[1100] flex flex-col ${selectedBgColor} text-white px-6`}>
          <div
            className="flex items-center justify-between pb-4"
            style={{ paddingTop: 'calc(0.9rem + env(safe-area-inset-top, 0px))' }}
          >
            <button
              type="button"
              onClick={() => setStep('camera')}
              className="w-10 h-10 bg-black/30 rounded-full flex items-center justify-center"
            >
              <X size={20} />
            </button>
            <h2 className="font-bold text-sm">Publicação em Texto</h2>
            <button
              type="button"
              disabled={uploading || !textContent.trim()}
              onClick={() =>
                executeUpload(
                  {
                    title: textContent.slice(0, 48),
                    description: textContent,
                    isTextPost: true,
                    bgColor: selectedBgColor,
                  },
                  []
                )
              }
              className="px-4 py-2 rounded-full bg-white text-black font-bold text-xs disabled:opacity-40"
            >
              {uploading ? 'A publicar...' : 'Publicar'}
            </button>
          </div>

          <div className="flex-1 flex items-center justify-center">
            <textarea
              value={textContent}
              onChange={(e) => setTextContent(e.target.value)}
              placeholder="Partilha uma ideia com a comunidade..."
              rows={5}
              className="w-full max-w-lg bg-transparent text-center text-white text-2xl font-black outline-none placeholder:text-white/50 resize-none"
              autoFocus
            />
          </div>

          <div
            className="space-y-2.5"
            style={{ paddingBottom: 'calc(1.5rem + env(safe-area-inset-bottom, 0px))' }}
          >
            <p className="text-xs font-semibold text-white/75 flex items-center justify-center gap-1.5">
              <Palette size={14} /> Fundo
            </p>
            <div className="flex justify-center gap-3">
              {BG_COLORS.map((bg, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setSelectedBgColor(bg)}
                  className={`w-9 h-9 rounded-full ${bg} border-2 transition-transform ${
                    selectedBgColor === bg ? 'border-white scale-110' : 'border-transparent opacity-70'
                  }`}
                />
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ==================== MODAL DE PESQUISA DE MÚSICA ==================== */}
      {isMusicModalOpen && (
        <div className="fixed inset-0 z-[1200] bg-black/80 backdrop-blur-md flex flex-col justify-end">
          <div className="w-full h-[82dvh] bg-zinc-950 border-t border-white/10 rounded-t-3xl p-5 flex flex-col">
            <div className="w-10 h-1.5 bg-zinc-700 rounded-full mx-auto mb-4" />
            <div className="flex items-center justify-between pb-4">
              <h3 className="font-bold text-base flex items-center gap-2">
                <Music size={18} className="text-red-500" /> Biblioteca de Áudio
              </h3>
              <button
                type="button"
                onClick={() => {
                  stopAudio();
                  setIsMusicModalOpen(false);
                }}
                className="p-2 rounded-full bg-white/10 text-zinc-300"
              >
                <X size={18} />
              </button>
            </div>

            <div className="relative mb-4">
              <Search size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-zinc-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Pesquisar Kuduro, Kizomba, Afrobeat, artistas..."
                className="w-full pl-11 pr-4 py-3 rounded-2xl bg-zinc-900 border border-white/10 text-xs text-white outline-none focus:border-red-500"
              />
            </div>

            <div className="flex-1 overflow-y-auto space-y-2 pb-8">
              {isSearching ? (
                <div className="flex flex-col items-center justify-center py-12 gap-2">
                  <Loader2 size={22} className="animate-spin text-red-500" />
                  <span className="text-xs text-zinc-400">A procurar faixas...</span>
                </div>
              ) : apiTracks.length === 0 ? (
                <p className="text-center text-xs text-zinc-500 py-12">Nenhuma faixa encontrada.</p>
              ) : (
                apiTracks.map((track) => {
                  const isSelected = selectedAudioUrl === track.url;
                  const isPlaying = playingTrackId === track.id;
                  return (
                    <div
                      key={track.id}
                      onClick={() => {
                        setSelectedAudioUrl(track.url);
                        setSelectedAudioName(track.name);
                        stopAudio();
                        setIsMusicModalOpen(false);
                      }}
                      className={`flex items-center justify-between p-2.5 rounded-2xl border cursor-pointer transition-colors ${
                        isSelected
                          ? 'border-red-500 bg-red-500/10'
                          : 'border-white/5 hover:bg-zinc-900'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="relative w-12 h-12 rounded-xl overflow-hidden shrink-0 bg-zinc-800">
                          <img src={track.cover} alt="" referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              if (isPlaying) stopAudio();
                              else playAudio(track.url, track.id);
                            }}
                            className="absolute inset-0 bg-black/45 flex items-center justify-center text-white"
                          >
                            {isPlaying ? <Pause size={16} /> : <Play size={16} className="ml-0.5" />}
                          </button>
                        </div>
                        <div className="min-w-0">
                          <p className="font-bold text-xs truncate">{track.name}</p>
                          <p className="text-[11px] text-zinc-400 truncate">{track.author}</p>
                        </div>
                      </div>
                      {isSelected && (
                        <span className="w-6 h-6 rounded-full bg-red-600 text-white flex items-center justify-center shrink-0">
                          <Check size={14} />
                        </span>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};