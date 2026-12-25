// ============================================================================
// GroupChatBox.tsx — Bazar Social Group Chat (Texto, Vídeos Curtos, Fotos, Áudio & PDF)
// ============================================================================
import React, { useRef, useEffect, useState } from 'react';
import {
  Image as ImageIcon,
  FileText,
  Download,
  Send,
  Loader2,
  CheckCheck,
  MessageCircle,
  Mic,
  Square,
  Film,
  Volume2,
  Paperclip,
} from 'lucide-react';

export interface GroupMessage {
  id: string;
  text?: string;
  mediaUrl?: string;
  mediaType?: 'image' | 'video' | 'audio' | 'pdf' | 'file';
  fileName?: string;
  senderId: string;
  senderName: string;
  senderAvatar?: string;
  timestamp: any;
}

interface GroupChatBoxProps {
  messages: GroupMessage[];
  myUid: string;
  isDay: boolean;
  newMessage: string;
  setNewMessage: (val: string) => void;
  onSendMessage: (e?: React.FormEvent) => void;
  sending: boolean;
  uploadingMedia: boolean;
  onFileUpload: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onVoiceNoteUpload?: (file: File) => void;
  onOpenLightbox: (url: string) => void;
}

const formatMsgTime = (timestamp: any): string =>
  timestamp?.toDate
    ? timestamp.toDate().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    : 'agora';

const formatDuration = (sec: number): string => {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
};

