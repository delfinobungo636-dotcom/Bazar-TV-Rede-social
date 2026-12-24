// ==========================================
// ImmersivePublishModal — Bazar TV (Com Suporte Direto a Áudio Externo & Tema Dinâmico Dia/Noite)
// ==========================================

import React, { useState, useRef, useEffect } from 'react';
import { 
  X, Settings, Type, 
  RefreshCw, Image as ImageIcon, 
  Loader2, Sparkles, Camera, Trash2, Music, Palette,
  ChevronLeft, ChevronRight, Play, Pause, Check, Search, Volume2, VolumeX, Plus
} from 'lucide-react';
import { db, storage } from '../../../shared/services/firebase';
import { ref, uploadBytesResumable, getDownloadURL } from 'firebase/storage';
import { collection, addDoc, serverTimestamp } from 'firebase/firestore';

interface ImmersivePublishModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser: any;
  onShowToast: (msg: string) => void;
  onPublishSuccess?: () => void;
  initialAudioUrl?: string;
  initialAudioName?: string;
  initialStep?: PublishStep; // Permite abrir diretamente no passo pretendido (ex: 'photos-details')
}

type PublishStep = 'camera' | 'details' | 'photos-details' | 'text-details';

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

const BG_COLORS = [
  'bg-gradient-to-br from-red-600 to-black',
  'bg-gradient-to-br from-blue-600 to-indigo-950',
  'bg-gradient-to-br from-emerald-600 to-zinc-950',
  'bg-gradient-to-br from-purple-600 to-zinc-950',
  'bg-gradient-to-br from-amber-500 to-zinc-900',
  'bg-zinc-900 text-white'
];

interface TrackItem {
  id: string;
  name: string;
  author: string;
  url: string;
  cover: string;
}

