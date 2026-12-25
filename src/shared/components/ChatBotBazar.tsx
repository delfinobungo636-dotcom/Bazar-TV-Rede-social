import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import { getFunctions, httpsCallable } from 'firebase/functions';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { useLocation } from 'react-router-dom';
import { Sparkles, X, Send, Sun, Moon, Trash2, Film, CreditCard, Rocket, CheckCircle2 } from 'lucide-react';
import { db } from '../../shared/services/firebase';
import { useAuthContext } from '../context/AuthContext';

interface Message {
  role: 'ai' | 'user';
  text: string;
  timestamp: number;
}

interface ChatBotProps {
  provider?: 'gemini';
  side?: 'right' | 'left';
  botName?: string;
  embedded?: boolean;
  onClose?: () => void;
}

interface AssistantRequest {
  prompt: string;
  history: Array<Pick<Message, 'role' | 'text'>>;
  context?: string; // Contexto de sistema para guiar a IA para o ecossistema social
}

interface AssistantResponse {
  respostaAi?: string;
  response?: string;
  text?: string;
}

interface StoredMessage {
  role?: unknown;
  text?: unknown;
  timestamp?: unknown;
}

// SUGESTÕES EXCLUSIVAS DA REDE SOCIAL BAZAR SOCIAL
const SUGGESTIONS = [
  { emoji: '🎬', label: 'Publicar Cortes', q: 'Como gravar e publicar um Corte na Bazar Social com boa qualidade?' },
  { emoji: '🇦🇴', label: 'Monetização em Kwanzas', q: 'Como funciona a monetização de vídeos e recebimentos em Kwanzas (AOA)?' },
  { emoji: '🚀', label: 'Comunidades & Grupos', q: 'Como posso criar ou entrar em grupos de criadores na plataforma?' },
  { emoji: '👑', label: 'Selo Verificado', q: 'Quais são os requisitos para ter a conta verificada na Bazar Social?' },
];

const isStoredMessage = (value: unknown): value is StoredMessage => {
  if (typeof value !== 'object' || value === null) return false;
  return 'text' in value && typeof value.text === 'string';
};

const safeMessages = (value: unknown): Message[] => {
  if (!Array.isArray(value)) return [];

  return value
    .filter(isStoredMessage)
    .slice(-30)
    .map((message) => ({
      role: message.role === 'user' ? 'user' : 'ai',
      text: message.text as string,
      timestamp: typeof message.timestamp === 'number' ? message.timestamp : Date.now(),
    }));
};

const useAutoTheme = () => {
  const [isDay, setIsDay] = useState(() => {
    const hour = new Date().getHours();
    return hour >= 6 && hour < 19;
  });

  useEffect(() => {
    const timer = window.setInterval(() => {
      const hour = new Date().getHours();
      setIsDay(hour >= 6 && hour < 19);
    }, 60000);

    return () => window.clearInterval(timer);
  }, []);

  const toggleDay = useCallback(() => setIsDay((current) => !current), []);
  return { isDay, toggleDay };
};

