import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { collection, query, where, limit, onSnapshot } from 'firebase/firestore';
import { db } from '../../../shared/services/firebase'; // Ajusta o caminho
import { useAuth } from '../../../modules/auth/auth.hooks'; // Ajusta o caminho
import { Bell } from 'lucide-react';

export const NotificationBell: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [unreadCount, setUnreadCount] = useState<number>(0);

  useEffect(() => {
    if (!user) {
      setUnreadCount(0);
      return;
    }

    const q = query(
      collection(db, 'social_notifications'),
      where('recipientId', '==', user.uid),
      where('read', '==', false),
      limit(50)
    );

    const unsubscribe = onSnapshot(q, (snap) => {
      setUnreadCount(snap.docs.length);
    }, (err) => {
      console.warn('[Bazar TV] Faltam índices ou erro ao ler notificações:', err);
    });

    return () => unsubscribe();
  }, [user]);

  const handleOpenNotifications = (e: React.MouseEvent) => {
    e.preventDefault(); // Impede o botão de submeter a página (Evita o recarregamento)
    e.stopPropagation(); // Impede cliques fantasmas
    navigate('/notifications');
  };

  if (!user) return null;

  return (
    <button
      type="button" // Garante que não age como um submit
      onClick={handleOpenNotifications}
      className="relative text-white p-2 rounded-full hover:bg-white/10 transition-colors active:scale-95"
      aria-label="Abrir Notificações"
    >
      <Bell size={20} />
      {unreadCount > 0 && (
        <span className="absolute -top-0.5 -right-0.5 bg-red-600 text-white text-[9px] font-black rounded-full min-w-[16px] h-4 flex items-center justify-center px-1 border border-black shadow-md animate-pulse">
          {unreadCount > 9 ? '9+' : unreadCount}
        </span>
      )}
    </button>
  );
};

export default NotificationBell;