// ============================================================================
// StoryCreator.tsx — Bazar Social Stories 2.0 (100dvh Camera + Música + Texto + 24h)
// ============================================================================
import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  X,
  UploadCloud,
  Loader2,
  RotateCw,
  Palette,
  Clock,
  RefreshCw,
  Square,
  Image as ImageIcon,
  Camera,
  Music,
  Play,
  Pause,
  Check,
} from 'lucide-react';
import { db, storage } from '../../shared/services/firebase';
import { collection, addDoc, getDocs, limit, orderBy, query, serverTimestamp } from 'firebase/firestore';
import { ref, uploadBytesResumable, getDownloadURL } from 'firebase/storage';
import { useModalBackHandler } from '../../shared/hook/useModalBackHandler';

interface StoryCreatorProps {
  isOpen: boolean;
  onClose: () => void;
  user: any;
  onShowToast: (msg: string) => void;
  onPublished?: () => void;
  isDay?: boolean;
}

interface AudioOption {
  id: string;
  title: string;
  artist: string;
  url: string;
}

const STORY_TTL_MS = 24 * 60 * 60 * 1000; // 24 horas exatas

const BG_GRADIENTS = [
  'bg-gradient-to-br from-red-600 via-rose-800 to-black',
  'bg-gradient-to-br from-blue-600 via-indigo-900 to-black',
  'bg-gradient-to-br from-purple-600 via-pink-800 to-black',
  'bg-gradient-to-br from-emerald-600 via-teal-950 to-black',
  'bg-gradient-to-br from-amber-500 via-orange-800 to-black',
  'bg-gradient-to-br from-zinc-900 via-zinc-800 to-black',
];

