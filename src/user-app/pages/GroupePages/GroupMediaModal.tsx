// components/GroupMediaModal.tsx — Bazar TV Group Media Viewer
import React from 'react';
import { X, Download, FileText } from 'lucide-react';

interface GroupMediaModalProps {
  mediaUrl: string | null;
  mediaType?: 'image' | 'pdf' | 'file' | 'video';
  fileName?: string;
  onClose: () => void;
  isDay: boolean;
}

export const GroupMediaModal: React.FC<GroupMediaModalProps> = ({
  mediaUrl,
  mediaType = 'image',
  fileName,
  onClose,
  isDay,
}) => {
  if (!mediaUrl) return null;

  return (
    <div className="fixed inset-0 z-[1250] bg-black/95 backdrop-blur-xl flex flex-col items-center justify-center p-4">
      <button
        onClick={onClose}
        className="absolute top-5 right-5 p-3 rounded-full bg-white/10 text-white hover:bg-white/20 z-20 active:scale-95 transition"
      >
        <X size={20} />
      </button>

      <div className="relative max-w-4xl max-h-[85vh] w-full h-full flex items-center justify-center p-2">
        {mediaType === 'video' ? (
          <video src={mediaUrl} controls autoPlay playsInline className="max-w-full max-h-full rounded-2xl shadow-2xl" />
        ) : mediaType === 'pdf' ? (
          <div className="flex flex-col items-center justify-center p-8 bg-zinc-900 border border-zinc-800 rounded-3xl text-white text-center">
            <FileText size={48} className="text-red-500 mb-3" />
            <p className="font-bold text-sm mb-1">{fileName || 'Documento PDF'}</p>
            <a
              href={mediaUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-4 px-6 py-2.5 rounded-full bg-red-600 text-white text-xs font-black flex items-center gap-2 shadow"
            >
              <Download size={14} /> Abrir Documento
            </a>
          </div>
        ) : (
          <img src={mediaUrl} alt="" className="max-w-full max-h-full object-contain rounded-2xl shadow-2xl" />
        )}
      </div>
    </div>
  );
};