export default function ChatBotBazar({
  provider = 'gemini',
  side = 'right',
  botName = 'Bazar AI',
  embedded = false,
  onClose,
}: ChatBotProps) {
  const location = useLocation();
  const { isDay, toggleDay } = useAutoTheme();
  const { user, userData } = useAuthContext();
  const [panelOpen, setPanelOpen] = useState(embedded);
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputVal, setInputVal] = useState('');
  const [isThinking, setIsThinking] = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(true);
  const [historyLoaded, setHistoryLoaded] = useState(false);
  const [pos, setPos] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);

  const dragRef = useRef({ startX: 0, startY: 0, lastX: 0, lastY: 0 });
  const msgsRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const functions = useMemo(() => getFunctions(), []);
  
  const assistant = useMemo(
    () => httpsCallable<AssistantRequest, AssistantResponse>(functions, 'obterAssistenteGemini'),
    [functions],
  );

  // CARREGAMENTO DO HISTÓRICO E SAUDAÇÃO PERSONALIZADA
  useEffect(() => {
    if (!panelOpen && !embedded) return;

    let cancelled = false;

    const loadHistory = async () => {
      let loaded: Message[] = [];

      try {
        if (user) {
          const historyRef = doc(db, 'users', user.uid, 'private', 'ai_history');
          const snapshot = await getDoc(historyRef);
          loaded = safeMessages(snapshot.exists() ? snapshot.data()?.messages : []);
        } else {
          const localHistory = window.localStorage.getItem('bazar_ai_guest_chat');
          loaded = safeMessages(localHistory ? (JSON.parse(localHistory) as unknown) : []);
        }
      } catch (error) {
        console.error('Erro ao carregar histórico da IA:', error);
      }

      if (cancelled) return;

      const firstName = userData?.displayName?.split(' ')[0] || userData?.name?.split(' ')[0] || 'criador';
      const greetingText = user 
        ? `Olá, ${firstName}! 👋 Sou o ${botName}, o teu assistente inteligente na Bazar Social.\nComo posso ajudar-te a criar conteúdos, entender a monetização em Kwanzas ou navegar na plataforma hoje?`
        : `Olá! 👋 Bem-vindo à Bazar Social.\nSou o ${botName}. Posso tirar dúvidas sobre como criar a tua conta, explorar Cortes ou tornar-te um criador verificado!`;

      const greeting: Message = {
        role: 'ai',
        text: greetingText,
        timestamp: Date.now(),
      };

      setMessages(loaded.length > 0 ? loaded : [greeting]);
      setShowSuggestions(loaded.length === 0);
      setHistoryLoaded(true);
    };

    if (!historyLoaded) void loadHistory();
    return () => {
      cancelled = true;
    };
  }, [user, userData?.name, userData?.displayName, panelOpen, embedded, historyLoaded, botName]);

  // PERSISTÊNCIA AUTOMÁTICA DA CONVERSA
  useEffect(() => {
    if (!historyLoaded || messages.length <= 1) return;

    const timer = window.setTimeout(async () => {
      const chatToSave = messages.slice(-30);

      try {
        if (user) {
          const historyRef = doc(db, 'users', user.uid, 'private', 'ai_history');
          await setDoc(historyRef, { messages: chatToSave, updatedAt: Date.now() }, { merge: true });
        } else {
          window.localStorage.setItem('bazar_ai_guest_chat', JSON.stringify(chatToSave));
        }
      } catch (error) {
        console.error('Erro ao guardar histórico da IA:', error);
      }
    }, 700);

    return () => window.clearTimeout(timer);
  }, [messages, user, historyLoaded]);

  // AUTO-SCROLL NAS MENSAGENS
  useEffect(() => {
    if (msgsRef.current) msgsRef.current.scrollTop = msgsRef.current.scrollHeight;
  }, [messages, isThinking]);

  useEffect(() => {
    if ((panelOpen || embedded) && inputRef.current) {
      inputRef.current.focus();
    }
  }, [panelOpen, embedded]);

  // LIMPEZA DO HISTÓRICO
  const clearHistory = useCallback(async () => {
    const greeting: Message = {
      role: 'ai',
      text: 'Histórico limpo! Em que mais posso ajudar-te na tua jornada na Bazar Social?',
      timestamp: Date.now(),
    };

    setMessages([greeting]);
    setShowSuggestions(true);

    try {
      if (user) {
        const historyRef = doc(db, 'users', user.uid, 'private', 'ai_history');
        await setDoc(historyRef, { messages: [], updatedAt: Date.now() }, { merge: true });
      } else {
        window.localStorage.removeItem('bazar_ai_guest_chat');
      }
    } catch (error) {
      console.error('Erro ao limpar histórico:', error);
    }
  }, [user]);

  // ENVIO DE MENSAGEM PARA A CLOUD FUNCTION DO GEMINI
  const sendMessage = useCallback(async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || isThinking) return;

    setIsThinking(true);
    setShowSuggestions(false);
    setInputVal('');

    const outgoing: Message = { role: 'user', text: trimmed, timestamp: Date.now() };
    const newMessages: Message[] = [...messages, outgoing].slice(-30);
    setMessages(newMessages);

    try {
      if (provider !== 'gemini') throw new Error('Provider não suportado');

      // CONTEXTO DE SISTEMA ORIENTADO À REDE SOCIAL E MONETIZAÇÃO EM KWANZA
      const socialContext = `Tu és o Bazar AI, assistente oficial da plataforma social e hub de vídeos verticais Bazar Social em Angola. Responde sempre em Português de Angola de forma clara, motivadora e amigável. A plataforma é focada em vídeos verticais (Cortes/Clips), publicação de fotos, stories, comunidades e monetização em Kwanzas (AOA).`;

      const result = await assistant({
        prompt: `${socialContext}\n\nPergunta do Utilizador: ${trimmed}`,
        history: newMessages.slice(-8).map((message) => ({
          role: message.role,
          text: message.text,
        })),
        context: socialContext
      });

      const responseData = result.data;
      const reply = responseData.respostaAi
        || responseData.response
        || responseData.text
        || 'Não consegui processar a resposta no momento. Tenta novamente.';

      const answer: Message = { role: 'ai', text: reply, timestamp: Date.now() };
      setMessages((previous: Message[]) => [...previous, answer].slice(-30));
    } catch (error) {
      console.error('Erro na resposta da AI:', error);
      const fallback: Message = {
        role: 'ai',
        text: 'A conexão falhou ligeiramente. Verifica a tua ligação à internet e tenta novamente.',
        timestamp: Date.now(),
      };
      setMessages((previous: Message[]) => [...previous, fallback].slice(-30));
    } finally {
      setIsThinking(false);
    }
  }, [assistant, isThinking, messages, provider]);

  // ARRASTE DO BOTÃO FLUTUANTE (SE NÃO TIVER EMBEDDED)
  const handlePointerDown = (event: React.PointerEvent<HTMLButtonElement>) => {
    dragRef.current = {
      startX: event.clientX,
      startY: event.clientY,
      lastX: pos.x,
      lastY: pos.y,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLButtonElement>) => {
    if (event.buttons !== 1) return;

    const deltaX = event.clientX - dragRef.current.startX;
    const deltaY = event.clientY - dragRef.current.startY;

    if (Math.abs(deltaX) > 3 || Math.abs(deltaY) > 3) setIsDragging(true);
    setPos({
      x: dragRef.current.lastX + deltaX,
      y: dragRef.current.lastY + deltaY,
    });
  };

  const handlePointerUp = (event: React.PointerEvent<HTMLButtonElement>) => {
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    window.setTimeout(() => setIsDragging(false), 50);
  };

  const closeChat = useCallback(() => {
    if (onClose) onClose();
    else setPanelOpen(false);
  }, [onClose]);

  // RENDERIZAÇÃO DO BOTÃO FLUTUANTE QUANDO FECHADO E NÃO EMBEDDED
  if (!panelOpen && !embedded) {
    return (
      <button
        type="button"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onClick={() => {
          if (!isDragging) setPanelOpen(true);
        }}
        style={{
          position: 'fixed',
          bottom: 24,
          [side]: 24,
          zIndex: 9999,
          transform: `translate(${pos.x}px, ${pos.y}px)`,
          touchAction: 'none',
          transition: isDragging ? 'none' : 'transform .2s',
        }}
        className="w-14 h-14 rounded-full bg-gradient-to-tr from-red-600 to-red-500 text-white flex items-center justify-center shadow-2xl border-2 border-white/20 hover:scale-105 active:scale-95 transition-transform"
        aria-label={`Abrir ${botName}`}
      >
        <Sparkles size={24} className="animate-pulse" />
      </button>
    );
  }

  // RENDERIZAÇÃO DO PAINEL PRINCIPAL (MODAL ECRÃ INTEIRO)
  return (
    <div className={`fixed inset-0 z-[99999] flex flex-col w-full h-[100dvh] overflow-hidden ${isDay ? 'bg-[#f8f9fa] text-zinc-900' : 'bg-[#0a0a0a] text-zinc-100'} select-none`}>
      {/* CABEÇALHO */}
      <header className={`px-4 sm:px-6 py-4 flex items-center justify-between shadow-sm ${isDay ? 'bg-white/90 border-b border-zinc-200' : 'bg-black/80 border-b border-zinc-800'} backdrop-blur-xl`}>
        <div className="flex items-center gap-3">
          <div className="relative">
            <div className="w-11 h-11 rounded-full bg-gradient-to-tr from-red-600 to-red-500 flex items-center justify-center text-white shadow-md">
              <Sparkles size={20} />
            </div>
            <div className="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 bg-emerald-500 border-2 border-white dark:border-black rounded-full" />
          </div>
          <div>
            <h4 className="text-sm font-black tracking-tight flex items-center gap-1">
              {botName}
            </h4>
            <span className="text-[11px] text-zinc-500 font-medium">Inteligência Artificial Oficial</span>
          </div>
        </div>

        <div className="flex items-center gap-1">
          <button type="button" onClick={() => void clearHistory()} className="p-2.5 rounded-full hover:bg-zinc-200 dark:hover:bg-zinc-800 text-zinc-500 transition-colors" title="Limpar conversa" aria-label="Limpar conversa">
            <Trash2 size={18} />
          </button>
          <button type="button" onClick={toggleDay} className="p-2.5 rounded-full hover:bg-zinc-200 dark:hover:bg-zinc-800 text-zinc-500 transition-colors" title={isDay ? 'Ativar tema noturno' : 'Ativar tema diurno'} aria-label="Alternar tema">
            {isDay ? <Sun size={18} /> : <Moon size={18} />}
          </button>
          <button type="button" onClick={closeChat} className="p-2.5 rounded-full bg-zinc-200 dark:bg-zinc-800 text-zinc-800 dark:text-white hover:bg-red-600 hover:text-white transition-colors" title="Fechar assistente" aria-label="Fechar assistente">
            <X size={18} />
          </button>
        </div>
      </header>

      {/* ÁREA DE CONVERSA */}
      <main ref={msgsRef} className="flex-1 overflow-y-auto p-4 sm:px-6 md:px-24 py-6 space-y-4">
        <div className="max-w-3xl mx-auto space-y-4 pb-4">
          {messages.map((message, index) => (
            <div key={`${message.timestamp}-${index}`} className={`flex ${message.role === 'ai' ? 'justify-start' : 'justify-end'} animate-fade-in`}>
              <div className={`max-w-[85%] sm:max-w-[75%] p-4 text-[13.5px] leading-relaxed shadow-sm whitespace-pre-wrap ${
                message.role === 'ai' 
                  ? (isDay ? 'bg-white text-zinc-800 rounded-2xl rounded-tl-sm border border-zinc-200' : 'bg-[#1a1a1a] text-zinc-200 rounded-2xl rounded-tl-sm border border-zinc-800') 
                  : 'bg-red-600 text-white rounded-2xl rounded-tr-sm font-medium'
              }`}>
                {message.text}
              </div>
            </div>
          ))}

          {isThinking && (
            <div className="flex justify-start">
              <div className={`p-4 rounded-2xl ${isDay ? 'bg-white border border-zinc-200' : 'bg-[#1a1a1a] border border-zinc-800'} flex gap-1.5 items-center`} aria-label="A Bazar AI está a responder">
                <span className="w-2 h-2 bg-red-500 rounded-full animate-bounce" />
                <span className="w-2 h-2 bg-red-500 rounded-full animate-bounce [animation-delay:.15s]" />
                <span className="w-2 h-2 bg-red-500 rounded-full animate-bounce [animation-delay:.3s]" />
              </div>
            </div>
          )}
        </div>
      </main>

      {/* RODAPÉ E CAMPO DE ENTRADA */}
      <footer className={`px-4 sm:px-6 py-4 border-t backdrop-blur-lg ${isDay ? 'bg-white/90 border-zinc-200' : 'bg-[#141414]/90 border-zinc-800'} pb-[calc(env(safe-area-inset-bottom)+1rem)]`}>
        <div className="max-w-3xl mx-auto space-y-3">
          {showSuggestions && (
            <div className="flex gap-2 overflow-x-auto no-scrollbar py-1">
              {SUGGESTIONS.map((suggestion) => (
                <button
                  key={suggestion.q}
                  type="button"
                  onClick={() => void sendMessage(suggestion.q)}
                  className={`text-[11px] px-4 py-2 rounded-full whitespace-nowrap border font-bold hover:scale-105 active:scale-95 transition-all ${
                    isDay ? 'bg-zinc-100 border-zinc-200 text-zinc-800' : 'bg-zinc-900 border-zinc-800 text-zinc-200'
                  }`}
                >
                  {suggestion.emoji} {suggestion.label}
                </button>
              ))}
            </div>
          )}

          <form onSubmit={(event) => { event.preventDefault(); void sendMessage(inputVal); }} className={`flex items-center gap-2 p-2 rounded-full border ${isDay ? 'bg-zinc-100 border-zinc-200' : 'bg-black border-zinc-800'}`}>
            <input
              ref={inputRef}
              value={inputVal}
              onChange={(event) => setInputVal(event.target.value)}
              placeholder="Escreve a tua mensagem..."
              disabled={isThinking}
              className="flex-1 bg-transparent px-4 py-2 text-xs sm:text-sm outline-none placeholder-zinc-500"
              aria-label="Mensagem para a Bazar AI"
            />
            <button
              type="submit"
              disabled={isThinking || !inputVal.trim()}
              className="w-10 h-10 rounded-full bg-red-600 disabled:bg-zinc-700 text-white flex items-center justify-center hover:bg-red-700 active:scale-95 transition-all shrink-0"
              aria-label="Enviar mensagem"
            >
              <Send size={16} />
            </button>
          </form>

          <p className="text-center text-[9.5px] text-zinc-500 font-medium">
            A Bazar AI pode apresentar informações imprecisas. Verifica os factos importantes.
          </p>
        </div>
      </footer>
    </div>
  );
}