export const GroupChatBox: React.FC<GroupChatBoxProps> = ({
  messages,
  myUid,
  isDay,
  newMessage,
  setNewMessage,
  onSendMessage,
  sending,
  uploadingMedia,
  onFileUpload,
  onVoiceNoteUpload,
  onOpenLightbox,
}) => {
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const mediaInputRef = useRef<HTMLInputElement>(null);
  const docInputRef = useRef<HTMLInputElement>(null);
  const audioInputRef = useRef<HTMLInputElement>(null);

  const [isRecording, setIsRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);

  const borderClass = isDay ? 'border-zinc-200' : 'border-zinc-800';
  const inputBgClass = isDay
    ? 'bg-zinc-100 border-zinc-200 text-black'
    : 'bg-zinc-900 border-zinc-800 text-white';
  const mutedClass = isDay ? 'text-zinc-500' : 'text-zinc-400';

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  const stopRecording = () => {
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
    }
    setIsRecording(false);
  };

  const handleToggleVoiceRecord = async () => {
    if (isRecording) {
      stopRecording();
      return;
    }

    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined' || !onVoiceNoteUpload) {
      audioInputRef.current?.click();
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      chunksRef.current = [];
      const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : MediaRecorder.isTypeSupported('audio/mp4')
        ? 'audio/mp4'
        : 'audio/webm';

      const recorder = new MediaRecorder(stream, { mimeType });
      recorderRef.current = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunksRef.current.push(ev.data);
      };

      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
        const blob = new Blob(chunksRef.current, { type: mimeType });
        if (blob.size > 0) {
          const ext = mimeType.includes('mp4') ? 'm4a' : 'webm';
          const file = new File([blob], `voz_${Date.now()}.${ext}`, { type: mimeType });
          onVoiceNoteUpload(file);
        }
        setRecordSeconds(0);
      };

      recorder.start(250);
      setIsRecording(true);
      setRecordSeconds(0);
      timerRef.current = window.setInterval(() => {
        setRecordSeconds((prev) => {
          if (prev >= 119) {
            stopRecording();
            return 120;
          }
          return prev + 1;
        });
      }, 1000);
    } catch {
      audioInputRef.current?.click();
    }
  };

  return (
    <>
      <main className={`flex-1 overflow-y-auto p-4 space-y-4 ${isDay ? 'bg-[#f0f2f5]' : 'bg-[#070707]'}`}>
        {messages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center opacity-70 px-6">
            <MessageCircle size={42} className="mb-2 text-red-500" />
            <p className="text-xs font-black">Esta comunidade ainda está silenciosa.</p>
            <p className={`text-[11px] mt-1 ${mutedClass}`}>
              Envia uma mensagem, vídeo curto, foto ou nota de voz para começar.
            </p>
          </div>
        ) : (
          messages.map((msg, i) => {
            const isMe = msg.senderId === myUid;
            const showAvatar = !isMe && (i === 0 || messages[i - 1].senderId !== msg.senderId);

            return (
              <div key={msg.id} className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}>
                {showAvatar && (
                  <span className={`text-[10px] font-bold ml-10 mb-1 ${mutedClass}`}>
                    {msg.senderName}
                  </span>
                )}

                <div className="flex gap-2 max-w-[86%]">
                  {!isMe && (
                    <div className="w-8 h-8 rounded-full bg-zinc-800 shrink-0 overflow-hidden flex items-center justify-center text-white text-[10px] font-bold mt-auto">
                      {showAvatar &&
                        (msg.senderAvatar ? (
                          <img
                            src={msg.senderAvatar}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                            alt=""
                          />
                        ) : (
                          msg.senderName.charAt(0).toUpperCase()
                        ))}
                    </div>
                  )}

                  <div className="flex flex-col">
                    <div
                      className={`p-3 rounded-2xl text-xs shadow-sm ${
                        isMe
                          ? 'bg-red-600 text-white rounded-br-sm'
                          : isDay
                          ? 'bg-white text-black rounded-bl-sm border border-zinc-200'
                          : 'bg-zinc-900 text-white rounded-bl-sm border border-zinc-800'
                      }`}
                    >
                      {msg.mediaType === 'image' && msg.mediaUrl && (
                        <button
                          type="button"
                          className="rounded-xl overflow-hidden mb-1 max-w-xs block cursor-pointer"
                          onClick={() => onOpenLightbox(msg.mediaUrl!)}
                        >
                          <img
                            src={msg.mediaUrl}
                            alt=""
                            referrerPolicy="no-referrer"
                            className="w-full max-h-72 object-cover rounded-xl"
                          />
                        </button>
                      )}

                      {msg.mediaType === 'video' && msg.mediaUrl && (
                        <div className="rounded-xl overflow-hidden mb-1 max-w-[260px] bg-black border border-white/10">
                          <video
                            src={msg.mediaUrl}
                            controls
                            playsInline
                            preload="metadata"
                            className="w-full max-h-80 object-contain"
                          />
                          <div className="px-2.5 py-1.5 flex items-center gap-1.5 text-[10px] text-white/80 bg-black/70">
                            <Film size={11} className="text-red-400" />
                            <span className="truncate">{msg.fileName || 'Vídeo curto'}</span>
                          </div>
                        </div>
                      )}

                      {msg.mediaType === 'audio' && msg.mediaUrl && (
                        <div className="flex flex-col gap-1.5 min-w-[220px]">
                          <div className="flex items-center gap-1.5 text-[10px] font-bold opacity-90">
                            <Volume2 size={13} />
                            <span className="truncate">{msg.fileName || 'Mensagem de Áudio'}</span>
                          </div>
                          <audio src={msg.mediaUrl} controls preload="metadata" className="w-full h-9" />
                        </div>
                      )}

                      {msg.mediaType === 'pdf' && msg.mediaUrl && (
                        <a
                          href={msg.mediaUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center gap-2 p-2.5 rounded-xl bg-black/20 hover:bg-black/30 text-white"
                        >
                          <FileText size={20} className="text-red-300 shrink-0" />
                          <div className="min-w-0 flex-1 text-left">
                            <p className="font-bold truncate">{msg.fileName || 'Documento PDF'}</p>
                            <p className="text-[9px] text-white/75">Abrir documento</p>
                          </div>
                          <Download size={14} />
                        </a>
                      )}

                      {msg.text && <p className="whitespace-pre-wrap break-words leading-relaxed">{msg.text}</p>}
                    </div>

                    <div
                      className={`flex items-center gap-1 text-[9px] mt-1 px-1 tabular-nums ${mutedClass} ${
                        isMe ? 'justify-end' : ''
                      }`}
                    >
                      {formatMsgTime(msg.timestamp)}
                      {isMe && <CheckCheck size={11} />}
                    </div>
                  </div>
                </div>
              </div>
            );
          })
        )}
        <div ref={messagesEndRef} />
      </main>

      {/* COMPOSER FULL-FEATURED (FOTO, VÍDEO, ÁUDIO/VOZ, PDF, TEXTO) */}
      <form
        onSubmit={(e) => void onSendMessage(e)}
        className={`px-3 pt-2.5 border-t ${borderClass} shrink-0 ${isDay ? 'bg-white' : 'bg-[#090909]'}`}
        style={{ paddingBottom: 'max(12px, env(safe-area-inset-bottom))' }}
      >
        <input
          ref={mediaInputRef}
          type="file"
          onChange={onFileUpload}
          accept="image/*,video/*"
          onClick={(e) => (e.currentTarget.value = '')}
          className="hidden"
        />
        <input
          ref={docInputRef}
          type="file"
          onChange={onFileUpload}
          accept=".pdf,audio/*"
          onClick={(e) => (e.currentTarget.value = '')}
          className="hidden"
        />
        <input
          ref={audioInputRef}
          type="file"
          onChange={onFileUpload}
          accept="audio/*"
          onClick={(e) => (e.currentTarget.value = '')}
          className="hidden"
        />

        {isRecording && (
          <div className="mb-2 px-3 py-2 rounded-2xl bg-red-600/15 border border-red-500/30 flex items-center justify-between text-xs text-red-500 font-bold">
            <span className="flex items-center gap-2 tabular-nums">
              <span className="w-2.5 h-2.5 rounded-full bg-red-600" />A gravar áudio · {formatDuration(recordSeconds)}
            </span>
            <button
              type="button"
              onClick={stopRecording}
              className="px-3 py-1 rounded-full bg-red-600 text-white text-[11px] font-bold flex items-center gap-1"
            >
              <Square size={10} fill="white" /> Enviar Voz
            </button>
          </div>
        )}

        <div className="flex items-end gap-1.5">
          <button
            type="button"
            disabled={uploadingMedia}
            onClick={() => mediaInputRef.current?.click()}
            className={`min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center border shrink-0 transition active:scale-95 ${inputBgClass}`}
            title="Enviar Foto ou Vídeo Curto"
            aria-label="Enviar foto ou vídeo"
          >
            <ImageIcon size={18} />
          </button>

          <button
            type="button"
            disabled={uploadingMedia}
            onClick={() => docInputRef.current?.click()}
            className={`min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center border shrink-0 transition active:scale-95 ${inputBgClass}`}
            title="Enviar Áudio ou PDF"
            aria-label="Anexar áudio ou documento"
          >
            <Paperclip size={17} />
          </button>

          <div className={`flex-1 flex items-center min-h-[44px] rounded-2xl border px-3 ${inputBgClass}`}>
            <textarea
              value={newMessage}
              onChange={(e) => setNewMessage(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  void onSendMessage();
                }
              }}
              placeholder={uploadingMedia ? 'A enviar multimédia...' : 'Escreve no grupo...'}
              className="flex-1 bg-transparent text-xs outline-none resize-none max-h-24 py-3"
              rows={1}
            />
          </div>

          {!newMessage.trim() && !sending && !uploadingMedia ? (
            <button
              type="button"
              onClick={() => void handleToggleVoiceRecord()}
              className={`min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center shrink-0 transition active:scale-95 ${
                isRecording ? 'bg-red-600 text-white' : 'bg-zinc-800 text-white hover:bg-zinc-700'
              }`}
              title={isRecording ? 'Parar e enviar nota de voz' : 'Gravar nota de voz'}
              aria-label="Gravar nota de voz"
            >
              {isRecording ? <Square size={16} fill="white" /> : <Mic size={18} />}
            </button>
          ) : (
            <button
              type="submit"
              disabled={!newMessage.trim() || sending || uploadingMedia}
              className="min-w-[44px] min-h-[44px] rounded-full bg-red-600 hover:bg-red-700 text-white flex items-center justify-center disabled:opacity-50 shrink-0 cursor-pointer transition active:scale-95"
              aria-label="Enviar mensagem"
            >
              {sending || uploadingMedia ? (
                <Loader2 size={18} className="animate-spin" />
              ) : (
                <Send size={17} className="ml-0.5" />
              )}
            </button>
          )}
        </div>
      </form>
    </>
  );
};