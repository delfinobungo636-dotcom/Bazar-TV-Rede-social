// components/GroupPhotoModal.tsx — Bazar TV Group Avatar Hub
import React, { useState, useRef } from 'react';
import { X, Camera, Loader2, Upload } from 'lucide-react';
import { db, storage } from '../../../shared/services/firebase';
import { doc, updateDoc, serverTimestamp } from 'firebase/firestore';
import { ref, uploadBytesResumable, getDownloadURL } from 'firebase/storage';

interface GroupPhotoModalProps {
  isOpen: boolean;
  onClose: () => void;
  groupId: string;
  currentAvatar?: string;
  isDay: boolean;
  showToast: (msg: string) => void;
}

export const GroupPhotoModal: React.FC<GroupPhotoModalProps> = ({
  isOpen,
  onClose,
  groupId,
  currentAvatar,
  isDay,
  showToast,
}) => {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const modalBg = isDay ? 'bg-white text-black' : 'bg-[#0a0a0a] text-white';
  const borderClass = isDay ? 'border-zinc-200' : 'border-zinc-800';
  const mutedClass = isDay ? 'text-zinc-500' : 'text-zinc-400';

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSelectedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
  };

  const handleUpload = async () => {
    if (!selectedFile || uploading) return;

    setUploading(true);
    try {
      const storageRef = ref(storage, `groups/${groupId}/avatar_${Date.now()}_${selectedFile.name}`);
      const uploadTask = uploadBytesResumable(storageRef, selectedFile);

      uploadTask.on(
        'state_changed',
        undefined,
        (error) => {
          console.error(error);
          setUploading(false);
          showToast('Erro no upload da imagem.');
        },
        async () => {
          const downloadUrl = await getDownloadURL(uploadTask.snapshot.ref);

          await updateDoc(doc(db, 'groups', groupId), {
            avatarUrl: downloadUrl,
            updatedAt: serverTimestamp(),
          });

          setUploading(false);
          showToast('Foto do grupo atualizada com sucesso!');
          onClose();
        }
      );
    } catch (e) {
      console.error(e);
      setUploading(false);
      showToast('Erro ao atualizar foto.');
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[1150] bg-black/80 backdrop-blur-xl flex items-center justify-center p-4">
      <div className={`w-full max-w-sm rounded-3xl border p-5 shadow-2xl ${modalBg} ${borderClass}`}>
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-black text-sm">Atualizar Foto do Grupo</h2>
          <button onClick={onClose} className={`p-2 rounded-full ${isDay ? 'bg-zinc-100' : 'bg-zinc-900'}`}>
            <X size={16} />
          </button>
        </div>

        <input ref={fileInputRef} type="file" accept="image/*" onChange={handleFileChange} className="hidden" />

        <div className="flex flex-col items-center justify-center py-4">
          <button
            onClick={() => fileInputRef.current?.click()}
            className="w-28 h-28 rounded-full overflow-hidden border-2 border-dashed border-red-500 flex items-center justify-center relative group shadow-inner"
          >
            <img
              src={previewUrl || currentAvatar || 'https://images.unsplash.com/photo-1574267432553-4b4628081c31?q=80&w=2031'}
              alt=""
              className="w-full h-full object-cover group-hover:opacity-50 transition"
            />
            <div className="absolute inset-0 flex items-center justify-center bg-black/40 opacity-0 group-hover:opacity-100 transition">
              <Camera size={24} className="text-white" />
            </div>
          </button>
          <p className={`text-[10px] mt-2 ${mutedClass}`}>Clica na imagem para escolher nova foto</p>
        </div>

        <button
          onClick={handleUpload}
          disabled={!selectedFile || uploading}
          className="w-full mt-2 py-3 rounded-2xl bg-red-600 hover:bg-red-700 text-white text-xs font-black flex items-center justify-center gap-2 disabled:opacity-50 shadow transition"
        >
          {uploading ? <Loader2 size={16} className="animate-spin" /> : <Upload size={16} />}
          {uploading ? 'A guardar...' : 'Guardar Nova Foto'}
        </button>
      </div>
    </div>
  );
};