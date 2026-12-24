// components/GroupStoryViewer.tsx — Bazar TV Group Story Visualizer
import React from 'react';
import { X, Sparkles } from 'lucide-react';

interface GroupStoryData {
  mediaUrl: string;
  mediaType: 'image' | 'video';
  caption?: string;
  senderName: string;
  createdAt?: any;
}

interface GroupStoryViewerProps {
  story: GroupStoryData | null;
  onClose: () => void;
  isDay: boolean;
}

export const GroupStoryViewer: React.FC<GroupStoryViewerProps> = ({
  story,
  onClose,
}) => {
  if (!story) return null;

  return (
    <div className="fixed inset-0 z-[1200] bg-black flex items-center justify-center">
      <button
        onClick={onClose}
        className="absolute top-5 right-5 z-30 p-3 rounded-full bg-white/10 text-white hover:bg-white/20 active:scale-95 transition"
      >
        <X size={20} />
      </button>

      {story.mediaType === 'video' ? (
        <video src={story.mediaUrl} controls autoPlay playsInline className="max-h-full max-w-full object-contain" />
      ) : (
        <img src={story.mediaUrl} alt="" className="max-h-full max-w-full object-contain" />
      )}

      <div className="absolute left-5 right-5 bottom-8 p-4 rounded-3xl bg-black/60 backdrop-blur-md text-white border border-white/10 flex items-start gap-3">
        <Sparkles size={18} className="text-red-500 shrink-0 mt-0.5" />
        <div className="min-w-0 flex-1">
          <p className="font-black text-xs text-red-400">Story de {story.senderName}</p>
          {story.caption && <p className="text-xs text-white/90 mt-1 break-words">{story.caption}</p>}
        </div>
      </div>
    </div>
  );
};