import { useState, useEffect } from 'react';
import { collection, query, orderBy, onSnapshot, limit } from 'firebase/firestore';
import { db } from '../shared/services/firebase'; 

// Tipagem unificada para o feed social de cortes verticais / reels do Bazar TV
export interface SocialClip {
  id: string;
  title?: string;
  videoUrl?: string;
  thumbnail?: string;
  publisherId?: string;
  authorName?: string;
  authorImage?: string;
  viewsCount?: number;
  likesCount?: number;
  createdAt?: any;
  province?: string;
}

export const useContent = () => {
  const [data, setData] = useState<SocialClip[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // 🚀 Ecossistema Social: A carregar cortes verticais recentes de Cabinda/Angola
    const q = query(
      collection(db, "clips"), 
      orderBy("createdAt", "desc"), 
      limit(50) 
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const list = snapshot.docs.map(doc => ({ 
        id: doc.id, 
        ...doc.data() 
      })) as SocialClip[];
      
      setData(list);
      setLoading(false);
    }, (error) => {
      console.error("Erro ao carregar feed social de clips:", error);
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  return { data, loading };
};