import React, { useState, useEffect } from 'react';
import { ArrowUpRight, Flame, CheckCircle } from 'lucide-react';
import { db } from '../../shared/services/firebase';
import { collection, onSnapshot, query, orderBy, limit } from 'firebase/firestore';
import Navbar from '../components/layout/Navbar';
import Footer from '../components/layout/Footer';

const useAutoTimeTheme = () => {
  const [isDay, setIsDay] = useState<boolean>(() => new Date().getHours() >= 6 && new Date().getHours() < 18);
  useEffect(() => {
    const checkTime = () => setIsDay(new Date().getHours() >= 6 && new Date().getHours() < 18);
    const interval = setInterval(checkTime, 60000);
    return () => clearInterval(interval);
  }, []);
  return isDay;
};

interface CreatorData {
  id: string;
  displayName: string;
  handle: string;
  niche: string;
  reachCount: number;
  verified?: boolean;
}

const CriadoresEmAltaPage: React.FC = () => {
  const l = useAutoTimeTheme();
  const [creators, setCreators] = useState<CreatorData[]>([]);

  useEffect(() => {
    const q = query(collection(db, 'users'), orderBy('reachCount', 'desc'), limit(10));
    const unsub = onSnapshot(
      q,
      (snapshot) => {
        const data: CreatorData[] = snapshot.docs.map(doc => ({
          id: doc.id,
          displayName: doc.data().displayName || 'Criador Anónimo',
          handle: doc.data().handle || '@criador',
          niche: doc.data().niche || 'Geral / Viral',
          reachCount: doc.data().reachCount || Math.floor(Math.random() * 50000) + 5000,
          verified: doc.data().verified !== false
        }));
        setCreators(data);
      },
      (err) => {
        if (err.code !== 'permission-denied') {
          console.warn('Erro ao carregar criadores em alta:', err.message);
        }
      }
    );
    return () => unsub();
  }, []);

  return (
    <div className={`min-h-screen flex flex-col transition-colors duration-500 font-sans ${l ? 'bg-[#f4f1ea] text-stone-900' : 'bg-[#050505] text-zinc-100'}`}>
      <Navbar onOpenLogin={() => {}} onOpenPlans={() => {}} />
      <main className="flex-1 max-w-7xl mx-auto px-6 py-16 w-full space-y-10">
        <div>
          <span className="text-[10px] font-black uppercase tracking-[0.3em] text-red-500 flex items-center gap-1.5">
            <Flame size={12} /> Leaderboard Live (Angola)
          </span>
          <h1 className="text-4xl sm:text-6xl font-black italic tracking-tighter mt-1 uppercase">CRIADORES EM ALTA</h1>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {creators.map((c, idx) => (
            <div key={c.id} className={`p-8 rounded-[2.5rem] border flex flex-col justify-between transition-transform hover:-translate-y-1 ${l ? 'bg-white border-stone-300' : 'bg-zinc-900/40 border-zinc-800'}`}>
              <div className="flex justify-between items-start">
                <span className="text-xs font-black font-mono text-red-500 bg-red-500/10 px-3 py-1 rounded-full">#{idx + 1}</span>
                {c.verified && <CheckCircle size={16} className="text-blue-500" />}
              </div>
              <div className="my-6">
                <h3 className="text-2xl font-black uppercase flex items-center gap-1.5">{c.displayName}</h3>
                <p className="text-xs text-red-500 font-mono mt-0.5">{c.handle}</p>
                <p className="text-[11px] text-zinc-500 uppercase tracking-widest mt-2">{c.niche}</p>
              </div>
              <div className="pt-4 border-t border-zinc-800/30 flex justify-between items-center">
                <span className="text-xs font-mono font-bold">{c.reachCount.toLocaleString()} alcance</span>
                <button className="p-2 rounded-full bg-red-600 text-white hover:bg-red-500 transition-all cursor-pointer">
                  <ArrowUpRight size={16} />
                </button>
              </div>
            </div>
          ))}
        </div>
      </main>
      <Footer />
    </div>
  );
};

export default CriadoresEmAltaPage;