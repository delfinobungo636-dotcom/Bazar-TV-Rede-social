// GroupChatBox.tsx — Bazar TV Group Messages & Input Component
import React, { useRef, useEffect } from 'react';
import { Image as ImageIcon, FileText, Download, Send, Loader2, CheckCheck, MessageCircle } from 'lucide-react';

export interface GroupMessage {
  id: string;
  text?: string;
  mediaUrl?: string;
  mediaType?: 'image' | 'pdf' | 'file';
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
  onOpenLightbox: (url: string) => void;
}

const formatMsgTime = (timestamp: any): string =>
  timestamp?.toDate
    ? timestamp.toDate().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    : 'agora';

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
  onOpenLightbox,
}) => {
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const borderClass = isDay ? 'border-zinc-200' : 'border-zinc-800';
  const inputBgClass = isDay ? 'bg-zinc-100 border-zinc-200 text-black' : 'bg-zinc-900 border-zinc-800 text-white';
  const mutedClass = isDay ? 'text-zinc-500' : 'text-zinc-400';

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  return (
    <>
      <main className={`flex-1 overflow-y-auto p-4 space-y-4 ${isDay ? 'bg-[#f0f2f5]' : 'bg-[#070707]'}`}>
        {messages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center opacity-60">
            <MessageCircle size={42} className="mb-2 text-red-500" />
            <p className="text-xs font-black">Este grupo ainda está silencioso.</p>
            <p className={`text-[10px] mt-1 ${mutedClass}`}>Sê a primeira pessoa a iniciar a conversa.</p>
          </div>
        ) : (
          messages.map((msg, i) => {
            const isMe = msg.senderId === myUid;
            const showAvatar = !isMe && (i === 0 || messages[i - 1].senderId !== msg.senderId);

            return (
              <div key={msg.id} className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}>
                {showAvatar && (
                  <span className={`text-[10px] font-bold ml-11 mb-1 ${mutedClass}`}>
                    {msg.senderName}
                  </span>
                )}

                <div className="flex gap-2 max-w-[88%]">
                  {!isMe && (
                    <div className="w-8 h-8 rounded-full bg-zinc-700 shrink-0 overflow-hidden flex items-center justify-center text-white text-[10px] font-bold mt-auto">
                      {showAvatar && (
                        msg.senderAvatar
                          ? <img src={msg.senderAvatar} className="w-full h-full object-cover" alt="" />
                          : msg.senderName.charAt(0)
                      )}
                    </div>
                  )}

                  <div className="flex flex-col">
                    <div className={`p-3 rounded-2xl text-xs shadow-sm ${
                      isMe
                        ? 'bg-red-600 text-white rounded-br-sm'
                        : isDay
                          ? 'bg-white text-black rounded-bl-sm border border-zinc-200'
                          : 'bg-zinc-900 text-white rounded-bl-sm border border-zinc-800'
                    }`}>
                      {msg.mediaType === 'image' && msg.mediaUrl && (
                        <button className="rounded-xl overflow-hidden mb-1 max-w-xs block cursor-pointer" onClick={() => onOpenLightbox(msg.mediaUrl!)}>
                          <img src={msg.mediaUrl} alt="" className="w-full h-auto object-cover rounded-xl" />
                        </button>
                      )}

                      {msg.mediaType === 'pdf' && msg.mediaUrl && (
                        <a href={msg.mediaUrl} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 p-2.5 rounded-xl bg-black/20 hover:bg-black/30 text-white">
                          <FileText size={20} className="text-red-400 shrink-0" />
                          <div className="min-w-0 flex-1 text-left">
                            <p className="font-bold truncate">{msg.fileName || 'Documento PDF'}</p>
                            <p className="text-[9px] text-zinc-300">Abrir documento PDF</p>
                          </div>
                          <Download size={14} />
                        </a>
                      )}

                      {msg.text && <p className="whitespace-pre-wrap break-words">{msg.text}</p>}
                    </div>

                    <div className={`flex items-center gap-1 text-[9px] mt-1 px-1 ${mutedClass} ${isMe ? 'justify-end' : ''}`}>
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

      <form onSubmit={(e) => void onSendMessage(e)} className={`p-3 border-t ${borderClass} shrink-0 ${isDay ? 'bg-white' : 'bg-[#090909]'}`}>
        <input ref={fileInputRef} type="file" onChange={onFileUpload} accept="image/*,.pdf" className="hidden" />

        <div className="flex items-end gap-2">
          <button type="button" onClick={() => fileInputRef.current?.click()} className={`w-11 h-11 rounded-full flex items-center justify-center border ${inputBgClass}`} title="Enviar Imagem ou PDF">
            <ImageIcon size={18} />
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
              placeholder="Escreve no grupo..."
              className="flex-1 bg-transparent text-xs outline-none resize-none max-h-24 py-3"
              rows={1}
            />
          </div>

          <button type="submit" disabled={!newMessage.trim() || sending || uploadingMedia} className="w-11 h-11 rounded-full bg-red-600 text-white flex items-center justify-center disabled:opacity-50 cursor-pointer">
            {sending || uploadingMedia ? <Loader2 size={18} className="animate-spin" /> : <Send size={18} className="ml-1" />}
          </button>
        </div>
      </form>
    </>
  );
}; 