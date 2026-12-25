import React, { useState, useEffect } from 'react';
import { Heart, MessageCircle, Flame } from 'lucide-react';
import { db } from '../../shared/services/firebase';
import { collection, onSnapshot, query, orderBy, limit, doc, updateDoc, increment } from 'firebase/firestore';
import Navbar from '../components/layout/Navbar';

const useAutoTimeTheme = () => {
  const [isDay, setIsDay] = useState<boolean>(() => new Date().getHours() >= 6 && new Date().getHours() < 18);
  useEffect(() => {
    const checkTime = () => setIsDay(new Date().getHours() >= 6 && new Date().getHours() < 18);
    const interval = setInterval(checkTime, 60000);
    return () => clearInterval(interval);
  }, []);
  return isDay;
};

interface ClipItem {
  id: string;
  title: string;
  author: string;
  likesCount: number;
  commentsCount: number;
  videoUrl?: string;
}

const CortesFeedPage: React.FC = () => {
  const l = useAutoTimeTheme();
  const [clips, setClips] = useState<ClipItem[]>([]);
  const [activeIdx, setActiveIdx] = useState(0);

  useEffect(() => {
    const q = query(collection(db, 'clips'), orderBy('likesCount', 'desc'), limit(15));
    const unsub = onSnapshot(
      q,
      (snapshot) => {
        const data: ClipItem[] = snapshot.docs.map(d => ({
          id: d.id,
          title: d.data().title || d.data().caption || 'Corte vertical Bazar TV',
          author: d.data().author || '@criador',
          likesCount: d.data().likesCount || 0,
          commentsCount: d.data().commentsCount || 0,
          videoUrl: d.data().videoUrl
        }));
        setClips(data);
      },
      (err) => {
        if (err.code !== 'permission-denied') {
          console.warn('Erro ao carregar cortes:', err.message);
        }
      }
    );
    return () => unsub();
  }, []);

  const handleLike = async (id: string) => {
    try {
      await updateDoc(doc(db, 'clips', id), {
        likesCount: increment(1)
      });
    } catch (e) {
      console.error("Erro ao incrementar like:", e);
    }
  };

  const currentClip = clips[activeIdx] || {
    id: 'placeholder',
    title: 'A carregar feeds virais de Angola...',
    author: '@bazartv',
    likesCount: 0,
    commentsCount: 0
  };

  return (
    <div className={`min-h-screen flex flex-col transition-colors duration-500 font-sans overflow-hidden ${l ? 'bg-[#f4f1ea] text-stone-900' : 'bg-[#030303] text-zinc-100'}`}>
      <Navbar onOpenLogin={() => {}} onOpenPlans={() => {}} />
      <main className="flex-1 flex flex-col md:flex-row items-center justify-center p-4 gap-8">
        
        {/* Feed Vertical Imersivo */}
        <div className="w-full max-w-sm h-[75vh] rounded-[2.5rem] border overflow-hidden relative flex flex-col justify-between p-6 bg-gradient-to-b from-transparent via-black/40 to-black/90 shadow-2xl border-white/15">
          <div className="flex justify-between items-center z-10">
            <span className="px-3 py-1 bg-red-600/80 backdrop-blur-md text-white text-[10px] font-black rounded-full uppercase tracking-wider flex items-center gap-1.5">
              <Flame size={12} className="text-amber-300" /> VIRAL LIVE RANKING
            </span>
            <span className="text-xs font-mono opacity-80 text-white">{activeIdx + 1}/{clips.length || 1}</span>
          </div>

          <div className="z-10 text-white space-y-2 mb-4">
            <p className="text-xs font-bold text-red-400">{currentClip.author}</p>
            <h3 className="text-lg font-black leading-tight">{currentClip.title}</h3>
          </div>

          <div className="absolute right-4 bottom-24 flex flex-col items-center gap-6 z-20 text-white">
            <button 
              onClick={() => handleLike(currentClip.id)}
              className="flex flex-col items-center gap-1 cursor-pointer group"
            >
              <div className="p-3 rounded-full bg-white/10 backdrop-blur-md group-hover:scale-110 transition-transform">
                <Heart size={20} className="text-red-500 fill-red-500" />
              </div>
              <span className="text-[10px] font-mono">{currentClip.likesCount}</span>
            </button>
            <button className="flex flex-col items-center gap-1">
              <div className="p-3 rounded-full bg-white/10 backdrop-blur-md">
                <MessageCircle size={20} />
              </div>
              <span className="text-[10px] font-mono">{currentClip.commentsCount}</span>
            </button>
          </div>
        </div>

        {/* Mini Seletor de Próximos Cortes em Alta do Firestore */}
        <div className="w-full max-w-xs space-y-3 hidden md:block">
          <h4 className="text-xs font-black uppercase tracking-widest text-zinc-500">Top Cortes da Comunidade</h4>
          <div className="space-y-2 max-h-[60vh] overflow-y-auto pr-2">
            {clips.map((c, i) => (
              <div 
                key={c.id} 
                onClick={() => setActiveIdx(i)}
                className={`p-3 rounded-2xl border cursor-pointer transition-all ${
                  activeIdx === i ? 'border-red-500 bg-red-500/10' : (l ? 'bg-white border-stone-200' : 'bg-zinc-900/50 border-zinc-800')
                }`}
              >
                <p className="text-xs font-bold truncate">{c.title}</p>
                <div className="flex justify-between items-center text-[10px] font-mono text-zinc-500 mt-1">
                  <span>{c.author}</span>
                  <span className="text-red-500 font-bold">♥ {c.likesCount}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </main>
    </div>
  );
};

export default CortesFeedPage;