export const ImmersivePublishModal: React.FC<ImmersivePublishModalProps> = ({
  isOpen, onClose, currentUser, onShowToast, onPublishSuccess, initialAudioUrl, initialAudioName, initialStep = 'camera'
}) => {
  const isDay = useTimeBasedTheme();
  const [step, setStep] = useState<PublishStep>(initialStep);
  
  const [selectedVideo, setSelectedVideo] = useState<File | null>(null);
  const [videoPreviewUrl, setVideoPreviewUrl] = useState<string | null>(null);

  const [selectedPhotos, setSelectedPhotos] = useState<File[]>([]);
  const [photoPreviewUrls, setPhotoPreviewUrls] = useState<string[]>([]);
  const [activePhotoIdx, setActivePhotoIdx] = useState<number>(0);
  
  const [selectedAudioUrl, setSelectedAudioUrl] = useState<string>('');
  const [selectedAudioName, setSelectedAudioName] = useState<string>('Música de Fundo');
  const [isMusicModalOpen, setIsMusicModalOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [apiTracks, setApiTracks] = useState<TrackItem[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  
  const [playingTrackId, setPlayingTrackId] = useState<string | null>(null);
  const [isMainPreviewPlaying, setIsMainPreviewPlaying] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const [textContent, setTextContent] = useState('');
  const [selectedBgColor, setSelectedBgColor] = useState(BG_COLORS[0]);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  
  const videoInputRef = useRef<HTMLInputElement>(null);
  const photosInputRef = useRef<HTMLInputElement>(null);
  const videoPreviewRef = useRef<HTMLVideoElement | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);

  // Sincronizar áudio e passo inicial quando o modal abre com dados externos (ex: vir do AudioDetailsModal)
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
      if (initialAudioUrl) {
        setSelectedAudioUrl(initialAudioUrl);
        setSelectedAudioName(initialAudioName || 'Áudio Selecionado');
      }
      if (initialStep) {
        setStep(initialStep);
      }
      if (initialStep === 'camera') {
        navigator.mediaDevices?.getUserMedia({ video: { facingMode: 'environment' }, audio: true })
          .then(stream => {
            mediaStreamRef.current = stream;
            if (videoPreviewRef.current) videoPreviewRef.current.srcObject = stream;
          })
          .catch(() => {});
      }
    } else {
      document.body.style.overflow = 'auto';
      mediaStreamRef.current?.getTracks().forEach(t => t.stop());
      stopAudio();
      resetForm();
    }
    return () => {
      document.body.style.overflow = 'auto';
      mediaStreamRef.current?.getTracks().forEach(t => t.stop());
      stopAudio();
    };
  }, [isOpen, initialAudioUrl, initialAudioName, initialStep]);

  useEffect(() => {
    const fetchMusic = async (queryToSearch: string) => {
      setIsSearching(true);
      try {
        const term = queryToSearch.trim() === '' ? 'Afrobeat' : queryToSearch;
        const res = await fetch(`https://itunes.apple.com/search?term=${encodeURIComponent(term)}&entity=song&limit=15`);
        const data = await res.json();
        
        const tracks: TrackItem[] = data.results
          .filter((t: any) => t.previewUrl)
          .map((t: any) => ({
            id: String(t.trackId),
            name: t.trackName,
            author: t.artistName,
            url: t.previewUrl,
            cover: t.artworkUrl100 || t.artworkUrl60
          }));
          
        setApiTracks(tracks);
      } catch (err) {
        console.error("Erro ao buscar músicas:", err);
      } finally {
        setIsSearching(false);
      }
    };

    const delayDebounceFn = setTimeout(() => {
      if (isMusicModalOpen) fetchMusic(searchQuery);
    }, 500);

    return () => clearTimeout(delayDebounceFn);
  }, [searchQuery, isMusicModalOpen]);

  const stopAudio = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    setPlayingTrackId(null);
    setIsMainPreviewPlaying(false);
  };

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

  const resetForm = () => {
    setSelectedVideo(null); setVideoPreviewUrl(null);
    setSelectedPhotos([]); setPhotoPreviewUrls([]); setActivePhotoIdx(0);
    setTextContent(''); setTitle(''); setDescription(''); 
    setSelectedAudioUrl(''); setSelectedAudioName('Música de Fundo');
    setSearchQuery(''); setProgress(0);
  };

  if (!isOpen) return null;

  const handleVideoSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 100 * 1024 * 1024) { onShowToast('Vídeo muito pesado (Máx: 100MB).'); return; }
    mediaStreamRef.current?.getTracks().forEach(t => t.stop());
    setSelectedVideo(file); setVideoPreviewUrl(URL.createObjectURL(file)); setStep('details');
  };

  const handlePhotosSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    const acceptedFiles = files.filter(f => f.type.startsWith('image/')).slice(0, 10 - selectedPhotos.length);
    const newPhotos = [...selectedPhotos, ...acceptedFiles];
    setSelectedPhotos(newPhotos);
    setPhotoPreviewUrls(newPhotos.map(f => URL.createObjectURL(f)));
    setActivePhotoIdx(newPhotos.length - 1);
    setStep('photos-details');
  };

  const removePhoto = (indexToRemove: number) => {
    const updatedPhotos = selectedPhotos.filter((_, i) => i !== indexToRemove);
    setSelectedPhotos(updatedPhotos);
    setPhotoPreviewUrls(updatedPhotos.map(f => URL.createObjectURL(f)));
    if (activePhotoIdx >= updatedPhotos.length) setActivePhotoIdx(Math.max(0, updatedPhotos.length - 1));
    if (updatedPhotos.length === 0) setStep('camera');
  };

  const executeUpload = async (data: any, files: File[], path: string) => {
    setUploading(true);
    setProgress(2);
    
    try {
      const urls: string[] = [];
      
      for (let i = 0; i < files.length; i++) {
        const storageRef = ref(storage, `${path}/${currentUser.uid}/${Date.now()}_${files[i].name}`);
        const uploadTask = uploadBytesResumable(storageRef, files[i]);
        
        const url = await new Promise<string>((resolve, reject) => {
          uploadTask.on('state_changed', 
            (snap) => {
              const fileProgress = (snap.bytesTransferred / snap.totalBytes) * 100;
              const overallProgress = 2 + Math.round(((i / files.length) * 90) + ((fileProgress / files.length) * 0.9));
              setProgress(overallProgress);
            },
            (err) => reject(err),
            async () => {
              resolve(await getDownloadURL(uploadTask.snapshot.ref));
            }
          );
        });
        urls.push(url);
      }

      setProgress(95);

      await addDoc(collection(db, 'clips'), {
        ...data,
        videoUrl: files.length === 1 && files[0].type.startsWith('video') ? urls[0] : (urls[0] || ''),
        imageUrls: files.length > 0 && files[0].type.startsWith('image') ? urls : [],
        audioTrackUrl: selectedAudioUrl || null,
        userId: currentUser.uid, publisherId: currentUser.uid,
        publisherName: currentUser.name || 'Membro Bazar', publisherAvatar: currentUser.profileImage || '',
        viewsCount: 0, likedBy: [], viewedBy: [], createdAt: serverTimestamp()
      });
      
      setProgress(100);
      onShowToast("✨ Publicado com sucesso!");
      if (onPublishSuccess) onPublishSuccess();
      onClose();
    } catch {
      onShowToast("Erro no envio. Tenta novamente.");
      setUploading(false);
    }
  };

  const handlePublishVideo = () => selectedVideo && executeUpload({ title, description, tags: 'BAZAR TV' }, [selectedVideo], 'clips');
  const handlePublishPhotos = () => selectedPhotos.length > 0 && executeUpload({ title, description, audioTrackUrl: selectedAudioUrl || null }, selectedPhotos, 'clips');
  
  const handlePublishText = async () => {
    if (!textContent.trim()) return;
    setUploading(true);
    try {
      await addDoc(collection(db, 'clips'), {
        title: textContent.slice(0, 40) + '...', 
        description: textContent, 
        isTextPost: true, 
        bgColor: selectedBgColor, 
        videoUrl: '',
        userId: currentUser.uid, 
        publisherId: currentUser.uid, 
        publisherName: currentUser.name || 'Membro Bazar', 
        publisherAvatar: currentUser.profileImage || '',
        viewsCount: 0, 
        likedBy: [], 
        viewedBy: [], 
        createdAt: serverTimestamp()
      });
      onShowToast("✨ Publicação criada!");
      if (onPublishSuccess) onPublishSuccess();
      onClose();
    } catch { 
      onShowToast("Erro ao publicar."); 
    } finally { 
      setUploading(false); 
    }
  };

  // Cores dinâmicas baseadas no tema dia (branco/cinza claro) e noite (preto/zinc-950)
  const modalBg = isDay ? 'bg-white text-black' : 'bg-zinc-950 text-white';
  const borderCol = isDay ? 'border-zinc-200' : 'border-white/10';
  const inputPlaceholder = isDay ? 'placeholder:text-zinc-400 text-black' : 'placeholder:text-zinc-600 text-white';

  return (
    <div className={`fixed inset-0 z-[1000] ${modalBg} flex flex-col animate-fade-in touch-none`}>
      <input type="file" accept="video/*" ref={videoInputRef} onClick={(e) => (e.currentTarget.value = '')} onChange={handleVideoSelect} className="hidden" />
      <input type="file" accept="image/*" multiple ref={photosInputRef} onClick={(e) => (e.currentTarget.value = '')} onChange={handlePhotosSelect} className="hidden" />

      {step === 'camera' && (
        <div className="relative flex-1 flex flex-col bg-black overflow-hidden w-full h-full">
          <video ref={videoPreviewRef} autoPlay playsInline muted className="absolute inset-0 w-full h-full object-cover z-0" />
          <div className="absolute top-0 inset-x-0 p-5 flex items-center justify-between z-20 pt-12 bg-gradient-to-b from-black/60 to-transparent">
            <button onClick={onClose} className="p-2.5 bg-black/40 rounded-full backdrop-blur-md active:scale-95 text-white"><X size={22} /></button>
            <span className="text-xs font-black tracking-widest bg-black/50 px-4 py-1 rounded-full backdrop-blur-md text-white">CRIAR CONTEÚDO</span>
            <button className="p-2.5 bg-black/40 rounded-full backdrop-blur-md active:scale-95 text-white"><Settings size={22} /></button>
          </div>
          <div className="absolute left-6 top-1/3 flex flex-col gap-6 z-20 text-white drop-shadow-md">
            <button onClick={() => setStep('text-details')} className="flex flex-col items-center gap-1 opacity-90 active:scale-95">
              <div className="p-3 bg-black/50 backdrop-blur-md rounded-2xl border border-white/20"><Type size={22} /></div>
              <span className="text-[10px] font-bold">Texto</span>
            </button>
            <button onClick={() => photosInputRef.current?.click()} className="flex flex-col items-center gap-1 opacity-90 active:scale-95">
              <div className="p-3 bg-black/50 backdrop-blur-md rounded-2xl border border-white/20"><ImageIcon size={22} className="text-red-500" /></div>
              <span className="text-[10px] font-bold">Fotos</span>
            </button>
          </div>
          <div className="absolute bottom-10 inset-x-0 px-8 flex items-center justify-between z-20">
            <button onClick={() => photosInputRef.current?.click()} className="w-12 h-12 rounded-xl border-2 border-white/40 overflow-hidden bg-zinc-800/80 backdrop-blur-md flex items-center justify-center active:scale-95">
              {currentUser?.profileImage ? <img src={currentUser.profileImage} className="w-full h-full object-cover opacity-90" alt="" /> : <ImageIcon size={20} />}
            </button>
            <button onClick={() => videoInputRef.current?.click()} className="w-20 h-20 rounded-full border-4 border-white flex items-center justify-center p-1 active:scale-90 bg-red-600/35 backdrop-blur-sm shadow-2xl">
              <div className="w-full h-full bg-white rounded-full flex items-center justify-center"><Camera size={28} className="text-red-600" /></div>
            </button>
            <button onClick={() => videoInputRef.current?.click()} className="w-12 h-12 rounded-full bg-black/40 backdrop-blur-md flex items-center justify-center border border-white/20 active:scale-95 text-white"><RefreshCw size={22} /></button>
          </div>
        </div>
      )}

      {step === 'details' && videoPreviewUrl && (
        <div className={`flex-1 flex flex-col ${modalBg} relative`}>
          <div className={`p-4 pt-12 flex items-center justify-between border-b ${borderCol} backdrop-blur-xl z-20`}>
            <button onClick={() => setStep('camera')} className="active:scale-95"><X size={24} /></button>
            <h2 className="font-bold text-sm flex items-center gap-1"><Sparkles size={16} className="text-red-500" /> Detalhes do Vídeo</h2>
            <button onClick={handlePublishVideo} disabled={uploading} className="text-blue-500 font-bold text-sm disabled:opacity-50 active:scale-95">Publicar</button>
          </div>
          <div className="flex-1 overflow-y-auto p-5 space-y-6">
            <div className="flex gap-4">
              <div className="w-28 h-44 bg-black rounded-xl overflow-hidden relative shrink-0 border border-white/10 shadow-lg">
                <video src={videoPreviewUrl} className="w-full h-full object-cover" autoPlay loop controls playsInline />
              </div>
              <div className="flex-1 flex flex-col gap-3">
                <input type="text" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Título cativante..." className={`w-full bg-transparent border-none focus:outline-none font-medium text-sm ${inputPlaceholder}`} />
                <div className={`h-px w-full ${isDay ? 'bg-zinc-200' : 'bg-white/10'}`} />
                <textarea value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Legenda..." rows={4} className={`w-full bg-transparent border-none focus:outline-none text-xs resize-none ${inputPlaceholder}`} />
              </div>
            </div>
            
            {uploading && (
              <div className={`rounded-xl p-4 border space-y-2 ${isDay ? 'bg-zinc-100 border-zinc-200' : 'bg-zinc-900 border-white/5'}`}>
                <div className="flex justify-between text-xs font-bold">
                  <span className="flex items-center gap-1.5"><Loader2 size={14} className="animate-spin text-red-500" /> A publicar vídeo...</span>
                  <span className="text-red-500 font-mono">{progress}%</span>
                </div>
                <div className="w-full h-1.5 bg-black/20 rounded-full overflow-hidden">
                  <div className="h-full bg-blue-600 transition-all duration-300" style={{ width: `${progress}%` }} />
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ECRÃ DE FOTOS / SLIDESHOW (Para onde vem ao selecionar o som) */}
      {step === 'photos-details' && (
        <div className={`flex-1 flex flex-col ${modalBg} relative`}>
          <div className={`p-4 pt-12 flex items-center justify-between border-b ${borderCol} backdrop-blur-xl z-20`}>
            <button onClick={() => { stopAudio(); setStep('camera'); }} className="active:scale-95"><X size={24} /></button>
            <h2 className="font-bold text-sm flex items-center gap-1"><Sparkles size={16} className="text-red-500" /> Criar Slideshow ({photoPreviewUrls.length}/10)</h2>
            <button onClick={() => { stopAudio(); handlePublishPhotos(); }} disabled={uploading || photoPreviewUrls.length === 0} className="text-blue-500 font-bold text-sm disabled:opacity-50 active:scale-95">Publicar</button>
          </div>

          <div className="flex-1 overflow-y-auto p-5 space-y-5">
            {photoPreviewUrls.length === 0 ? (
              <div className={`w-full h-64 border-2 border-dashed rounded-3xl flex flex-col items-center justify-center gap-3 cursor-pointer transition-all ${isDay ? 'border-zinc-300 bg-zinc-50 hover:bg-zinc-100 text-zinc-500' : 'border-zinc-800 bg-zinc-900/50 hover:bg-zinc-900 text-zinc-400'}`} onClick={() => photosInputRef.current?.click()}>
                <div className="w-14 h-14 rounded-2xl bg-red-600/10 text-red-600 flex items-center justify-center"><ImageIcon size={28} /></div>
                <div className="text-center">
                  <p className="font-bold text-sm">Seleciona as tuas fotografias</p>
                  <p className="text-[11px] text-zinc-400 mt-0.5">Clica para carregar fotos para o slideshow</p>
                </div>
              </div>
            ) : (
              <div className="relative w-full h-64 bg-black rounded-2xl overflow-hidden shadow-xl border border-white/10 flex items-center justify-center group">
                <img src={photoPreviewUrls[activePhotoIdx]} alt="Preview" className="w-full h-full object-contain" />
                
                {photoPreviewUrls.length > 1 && (
                  <>
                    {activePhotoIdx > 0 && <button onClick={() => setActivePhotoIdx(p => p - 1)} className="absolute left-3 p-2 rounded-full bg-black/60 text-white"><ChevronLeft size={18} /></button>}
                    {activePhotoIdx < photoPreviewUrls.length - 1 && <button onClick={() => setActivePhotoIdx(p => p + 1)} className="absolute right-3 p-2 rounded-full bg-black/60 text-white"><ChevronRight size={18} /></button>}
                  </>
                )}
                <button onClick={() => removePhoto(activePhotoIdx)} className="absolute top-3 right-3 p-2 rounded-full bg-red-600 text-white cursor-pointer"><Trash2 size={16} /></button>

                {selectedAudioUrl && (
                  <button onClick={toggleMainPreview} className="absolute bottom-3 right-3 p-3 rounded-full bg-black/70 backdrop-blur-md text-white shadow-lg border border-white/10 active:scale-90 transition-transform">
                    {isMainPreviewPlaying ? <Volume2 size={20} className="text-red-500 animate-pulse" /> : <VolumeX size={20} />}
                  </button>
                )}
              </div>
            )}

            <div className="flex gap-2 overflow-x-auto pb-2">
              {photoPreviewUrls.map((url, idx) => (
                <div key={idx} onClick={() => setActivePhotoIdx(idx)} className={`w-14 h-16 rounded-xl overflow-hidden shrink-0 border-2 cursor-pointer transition-all ${activePhotoIdx === idx ? 'border-red-500 scale-105' : 'border-transparent opacity-60'}`}>
                  <img src={url} className="w-full h-full object-cover" alt="" />
                </div>
              ))}
              
              {selectedPhotos.length < 10 && (
                <button 
                  onClick={() => photosInputRef.current?.click()} 
                  className={`w-14 h-16 rounded-xl overflow-hidden shrink-0 border-2 border-dashed flex items-center justify-center transition-all ${isDay ? 'border-zinc-400 bg-zinc-200 text-zinc-500 hover:text-black hover:border-black' : 'border-zinc-600 bg-zinc-800 text-zinc-400 hover:text-white hover:border-white'}`}
                >
                  <Plus size={24} />
                </button>
              )}
            </div>

            {/* Caixa indicativa do som selecionado que veio do AudioDetailsModal */}
            <div className="space-y-2">
              <label className={`text-xs font-bold flex items-center gap-1.5 ${isDay ? 'text-zinc-600' : 'text-zinc-400'}`}>
                <Music size={14} className="text-red-500" /> Música de Fundo Selecionada
              </label>
              
              <div className={`w-full flex items-center justify-between border rounded-2xl p-3.5 text-xs font-bold shadow-sm ${isDay ? 'bg-zinc-100 border-zinc-300 text-black' : 'bg-zinc-900 border-white/10 text-white'}`}>
                <div className="flex items-center gap-2.5 overflow-hidden">
                  <div className="w-8 h-8 rounded-full bg-red-600/20 text-red-500 flex items-center justify-center shrink-0"><Music size={16} /></div>
                  <span className="truncate">{selectedAudioName}</span>
                </div>
                <button onClick={() => setIsMusicModalOpen(true)} className="text-[11px] text-blue-500 font-semibold shrink-0 cursor-pointer">Alterar</button>
              </div>
            </div>

            <div className="space-y-3">
              <input type="text" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Título da publicação..." className={`w-full bg-transparent border-b pb-2 text-sm outline-none ${borderCol} ${inputPlaceholder}`} />
              <textarea value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Legenda..." rows={2} className={`w-full bg-transparent text-xs outline-none resize-none ${inputPlaceholder}`} />
            </div>

            {uploading && (
              <div className={`rounded-xl p-4 border space-y-2 ${isDay ? 'bg-zinc-100 border-zinc-200' : 'bg-zinc-900 border-white/5'}`}>
                <div className="flex justify-between text-xs font-bold">
                  <span className="flex items-center gap-1.5"><Loader2 size={14} className="animate-spin text-red-500" /> A publicar fotos...</span>
                  <span className="text-red-500 font-mono">{progress}%</span>
                </div>
                <div className="w-full h-1.5 bg-black/20 rounded-full overflow-hidden">
                  <div className="h-full bg-blue-600 transition-all duration-300" style={{ width: `${progress}%` }} />
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Modal Interno de Pesquisa de Música */}
      {isMusicModalOpen && (
        <div className="fixed inset-0 z-[1100] bg-black/80 backdrop-blur-md flex flex-col justify-end animate-fade-in">
          <div className={`w-full h-[85vh] rounded-t-[32px] p-6 flex flex-col shadow-2xl animate-slide-up ${modalBg}`}>
            
            <div className="flex items-center justify-between pb-4">
              <div className="flex items-center gap-2">
                <Music size={20} className="text-red-500" />
                <h3 className="font-bold text-base">Selecionar Outra Música</h3>
              </div>
              <button onClick={() => { stopAudio(); setIsMusicModalOpen(false); }} className="p-2 rounded-full bg-zinc-800/50 hover:bg-zinc-800 text-zinc-300"><X size={18} /></button>
            </div>

            <div className="relative mb-4">
              <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-zinc-400" />
              <input 
                type="text" 
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Pesquisar artistas ou músicas..." 
                className={`w-full pl-11 pr-4 py-3.5 rounded-2xl text-xs font-medium outline-none transition-all ${isDay ? 'bg-zinc-100 focus:bg-white focus:border-red-500 border border-transparent' : 'bg-white/5 focus:bg-white/10 border border-white/5 text-white'}`}
              />
            </div>

            <div className="flex-1 overflow-y-auto space-y-2.5 pb-10">
              {isSearching ? (
                <div className="flex flex-col items-center justify-center py-10 gap-3">
                  <Loader2 size={24} className="animate-spin text-red-500" />
                  <p className="text-xs text-zinc-500">A procurar músicas...</p>
                </div>
              ) : apiTracks.length === 0 ? (
                <p className="text-center text-xs text-zinc-500 py-10">Nenhuma música encontrada.</p>
              ) : (
                apiTracks.map(track => {
                  const isSelected = selectedAudioUrl === track.url;
                  const isPlaying = playingTrackId === track.id;

                  return (
                    <div key={track.id} onClick={() => { setSelectedAudioUrl(track.url); setSelectedAudioName(track.name); stopAudio(); setIsMusicModalOpen(false); }} className={`flex items-center justify-between p-2.5 rounded-2xl border cursor-pointer transition-all ${isSelected ? 'border-red-500 bg-red-500/10' : (isDay ? 'border-zinc-200 hover:bg-zinc-100' : 'border-white/5 hover:bg-zinc-900')}`}>
                      <div className="flex items-center gap-3">
                        <div className="relative w-12 h-12 rounded-xl overflow-hidden shadow-sm shrink-0">
                          <img src={track.cover} alt="Capa" className="w-full h-full object-cover" />
                          <button type="button" onClick={(e) => { e.stopPropagation(); isPlaying ? stopAudio() : playAudio(track.url, track.id); }} className="absolute inset-0 bg-black/40 flex items-center justify-center text-white opacity-0 hover:opacity-100 transition-opacity">
                            {isPlaying ? <Pause size={18} /> : <Play size={18} className="ml-0.5" />}
                          </button>
                        </div>
                        <div className="flex-1 max-w-[200px]">
                          <p className="font-bold text-xs truncate">{track.name}</p>
                          <p className="text-[10px] text-zinc-400 truncate">{track.author}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        {isPlaying && <Volume2 size={16} className="text-red-500 animate-pulse" />}
                        {isSelected && <div className="w-6 h-6 rounded-full bg-red-500 text-white flex items-center justify-center"><Check size={14} /></div>}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {step === 'text-details' && (
        <div className={`fixed inset-0 z-[1100] flex flex-col ${selectedBgColor} text-white p-6`}>
          <div className="pt-10 flex items-center justify-between z-20">
            <button onClick={() => setStep('camera')} className="p-2 bg-black/30 rounded-full"><X size={20} /></button>
            <h2 className="font-bold text-sm">Criar Story de Texto</h2>
            <button onClick={handlePublishText} disabled={uploading || !textContent.trim()} className="text-blue-400 font-bold text-sm disabled:opacity-40">Publicar</button>
          </div>
          <div className="flex-1 flex items-center justify-center my-auto">
            <textarea value={textContent} onChange={(e) => setTextContent(e.target.value)} placeholder="Escreve o teu pensamento..." rows={5} className="w-full bg-transparent border-none text-center text-white text-xl font-bold outline-none placeholder:text-white/55 resize-none" autoFocus />
          </div>
          <div className="pb-12 space-y-2">
            <p className="text-[11px] font-bold text-white/70 flex items-center gap-1"><Palette size={14} /> Escolhe o fundo</p>
            <div className="flex gap-3 overflow-x-auto pb-2">
              {BG_COLORS.map((bg, idx) => (
                <button key={idx} onClick={() => setSelectedBgColor(bg)} className={`w-9 h-9 rounded-full ${bg} border-2 ${selectedBgColor === bg ? 'border-white scale-110' : 'border-transparent opacity-70'}`} />
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};