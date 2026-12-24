import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  Bell, Heart, UserPlus, MessageSquare, ShieldCheck, 
  Trash2, CheckCircle2, ArrowLeft, Eye, PlayCircle 
} from 'lucide-react';
import { db } from '../../../shared/services/firebase';
import { useAuth } from '../../../modules/auth/auth.hooks';
import { 
  collection, query, where, getDocs, doc, updateDoc, 
  deleteDoc 
} from 'firebase/firestore';
import { SocialNotificationType } from '../../../shared/services/NotificationService';

interface NotificationItem {
  id: string;
  recipientId: string;
  type: SocialNotificationType;
  actorId: string;
  actorName: string;
  actorImage?: string;
  clipId?: string;
  groupId?: string;
  textPreview?: string;
  createdAt: any;
  read: boolean;
}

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

export const NotificationsPage: React.FC = () => {
  const isDay = useTimeBasedTheme();
  const { user } = useAuth();
  const navigate = useNavigate();

  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3000);
  };

  useEffect(() => {
    const fetchNotifications = async () => {
      if (!user?.uid) {
        setLoading(false);
        return;
      }
      try {
        setLoading(true);
        const q = query(
          collection(db, 'social_notifications'),
          where('recipientId', '==', user.uid)
        );
        const snap = await getDocs(q);
        const list = snap.docs.map(d => ({ id: d.id, ...d.data() } as NotificationItem));
        
        list.sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0));
        setNotifications(list);

        // Marcar lidas
        list.forEach(async (notif) => {
          if (!notif.read) {
            await updateDoc(doc(db, 'social_notifications', notif.id), { read: true }).catch(() => {});
          }
        });
      } catch (err) {
        console.error("Erro ao carregar notificações:", err);
      } finally {
        setLoading(false);
      }
    };
    fetchNotifications();
  }, [user]);

  const handleDeleteNotification = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    try {
      await deleteDoc(doc(db, 'social_notifications', id));
      setNotifications(prev => prev.filter(n => n.id !== id));
      showToast("Notificação eliminada.");
    } catch {
      showToast("Erro ao eliminar.");
    }
  };

  // --- LÓGICA DE REDIRECIONAMENTO INTELIGENTE ---
  const handleNotificationClick = (item: NotificationItem) => {
    if (item.type === 'follow') {
      navigate(`/profile/${item.actorId}`);
    } 
    else if (item.type === 'clip_like' || item.type === 'comment' || item.type === 'new_post') {
      if (item.clipId) navigate(`/clips/${item.clipId}`);
      else navigate(`/profile/${item.actorId}`);
    } 
    else if (item.type === 'group_message' || item.type === 'group_request' || item.type === 'group_accepted') {
      navigate(`/groups`); // Se tiveres link direto de grupo: navigate(`/groups/${item.groupId}`)
    }
    else if (item.type === 'story_view' || item.type === 'story_like') {
      navigate(`/groups`); // Volta para o hub onde os stories estão
    }
    else {
      if (item.actorId) navigate(`/profile/${item.actorId}`);
    }
  };

  const getNotificationIcon = (type: SocialNotificationType) => {
    switch (type) {
      case 'follow': return <UserPlus size={16} className="text-blue-500" />;
      case 'clip_like': 
      case 'story_like': return <Heart size={16} className="text-red-500 fill-red-500" />;
      case 'comment': return <MessageSquare size={16} className="text-emerald-500" />;
      case 'group_request': 
      case 'group_accepted': 
      case 'group_message': return <ShieldCheck size={16} className="text-purple-500" />;
      case 'story_view': return <Eye size={16} className="text-blue-400" />;
      case 'new_post': return <PlayCircle size={16} className="text-amber-500" />;
      default: return <Bell size={16} className="text-zinc-500" />;
    }
  };

  const getNotificationText = (item: NotificationItem) => {
    switch (item.type) {
      case 'follow': return 'começou a seguir-te.';
      case 'clip_like': return 'gostou do teu vídeo.';
      case 'story_like': return 'gostou do teu Story.';
      case 'comment': return `comentou: "${item.textPreview || 'Vê o comentário'}"`;
      case 'new_post': return `publicou um novo vídeo: "${item.textPreview || 'Vê agora'}".`;
      case 'group_request': return 'pediu para entrar no teu grupo.';
      case 'group_accepted': return `aceitou o teu pedido no grupo ${item.textPreview || ''}.`;
      case 'group_message': return `interagiu no grupo ${item.textPreview || ''}.`;
      case 'story_view': return 'visualizou o teu Story.';
      default: return 'interagiu contigo.';
    }
  };

  const bgClass = isDay ? 'bg-[#f5f5f5] text-black' : 'bg-black text-white';
  const cardBg = isDay ? 'bg-white border-zinc-200 hover:bg-zinc-50' : 'bg-zinc-900/80 border-zinc-800 hover:bg-zinc-900';
  const textMuted = isDay ? 'text-zinc-500' : 'text-zinc-400';

  return (
    <div className={`min-h-screen pb-24 ${bgClass} transition-colors duration-300 font-sans`}>
      {toastMsg && (
        <div className="fixed bottom-20 left-1/2 -translate-x-1/2 z-[500] bg-white text-black px-5 py-2.5 rounded-full shadow-2xl flex items-center gap-2 text-xs font-bold border border-zinc-200">
          <CheckCircle2 size={15} className="text-green-600 shrink-0" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* Header */}
      <div className={`sticky top-0 z-30 px-4 py-4 flex items-center justify-between border-b backdrop-blur-md ${isDay ? 'bg-white/80 border-zinc-200' : 'bg-zinc-950/80 border-zinc-800'}`}>
        <div className="flex items-center gap-3">
          <button 
            type="button"
            onClick={() => navigate(-1)} 
            className={`p-2 rounded-full transition-all ${isDay ? 'hover:bg-zinc-100 text-black' : 'hover:bg-zinc-800 text-white'}`}
          >
            <ArrowLeft size={20} />
          </button>
          <div>
            <span className="text-[10px] font-bold uppercase tracking-widest text-red-600 block">Central de Atividade</span>
            <h1 className="text-lg font-black tracking-tight">Notificações</h1>
          </div>
        </div>
      </div>

      {/* Lista */}
      <div className="max-w-2xl mx-auto p-4 space-y-2.5">
        {loading ? (
          <div className="flex justify-center py-20">
            <div className="w-7 h-7 border-3 border-red-600 border-t-transparent rounded-full animate-spin" />
          </div>
        ) : notifications.length === 0 ? (
          <div className="text-center py-24 space-y-3">
            <div className={`w-16 h-16 rounded-full mx-auto flex items-center justify-center ${isDay ? 'bg-zinc-200 text-zinc-400' : 'bg-zinc-900 text-zinc-600'}`}>
              <Bell size={28} />
            </div>
            <h3 className="font-bold text-sm">Sem notificações</h3>
            <p className={`text-xs ${textMuted} max-w-xs mx-auto`}>
              Quando receberes Gostos, Seguidores ou Pedidos nos Grupos, aparecerá tudo aqui.
            </p>
          </div>
        ) : (
          notifications.map(item => (
            <div 
              key={item.id}
              onClick={() => handleNotificationClick(item)}
              className={`flex items-center justify-between p-3.5 rounded-2xl border cursor-pointer transition-all shadow-sm ${cardBg}`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="relative shrink-0">
                  <div className="w-11 h-11 rounded-full bg-zinc-800 overflow-hidden flex items-center justify-center text-xs font-bold text-white">
                    {item.actorImage ? (
                      <img src={item.actorImage} alt="" className="w-full h-full object-cover" />
                    ) : (
                      item.actorName?.charAt(0) || 'U'
                    )}
                  </div>
                  <div className="absolute -bottom-1 -right-1 bg-white dark:bg-zinc-900 rounded-full p-1 shadow">
                    {getNotificationIcon(item.type)}
                  </div>
                </div>

                <div className="min-w-0 flex-1">
                  <p className="text-xs truncate">
                    <strong className="font-extrabold">{item.actorName || 'Alguém'}</strong>{' '}
                    <span className={textMuted}>{getNotificationText(item)}</span>
                  </p>
                  <span className="text-[10px] text-zinc-400 mt-0.5 block">
                    {item.createdAt?.toDate ? item.createdAt.toDate().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Recentemente'}
                  </span>
                </div>
              </div>

              <button 
                type="button"
                onClick={(e) => handleDeleteNotification(e, item.id)}
                className={`p-2 rounded-full transition-colors ${isDay ? 'hover:bg-zinc-200 text-zinc-400 hover:text-red-600' : 'hover:bg-zinc-800 text-zinc-500 hover:text-red-500'}`}
                title="Eliminar notificação"
              >
                <Trash2 size={15} />
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

export default NotificationsPage;