export const StoryCreator: React.FC<StoryCreatorProps> = ({
  isOpen,
  onClose,
  user,
  onShowToast,
  onPublished,
}) => {
  const [activeTab, setActiveTab] = useState<'camera' | 'text'>('camera');
  const [captureKind, setCaptureKind] = useState<'photo' | 'video'>('photo');
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('user');
  const [cameraReady, setCameraReady] = useState(false);
  const [cameraBlocked, setCameraBlocked] = useState(false);

  const [isRecording, setIsRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);

  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [mediaType, setMediaType] = useState<'image' | 'video'>('image');
  const [caption, setCaption] = useState('');
  const [textContent, setTextContent] = useState('');
  const [selectedBg, setSelectedBg] = useState(BG_GRADIENTS[0]);
  const [rotation, setRotation] = useState(0);
  const [filter, setFilter] = useState<'none' | 'grayscale' | 'sepia' | 'contrast'>('none');

  // Música / Áudio de fundo no Story
  const [showAudioPicker, setShowAudioPicker] = useState(false);
  const [communityAudios, setCommunityAudios] = useState<AudioOption[]>([]);
  const [selectedAudio, setSelectedAudio] = useState<AudioOption | null>(null);
  const [customAudioFile, setCustomAudioFile] = useState<File | null>(null);
  const [previewPlayingUrl, setPreviewPlayingUrl] = useState<string | null>(null);

  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const audioInputRef = useRef<HTMLInputElement>(null);
  const cameraVideoRef = useRef<HTMLVideoElement | null>(null);
  const audioPlayerRef = useRef<HTMLAudioElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);

  const stopAudioPreview = useCallback(() => {
    if (audioPlayerRef.current) {
      audioPlayerRef.current.pause();
      audioPlayerRef.current.src = '';
      audioPlayerRef.current = null;
    }
    setPreviewPlayingUrl(null);
  }, []);

  const stopCamera = useCallback(() => {
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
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
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setCameraReady(false);
  }, []);

  const resetState = useCallback(() => {
    stopCamera();
    stopAudioPreview();
    setFile(null);
    setPreviewUrl(null);
    setCaption('');
    setTextContent('');
    setRotation(0);
    setFilter('none');
    setSelectedAudio(null);
    setCustomAudioFile(null);
    setShowAudioPicker(false);
    setUploading(false);
    setProgress(0);
    if (fileInputRef.current) fileInputRef.current.value = '';
    if (audioInputRef.current) audioInputRef.current.value = '';
  }, [stopAudioPreview, stopCamera]);

  const handleClose = useCallback(() => {
    if (uploading) return;
    resetState();
    onClose();
  }, [onClose, resetState, uploading]);

  // Botão físico/gesto voltar fecha primeiro o seletor de áudio, depois o criador
  useModalBackHandler(isOpen, () => {
    if (showAudioPicker) {
      stopAudioPreview();
      setShowAudioPicker(false);
    } else {
      handleClose();
    }
  }, 'story-creator');

  const startCamera = useCallback(
    async (mode: 'user' | 'environment') => {
      stopCamera();
      setCameraBlocked(false);
      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraBlocked(true);
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: mode }, width: { ideal: 1080 }, height: { ideal: 1920 } },
          audio: true,
        });
        streamRef.current = stream;
        if (cameraVideoRef.current) {
          cameraVideoRef.current.srcObject = stream;
          await cameraVideoRef.current.play().catch(() => {});
        }
        setCameraReady(true);
      } catch {
        try {
          const videoOnly = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: { ideal: mode } },
            audio: false,
          });
          streamRef.current = videoOnly;
          if (cameraVideoRef.current) {
            cameraVideoRef.current.srcObject = videoOnly;
            await cameraVideoRef.current.play().catch(() => {});
          }
          setCameraReady(true);
        } catch {
          setCameraBlocked(true);
        }
      }
    },
    [stopCamera]
  );

  useEffect(() => {
    if (isOpen && activeTab === 'camera' && !previewUrl) {
      document.body.style.overflow = 'hidden';
      void startCamera(facingMode);
    } else {
      stopCamera();
    }
    return () => {
      stopCamera();
      document.body.style.overflow = '';
    };
  }, [isOpen, activeTab, previewUrl, facingMode, startCamera, stopCamera]);

  // Carrega sons reais existentes na plataforma Bazar Social
  useEffect(() => {
    if (!showAudioPicker || communityAudios.length > 0) return;
    const loadAudios = async () => {
      try {
        const q = query(collection(db, 'clips'), orderBy('viewsCount', 'desc'), limit(25));
        const snap = await getDocs(q);
        const map = new Map<string, AudioOption>();
        snap.docs.forEach((d) => {
          const data = d.data();
          const url = data.audioTrackUrl || data.audioUrl;
          if (!url || map.has(url)) return;
          map.set(url, {
            id: d.id,
            title: data.audioTitle || data.audioName || data.title || 'Som Bazar Social',
            artist: data.audioArtist || data.publisherName || 'Criador Bazar',
            url,
          });
        });
        setCommunityAudios(Array.from(map.values()).slice(0, 12));
      } catch {
        // Silencioso se não houver índice
      }
    };
    void loadAudios();
  }, [showAudioPicker, communityAudios.length]);

  if (!isOpen) return null;

  const togglePreviewTrack = (url: string) => {
    if (previewPlayingUrl === url) {
      stopAudioPreview();
      return;
    }
    stopAudioPreview();
    const audio = new Audio(url);
    audio.onended = () => setPreviewPlayingUrl(null);
    audio.play().catch(() => {});
    audioPlayerRef.current = audio;
    setPreviewPlayingUrl(url);
  };

  const handleCustomAudioChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    setCustomAudioFile(f);
    const localUrl = URL.createObjectURL(f);
    setSelectedAudio({
      id: `local_${Date.now()}`,
      title: f.name.replace(/\.[^/.]+$/, ''),
      artist: user?.name || user?.displayName || 'Áudio próprio',
      url: localUrl,
    });
    setShowAudioPicker(false);
    onShowToast('Áudio adicionado ao Story!');
  };

  const snapStoryPhoto = () => {
    const videoEl = cameraVideoRef.current;
    if (!videoEl || !cameraReady) {
      fileInputRef.current?.click();
      return;
    }
    const canvas = document.createElement('canvas');
    canvas.width = videoEl.videoWidth || 1080;
    canvas.height = videoEl.videoHeight || 1920;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (facingMode === 'user') {
      ctx.translate(canvas.width, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(videoEl, 0, 0, canvas.width, canvas.height);
    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        const captured = new File([blob], `story_${Date.now()}.jpg`, { type: 'image/jpeg' });
        setMediaType('image');
        setFile(captured);
        setPreviewUrl(URL.createObjectURL(captured));
      },
      'image/jpeg',
      0.9
    );
  };

  const toggleStoryVideo = () => {
    if (!streamRef.current || !cameraReady || typeof MediaRecorder === 'undefined') {
      fileInputRef.current?.click();
      return;
    }

    if (isRecording) {
      if (timerRef.current) window.clearInterval(timerRef.current);
      recorderRef.current?.stop();
      setIsRecording(false);
      return;
    }

    try {
      chunksRef.current = [];
      const mimeType = MediaRecorder.isTypeSupported('video/mp4') ? 'video/mp4' : 'video/webm';
      const recorder = new MediaRecorder(streamRef.current, { mimeType });
      recorderRef.current = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunksRef.current.push(ev.data);
      };

      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: mimeType });
        if (blob.size === 0) return;
        const ext = mimeType.includes('mp4') ? 'mp4' : 'webm';
        const captured = new File([blob], `story_${Date.now()}.${ext}`, { type: mimeType });
        setMediaType('video');
        setFile(captured);
        setPreviewUrl(URL.createObjectURL(captured));
      };

      recorder.start(250);
      setIsRecording(true);
      setRecordSeconds(0);
      timerRef.current = window.setInterval(() => {
        setRecordSeconds((prev) => {
          if (prev >= 29) {
            recorder.stop();
            setIsRecording(false);
            if (timerRef.current) window.clearInterval(timerRef.current);
            return 30;
          }
          return prev + 1;
        });
      }, 1000);
    } catch {
      fileInputRef.current?.click();
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0];
    if (!selected) return;

    const isVideo = selected.type.startsWith('video');
    setMediaType(isVideo ? 'video' : 'image');

    if (isVideo) {
      const video = document.createElement('video');
      video.preload = 'metadata';
      video.onloadedmetadata = () => {
        window.URL.revokeObjectURL(video.src);
        if (video.duration > 30.5) {
          onShowToast('O vídeo de Story pode ter no máximo 30 segundos.');
          if (fileInputRef.current) fileInputRef.current.value = '';
          return;
        }
        setFile(selected);
        setPreviewUrl(URL.createObjectURL(selected));
      };
      video.src = URL.createObjectURL(selected);
    } else {
      setFile(selected);
      setPreviewUrl(URL.createObjectURL(selected));
    }
  };

  const handlePublish = async () => {
    if (activeTab === 'camera' && !file) {
      onShowToast('Capta ou escolhe uma foto/vídeo primeiro.');
      return;
    }
    if (activeTab === 'text' && !textContent.trim()) {
      onShowToast('Escreve uma mensagem para o teu Story.');
      return;
    }
    const uid = user?.uid || user?.id;
    if (!uid) return;

    stopAudioPreview();
    setUploading(true);
    setProgress(5);

    try {
      let downloadURL = '';
      if (activeTab === 'camera' && file) {
        const extension = file.name.split('.').pop() || 'jpg';
        const storageRef = ref(storage, `stories/${uid}/${Date.now()}_story.${extension}`);
        const uploadTask = uploadBytesResumable(storageRef, file);

        await new Promise((resolve, reject) => {
          uploadTask.on(
            'state_changed',
            (snap) => setProgress(Math.round((snap.bytesTransferred / snap.totalBytes) * 80)),
            (err) => reject(err),
            async () => {
              downloadURL = await getDownloadURL(uploadTask.snapshot.ref);
              resolve(true);
            }
          );
        });
      }

      let finalAudioUrl: string | null = selectedAudio?.url || null;
      if (customAudioFile) {
        const audioExt = customAudioFile.name.split('.').pop() || 'mp3';
        const audioStorageRef = ref(storage, `stories/${uid}/${Date.now()}_audio.${audioExt}`);
        const audioTask = uploadBytesResumable(audioStorageRef, customAudioFile);
        await new Promise((resolve, reject) => {
          audioTask.on(
            'state_changed',
            (snap) => setProgress(80 + Math.round((snap.bytesTransferred / snap.totalBytes) * 15)),
            (err) => reject(err),
            async () => {
              finalAudioUrl = await getDownloadURL(audioTask.snapshot.ref);
              resolve(true);
            }
          );
        });
      }

      const nowMs = Date.now();
      const expiresAtMs = nowMs + STORY_TTL_MS;
      const now = new Date(nowMs);
      const expiresAtDate = new Date(expiresAtMs);

      await addDoc(collection(db, 'stories'), {
        userId: uid,
        userName: user.name || user.displayName || 'Membro Bazar',
        userAvatar: user.profileImage || user.photoURL || '',
        mediaUrl: downloadURL || null,
        mediaType: activeTab === 'text' ? 'text' : mediaType,
        caption: activeTab === 'camera' ? caption.trim() : null,
        textContent: activeTab === 'text' ? textContent.trim() : null,
        bgColor: activeTab === 'text' ? selectedBg : null,
        rotation: activeTab === 'camera' ? rotation : 0,
        filter: activeTab === 'camera' ? filter : 'none',
        audioTrackUrl: finalAudioUrl,
        audioTitle: selectedAudio?.title || null,
        audioArtist: selectedAudio?.artist || null,
        viewedBy: [],
        reactions: [],
        comments: [],
        createdAt: serverTimestamp(),
        createdAtMs: nowMs,
        createdAtFormatted: now.toLocaleString('pt-PT', { dateStyle: 'short', timeStyle: 'short' }),
        expiresAt: expiresAtDate,
        expiresAtMs,
        expiresAtFormatted: expiresAtDate.toLocaleString('pt-PT', {
          dateStyle: 'short',
          timeStyle: 'short',
        }),
      });

      setProgress(100);
      onShowToast('Story publicado! Fica ativo durante 24 horas.');
      onPublished?.();
      resetState();
      onClose();
    } catch {
      onShowToast('Falha ao publicar Story. Tenta novamente.');
      setUploading(false);
    }
  };

  const getFilterClass = () => {
    switch (filter) {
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

  return (
    <div className="fixed inset-0 z-[2200] h-[100dvh] w-full bg-black text-white flex flex-col select-none overflow-hidden">
      <input
        type="file"
        accept="image/*,video/mp4,video/quicktime,video/webm"
        onChange={handleFileChange}
        ref={fileInputRef}
        className="hidden"
      />
      <input
        type="file"
        accept="audio/*"
        onChange={handleCustomAudioChange}
        ref={audioInputRef}
        className="hidden"
      />

      {/* Cabeçalho Flutuante Edge-to-Edge */}
      <div
        className="absolute top-0 inset-x-0 px-4 pb-4 flex items-center justify-between z-30 bg-gradient-to-b from-black/80 via-black/35 to-transparent"
        style={{ paddingTop: 'calc(0.9rem + env(safe-area-inset-top, 0px))' }}
      >
        <button
          type="button"
          onClick={handleClose}
          disabled={uploading}
          className="w-11 h-11 rounded-full bg-black/50 backdrop-blur-md flex items-center justify-center active:scale-95"
          aria-label="Fechar"
        >
          <X size={21} />
        </button>

        <button
          type="button"
          onClick={() => setShowAudioPicker(true)}
          className="max-w-[56%] px-3.5 py-2 rounded-full bg-black/55 backdrop-blur-md border border-white/15 flex items-center gap-2 text-xs font-bold active:scale-95 transition"
        >
          <Music size={14} className="text-red-500 shrink-0" />
          <span className="truncate">
            {selectedAudio ? selectedAudio.title : 'Adicionar música'}
          </span>
        </button>

        {activeTab === 'camera' && !previewUrl ? (
          <button
            type="button"
            onClick={() => setFacingMode((m) => (m === 'user' ? 'environment' : 'user'))}
            className="w-11 h-11 rounded-full bg-black/50 backdrop-blur-md flex items-center justify-center active:scale-95"
            aria-label="Virar câmara"
          >
            <RefreshCw size={19} />
          </button>
        ) : (
          <div className="w-11" />
        )}
      </div>

      {/* Área Principal 100% Full-Screen */}
      <div className="flex-1 relative w-full h-full bg-black overflow-hidden">
        {activeTab === 'camera' ? (
          !previewUrl ? (
            <>
              <video
                ref={cameraVideoRef}
                autoPlay
                playsInline
                muted
                style={{ transform: facingMode === 'user' ? 'scaleX(-1)' : 'none' }}
                className="absolute inset-0 w-full h-full object-cover"
              />

              {isRecording && (
                <div className="absolute top-20 left-1/2 -translate-x-1/2 z-30 px-4 py-1.5 rounded-full bg-red-600 text-white text-xs font-bold tabular-nums">
                  REC · 00:{String(recordSeconds).padStart(2, '0')} / 00:30
                </div>
              )}

              {cameraBlocked && (
                <div className="absolute inset-0 z-10 bg-gradient-to-b from-zinc-950 via-[#150709] to-black flex flex-col items-center justify-center p-6 text-center">
                  <div className="w-16 h-16 rounded-2xl bg-red-600/15 border border-red-500/30 flex items-center justify-center text-red-500 mb-4">
                    <Camera size={28} />
                  </div>
                  <p className="font-bold text-base">Abrir Galeria para Story</p>
                  <p className="text-xs text-zinc-400 mt-1 max-w-xs">
                    Escolhe uma foto ou vídeo curto (até 30s) que fica ativo durante 24 horas.
                  </p>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="mt-5 px-6 py-3 rounded-full bg-red-600 hover:bg-red-700 text-xs font-bold flex items-center gap-2"
                  >
                    <UploadCloud size={16} /> Selecionar Multimédia
                  </button>
                </div>
              )}
            </>
          ) : (
            <div className="relative w-full h-full bg-black flex items-center justify-center">
              {mediaType === 'video' ? (
                <video
                  src={previewUrl}
                  autoPlay
                  loop
                  muted
                  playsInline
                  style={{ transform: `rotate(${rotation}deg)` }}
                  className={`w-full h-full object-cover ${getFilterClass()}`}
                />
              ) : (
                <img
                  src={previewUrl}
                  alt="Pré-visualização do Story"
                  style={{ transform: `rotate(${rotation}deg)` }}
                  className={`w-full h-full object-cover ${getFilterClass()}`}
                />
              )}

              <div className="absolute top-20 right-4 flex flex-col gap-2.5 z-30">
                <button
                  type="button"
                  onClick={() => setRotation((r) => (r + 90) % 360)}
                  className="w-11 h-11 bg-black/55 backdrop-blur-md rounded-full flex items-center justify-center"
                  title="Rodar"
                >
                  <RotateCw size={18} />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPreviewUrl(null);
                    setFile(null);
                  }}
                  className="w-11 h-11 bg-red-600/85 backdrop-blur-md rounded-full flex items-center justify-center"
                  title="Descartar"
                >
                  <X size={18} />
                </button>
              </div>

              {mediaType === 'image' && (
                <div className="absolute bottom-36 inset-x-4 flex justify-center gap-2 z-30">
                  {(['none', 'grayscale', 'sepia', 'contrast'] as const).map((f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => setFilter(f)}
                      className={`px-3.5 py-1.5 rounded-full text-xs font-semibold backdrop-blur-md ${
                        filter === f ? 'bg-white text-black' : 'bg-black/55 text-zinc-200'
                      }`}
                    >
                      {f === 'none'
                        ? 'Normal'
                        : f === 'grayscale'
                        ? 'P&B'
                        : f === 'sepia'
                        ? 'Sépia'
                        : 'Contraste'}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )
        ) : (
          <div className={`w-full h-full ${selectedBg} px-6 flex flex-col justify-center items-center`}>
            <textarea
              maxLength={250}
              value={textContent}
              onChange={(e) => setTextContent(e.target.value)}
              placeholder="Escreve o teu Story de 24h..."
              rows={6}
              autoFocus
              className="w-full max-w-lg bg-transparent text-white placeholder-white/45 text-center font-black text-2xl sm:text-3xl outline-none resize-none leading-snug"
            />
            <div className="flex items-center gap-3 mt-6">
              <Palette size={16} className="text-white/75" />
              {BG_GRADIENTS.map((bg, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setSelectedBg(bg)}
                  className={`w-8 h-8 rounded-full ${bg} border-2 transition-transform ${
                    selectedBg === bg ? 'border-white scale-110' : 'border-transparent opacity-70'
                  }`}
                />
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Controlos Inferiores Edge-to-Edge */}
      <div
        className="absolute bottom-0 inset-x-0 px-5 pt-6 bg-gradient-to-t from-black via-black/80 to-transparent z-30 space-y-4"
        style={{ paddingBottom: 'calc(1.25rem + env(safe-area-inset-bottom, 0px))' }}
      >
        {activeTab === 'camera' && !previewUrl ? (
          <>
            <div className="flex items-center justify-around max-w-sm mx-auto">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="w-12 h-12 rounded-2xl border-2 border-white/40 bg-zinc-900 flex items-center justify-center active:scale-95"
                title="Galeria"
              >
                <ImageIcon size={20} />
              </button>

              <button
                type="button"
                onClick={() => (captureKind === 'photo' ? snapStoryPhoto() : toggleStoryVideo())}
                className={`w-20 h-20 rounded-full border-4 flex items-center justify-center transition-transform active:scale-90 ${
                  isRecording ? 'border-red-500 bg-red-600/20' : 'border-white bg-white/15'
                }`}
              >
                {isRecording ? (
                  <span className="w-7 h-7 rounded-md bg-red-600 flex items-center justify-center">
                    <Square size={13} fill="white" />
                  </span>
                ) : (
                  <span
                    className={`w-16 h-16 rounded-full ${
                      captureKind === 'video' ? 'bg-red-600' : 'bg-white'
                    }`}
                  />
                )}
              </button>

              <button
                type="button"
                onClick={() => setCaptureKind((k) => (k === 'photo' ? 'video' : 'photo'))}
                className="px-3.5 py-2.5 rounded-2xl bg-black/55 border border-white/15 text-xs font-bold"
              >
                {captureKind === 'photo' ? 'Foto' : 'Vídeo 30s'}
              </button>
            </div>

            <div className="flex items-center justify-center gap-6 text-xs font-bold">
              <button
                type="button"
                onClick={() => setActiveTab('camera')}
                className="text-white border-b-2 border-red-500 pb-1"
              >
                Câmara
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('text')}
                className="text-zinc-400 hover:text-white pb-1"
              >
                Texto
              </button>
            </div>
          </>
        ) : (
          <div className="max-w-md mx-auto w-full space-y-3">
            {selectedAudio && (
              <div className="flex items-center justify-between px-3.5 py-2 rounded-2xl bg-white/10 backdrop-blur-md text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  <Music size={14} className="text-red-500 shrink-0" />
                  <span className="font-bold truncate">{selectedAudio.title}</span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    stopAudioPreview();
                    setSelectedAudio(null);
                    setCustomAudioFile(null);
                  }}
                  className="text-zinc-300 hover:text-white p-1"
                  aria-label="Remover música"
                >
                  <X size={14} />
                </button>
              </div>
            )}

            {activeTab === 'camera' && previewUrl && (
              <input
                type="text"
                maxLength={100}
                placeholder="Adiciona uma legenda ao Story..."
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
                className="w-full bg-zinc-900/90 border border-white/15 rounded-2xl py-3 px-4 text-xs text-white placeholder:text-zinc-400 outline-none focus:border-red-500"
              />
            )}

            {uploading && (
              <div className="w-full h-1.5 bg-zinc-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-red-600 transition-all duration-300"
                  style={{ width: `${progress}%` }}
                />
              </div>
            )}

            <div className="flex items-center gap-2.5">
              {activeTab === 'text' && (
                <button
                  type="button"
                  onClick={() => setActiveTab('camera')}
                  className="px-4 py-3.5 rounded-full bg-white/10 text-xs font-bold"
                >
                  Câmara
                </button>
              )}
              <button
                type="button"
                onClick={handlePublish}
                disabled={
                  uploading ||
                  (activeTab === 'camera' && !file) ||
                  (activeTab === 'text' && !textContent.trim())
                }
                className="flex-1 py-3.5 rounded-full bg-red-600 hover:bg-red-700 text-white text-xs font-bold flex items-center justify-center gap-2 disabled:opacity-50 active:scale-[0.98]"
              >
                {uploading ? (
                  <>
                    <Loader2 size={16} className="animate-spin" /> A publicar ({progress}%)...
                  </>
                ) : (
                  <>
                    <Clock size={15} /> Partilhar Story (24h)
                  </>
                )}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* GAVETA DE ÁUDIO / MÚSICA DO STORY */}
      {showAudioPicker && (
        <div className="fixed inset-0 z-[2300] bg-black/95 backdrop-blur-2xl flex flex-col">
          <div
            className="px-4 pb-3 border-b border-white/10 flex items-center justify-between"
            style={{ paddingTop: 'calc(1rem + env(safe-area-inset-top, 0px))' }}
          >
            <h3 className="font-black text-base flex items-center gap-2">
              <Music size={18} className="text-red-500" /> Música para o Story
            </h3>
            <button
              type="button"
              onClick={() => {
                stopAudioPreview();
                setShowAudioPicker(false);
              }}
              className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center"
            >
              <X size={18} />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-4 max-w-lg w-full mx-auto">
            <button
              type="button"
              onClick={() => audioInputRef.current?.click()}
              className="w-full p-4 rounded-2xl border border-dashed border-red-500/50 bg-red-600/10 hover:bg-red-600/20 flex items-center justify-center gap-2.5 text-xs font-black text-red-400"
            >
              <UploadCloud size={18} /> Carregar áudio do dispositivo (.mp3 / .m4a)
            </button>

            <div className="space-y-2">
              <p className="text-xs font-bold text-zinc-400">Sons da comunidade Bazar Social</p>
              {communityAudios.length === 0 ? (
                <p className="text-xs text-zinc-500 py-8 text-center">
                  Carrega um ficheiro de áudio do teu telemóvel ou usa o som original do vídeo.
                </p>
              ) : (
                communityAudios.map((track) => {
                  const isSelected = selectedAudio?.url === track.url;
                  const isPlaying = previewPlayingUrl === track.url;
                  return (
                    <div
                      key={track.id}
                      className={`p-3 rounded-2xl border flex items-center gap-3 ${
                        isSelected
                          ? 'bg-red-600/15 border-red-500/40'
                          : 'bg-white/[0.04] border-white/10'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => togglePreviewTrack(track.url)}
                        className="w-10 h-10 rounded-full bg-red-600 text-white flex items-center justify-center shrink-0"
                        aria-label={isPlaying ? 'Pausar' : 'Ouvir'}
                      >
                        {isPlaying ? <Pause size={15} /> : <Play size={15} className="ml-0.5" />}
                      </button>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-bold truncate">{track.title}</p>
                        <p className="text-[11px] text-zinc-400 truncate">{track.artist}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          stopAudioPreview();
                          setCustomAudioFile(null);
                          setSelectedAudio(track);
                          setShowAudioPicker(false);
                        }}
                        className="px-3.5 py-2 rounded-full bg-white text-black text-[11px] font-black flex items-center gap-1 shrink-0"
                      >
                        {isSelected ? <Check size={13} /> : null}
                        {isSelected ? 'Usado' : 'Usar'}
                      </button>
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