// ============================================================================
// StoryCreator.tsx — Bazar TV Enterprise Fullscreen Studio Pro
// ============================================================================
import React, { useState, useRef } from 'react';
import { X, UploadCloud, Type, Loader2, RotateCw, Sparkles, Palette, Clock } from 'lucide-react';
import { db, storage } from '../../shared/services/firebase';
import { collection, addDoc, serverTimestamp } from 'firebase/firestore';
import { ref, uploadBytesResumable, getDownloadURL } from 'firebase/storage';

interface StoryCreatorProps {
  isOpen: boolean;
  onClose: () => void;
  user: any;
  onShowToast: (msg: string) => void;
  isDay?: boolean;
}

const BG_GRADIENTS = [
  'bg-gradient-to-br from-red-600 via-rose-800 to-black',
  'bg-gradient-to-br from-blue-600 via-indigo-900 to-black',
  'bg-gradient-to-br from-purple-600 via-pink-800 to-black',
  'bg-gradient-to-br from-emerald-600 via-teal-950 to-black',
  'bg-gradient-to-br from-amber-500 via-orange-800 to-black',
  'bg-gradient-to-br from-zinc-900 via-zinc-800 to-black'
];

export const StoryCreator: React.FC<StoryCreatorProps> = ({ isOpen, onClose, user, onShowToast, isDay = true }) => {
  const [activeTab, setActiveTab] = useState<'media' | 'text'>('media');
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [mediaType, setMediaType] = useState<'image' | 'video'>('image');
  const [caption, setCaption] = useState('');
  const [textContent, setTextContent] = useState('');
  const [selectedBg, setSelectedBg] = useState(BG_GRADIENTS[0]);
  const [rotation, setRotation] = useState(0);
  const [filter, setFilter] = useState<'none' | 'grayscale' | 'sepia' | 'contrast'>('none');
  
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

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
          onShowToast('O vídeo excede o limite estrito de 30 segundos.');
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

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (activeTab === 'media' && !file) {
      onShowToast("Seleciona uma imagem ou vídeo para publicar.");
      return;
    }
    if (activeTab === 'text' && !textContent.trim()) {
      onShowToast("Escreve alguma coisa no teu story de texto.");
      return;
    }
    if (!user?.uid) return;

    setUploading(true);
    setProgress(0);

    try {
      let downloadURL = '';
      if (activeTab === 'media' && file) {
        const extension = file.name.split('.').pop();
        const storageRef = ref(storage, `stories/${user.uid}/${Date.now()}_story.${extension}`);
        const uploadTask = uploadBytesResumable(storageRef, file);

        await new Promise((resolve, reject) => {
          uploadTask.on(
            'state_changed',
            (snap) => setProgress(Math.round((snap.bytesTransferred / snap.totalBytes) * 100)),
            (err) => reject(err),
            async () => {
              downloadURL = await getDownloadURL(uploadTask.snapshot.ref);
              resolve(true);
            }
          );
        });
      }

      const now = new Date();
      const expiresAtDate = new Date(now.getTime() + 24 * 60 * 60 * 1000);

      await addDoc(collection(db, 'stories'), {
        userId: user.uid,
        userName: user.name || user.displayName || 'Membro Bazar',
        userAvatar: user.profileImage || user.photoURL || '',
        mediaUrl: downloadURL || null,
        mediaType: activeTab === 'text' ? 'text' : mediaType,
        caption: activeTab === 'media' ? caption.trim() : null,
        textContent: activeTab === 'text' ? textContent.trim() : null,
        bgColor: activeTab === 'text' ? selectedBg : null,
        rotation: activeTab === 'media' ? rotation : 0,
        filter: activeTab === 'media' ? filter : 'none',
        viewedBy: [],
        reactions: {},
        comments: [],
        createdAt: serverTimestamp(),
        createdAtFormatted: now.toLocaleString('pt-PT', { dateStyle: 'short', timeStyle: 'short' }),
        expiresAt: expiresAtDate,
        expiresAtFormatted: expiresAtDate.toLocaleString('pt-PT', { dateStyle: 'short', timeStyle: 'short' })
      });

      onShowToast("✨ Story publicado com sucesso! Expira em 24h.");
      resetState();
      onClose();
    } catch (e) {
      console.error(e);
      onShowToast("Falha ao publicar story.");
      setUploading(false);
    }
  };

  const resetState = () => {
    setFile(null);
    setPreviewUrl(null);
    setCaption('');
    setTextContent('');
    setRotation(0);
    setFilter('none');
    setUploading(false);
    setProgress(0);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleClose = () => {
    resetState();
    onClose();
  };

  const getFilterClass = () => {
    switch (filter) {
      case 'grayscale': return 'grayscale';
      case 'sepia': return 'sepia';
      case 'contrast': return 'contrast-125';
      default: return '';
    }
  };

  return (
    <div className="fixed inset-0 z-[2200] flex flex-col items-center justify-center p-0 md:p-4 select-none bg-black/95 backdrop-blur-3xl animate-fade-in">
      <div className="w-full h-full md:max-w-[420px] md:h-[94vh] md:rounded-[40px] overflow-hidden shadow-2xl flex flex-col bg-zinc-950 border border-white/10 relative">
        
        {/* Top Floating Header */}
        <div className="absolute top-0 inset-x-0 p-4 pt-12 md:pt-4 flex items-center justify-between z-30 bg-gradient-to-b from-black/80 via-black/40 to-transparent">
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-full bg-red-600/20 text-red-500 flex items-center justify-center border border-red-500/30">
              <Sparkles size={18} />
            </div>
            <div>
              <h2 className="text-sm font-black tracking-wide text-white">Story Studio Pro</h2>
              <p className="text-[10px] text-zinc-400 flex items-center gap-1"><Clock size={10} /> Expira em 24 horas</p>
            </div>
          </div>
          <button onClick={handleClose} disabled={uploading} className="p-2.5 rounded-full bg-white/10 hover:bg-white/20 text-white transition-all active:scale-95">
            <X size={20} />
          </button>
        </div>

        {/* Studio Body (Fullscreen Immersive Space) */}
        <div className="flex-1 relative flex flex-col items-center justify-center overflow-hidden bg-black pt-20 pb-28">
          
          {activeTab === 'media' ? (
            <div className="w-full h-full flex flex-col items-center justify-center p-4">
              {!previewUrl ? (
                <label className="border-2 border-dashed border-zinc-700 hover:border-red-500 rounded-[32px] p-8 flex flex-col items-center justify-center cursor-pointer transition-all group w-full max-w-sm h-full max-h-[480px] bg-zinc-900/50 backdrop-blur-md">
                  <input type="file" accept="image/*,video/mp4,video/quicktime" onChange={handleFileChange} ref={fileInputRef} className="hidden" />
                  <div className="w-20 h-20 rounded-3xl bg-red-600/10 text-red-500 flex items-center justify-center mb-4 group-hover:scale-110 transition-transform border border-red-500/20">
                    <UploadCloud size={36} />
                  </div>
                  <p className="font-black text-base text-white">Selecionar Multimédia</p>
                  <p className="text-xs text-zinc-400 mt-1 text-center">Fotos ou Vídeos (Até 30 segundos)</p>
                </label>
              ) : (
                <div className="relative w-full h-full max-h-[68vh] rounded-3xl overflow-hidden bg-black flex items-center justify-center shadow-2xl">
                  {mediaType === 'video' ? (
                    <video src={previewUrl} autoPlay loop muted playsInline style={{ transform: `rotate(${rotation}deg)` }} className={`w-full h-full object-cover transition-transform duration-300 ${getFilterClass()}`} />
                  ) : (
                    <img src={previewUrl} alt="Preview" style={{ transform: `rotate(${rotation}deg)` }} className={`w-full h-full object-cover transition-transform duration-300 ${getFilterClass()}`} />
                  )}

                  {/* Quick Edit Overlay Toolbar */}
                  <div className="absolute top-4 right-4 flex items-center gap-2 z-30">
                    <button onClick={() => setRotation((prev) => (prev + 90) % 360)} title="Rodar 90º" className="p-2.5 bg-black/60 backdrop-blur-md rounded-full text-white hover:bg-black transition-colors"><RotateCw size={16} /></button>
                    <button onClick={() => { setPreviewUrl(null); setFile(null); }} title="Remover" className="p-2.5 bg-red-600/80 backdrop-blur-md rounded-full text-white hover:bg-red-600 transition-colors"><X size={16} /></button>
                  </div>

                  {/* Filter Pills */}
                  {mediaType === 'image' && (
                    <div className="absolute bottom-4 inset-x-4 flex justify-center gap-2 z-30 overflow-x-auto py-1">
                      {['none', 'grayscale', 'sepia', 'contrast'].map((f) => (
                        <button key={f} onClick={() => setFilter(f as any)} className={`px-3 py-1.5 rounded-full text-[11px] font-bold backdrop-blur-md transition-all ${filter === f ? 'bg-red-600 text-white shadow-lg' : 'bg-black/60 text-zinc-300 hover:text-white'}`}>
                          {f === 'none' ? 'Normal' : f === 'grayscale' ? 'P&B' : f === 'sepia' ? 'Sépia' : 'Contraste'}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {previewUrl && (
                <div className="w-full px-4 mt-3">
                  <input type="text" maxLength={80} placeholder="Adiciona uma legenda opcional..." value={caption} onChange={(e) => setCaption(e.target.value)} className="w-full bg-zinc-900 border border-zinc-800 rounded-xl py-3 px-4 text-xs text-white placeholder-zinc-500 outline-none focus:border-white transition-colors" />
                </div>
              )}
            </div>
          ) : (
            <div className={`w-full h-full ${selectedBg} p-8 flex flex-col justify-between relative shadow-2xl`}>
              <div className="flex items-center justify-between text-white/80 pt-16">
                <span className="text-[11px] font-black tracking-widest uppercase">Bazar Typography Story</span>
                <Palette size={18} />
              </div>
              <div className="flex-1 flex items-center justify-center px-4">
                <textarea maxLength={250} value={textContent} onChange={(e) => setTextContent(e.target.value)} placeholder="O que se passa hoje? Escreve aqui..." className="w-full bg-transparent text-white placeholder-white/40 text-center font-black text-2xl md:text-3xl outline-none resize-none drop-shadow-xl leading-snug" rows={6} />
              </div>
              <div className="flex items-center justify-center gap-2.5 pb-6">
                {BG_GRADIENTS.map((bg, idx) => (
                  <button key={idx} onClick={() => setSelectedBg(bg)} className={`w-8 h-8 rounded-full ${bg} border-2 ${selectedBg === bg ? 'border-white scale-110 shadow-lg' : 'border-transparent opacity-70'} transition-all`} />
                ))}
              </div>
            </div>
          )}

        </div>

        {/* Floating Bottom Action Bar & Mode Switcher */}
        <div className="absolute bottom-0 inset-x-0 p-4 bg-gradient-to-t from-black via-black/80 to-transparent z-30 space-y-3">
          
          {/* Mode Switcher Tabs */}
          <div className="flex p-1 bg-white/10 rounded-full max-w-xs mx-auto backdrop-blur-md border border-white/10">
            <button onClick={() => setActiveTab('media')} className={`flex-1 py-1.5 rounded-full text-xs font-bold transition-all ${activeTab === 'media' ? 'bg-white text-black shadow-md' : 'text-zinc-400 hover:text-white'}`}>Multimédia</button>
            <button onClick={() => setActiveTab('text')} className={`flex-1 py-1.5 rounded-full text-xs font-bold transition-all ${activeTab === 'text' ? 'bg-white text-black shadow-md' : 'text-zinc-400 hover:text-white'}`}>Texto</button>
          </div>

          {uploading && (
            <div className="w-full h-1.5 bg-zinc-800 rounded-full overflow-hidden">
              <div className="h-full bg-gradient-to-r from-red-600 to-indigo-500 transition-all duration-300" style={{ width: `${progress}%` }} />
            </div>
          )}

          <button onClick={handlePublish} disabled={uploading || (activeTab === 'media' && !file) || (activeTab === 'text' && !textContent.trim())} className="w-full py-4 rounded-full font-black text-xs bg-red-600 hover:bg-red-700 text-white shadow-[0_0_20px_rgba(220,38,38,0.4)] disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 transition-all active:scale-95">
            {uploading ? <><Loader2 size={16} className="animate-spin" /> A Publicar ({progress}%)...</> : 'Partilhar Story no Bazar'}
          </button>
        </div>

      </div>
    </div>
  );
};