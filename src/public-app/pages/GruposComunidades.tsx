import React, { useState, useEffect } from 'react';
import { Users, Flame } from 'lucide-react';
import { db } from '../../shared/services/firebase'; // Corrigido o caminho relativo
import { collection, onSnapshot, query, orderBy } from 'firebase/firestore';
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

interface GroupData {
  id: string;
  name: string;
  membersCount: number;
  topic: string;
  isPrivate?: boolean;
  activeStoryOwner?: string;
}

interface PageProps {
  onOpenLogin?: () => void;
  currentUser?: any;
}

const GruposComunidadePage: React.FC<PageProps> = ({ onOpenLogin, currentUser }) => {
  const l = useAutoTimeTheme();
  const [groups, setGroups] = useState<GroupData[]>([]);
  const [loading, setLoading] = useState(true);
  const [requestStatus, setRequestStatus] = useState<Record<string, string>>({});

  useEffect(() => {
    const q = query(collection(db, 'community_groups'), orderBy('membersCount', 'desc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const data: GroupData[] = snapshot.docs.map(doc => ({
        id: doc.id,
        name: doc.data().name || 'Grupo Sem Nome',
        membersCount: doc.data().membersCount || 0,
        topic: doc.data().topic || 'Comunidade Geral',
        isPrivate: doc.data().isPrivate || false,
        activeStoryOwner: doc.data().activeStoryOwner
      }));
      setGroups(data);
      setLoading(false);
    }, (err) => {
      console.error("Erro ao escutar grupos:", err);
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const handleJoinRequest = (group: GroupData) => {
    if (!currentUser) {
      if (onOpenLogin) onOpenLogin();
      return;
    }
    setRequestStatus(prev => ({ ...prev, [group.id]: 'Pendente de Aprovação' }));
  };

  return (
    <div className={`min-h-screen flex flex-col transition-colors duration-500 font-sans ${l ? 'bg-[#f4f1ea] text-stone-900' : 'bg-[#050505] text-zinc-100'}`}>
      <Navbar onOpenLogin={onOpenLogin || (() => {})} onOpenPlans={() => {}} />
      <main className="flex-1 max-w-7xl mx-auto px-6 py-16 w-full space-y-10">
        <div>
          <span className="text-[10px] font-black uppercase tracking-[0.3em] text-red-500">Networking & Fórum 24/7</span>
          <h1 className="text-4xl sm:text-6xl font-black italic tracking-tighter mt-1 uppercase">GRUPOS DA COMUNIDADE</h1>
          <p className="text-xs opacity-60 mt-1">Conversa em grupo, publica stories de bastidores e conecta-te com criadores em Angola.</p>
        </div>

        {loading ? (
          <div className="text-xs font-mono uppercase opacity-50 py-12 text-center">A sincronizar salas em tempo real...</div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {groups.map((g) => {
              const status = requestStatus[g.id];
              return (
                <div key={g.id} className={`p-8 rounded-[2.5rem] border flex flex-col justify-between relative overflow-hidden ${l ? 'bg-white border-stone-300' : 'bg-zinc-900/40 border-zinc-800'}`}>
                  {g.activeStoryOwner && (
                    <div className="absolute top-4 right-4 flex items-center gap-1.5 px-3 py-1 bg-red-600/20 border border-red-500/40 rounded-full">
                      <span className="w-2 h-2 rounded-full bg-red-500 animate-ping" />
                      <span className="text-[9px] font-mono text-red-500 font-bold">Story: {g.activeStoryOwner}</span>
                    </div>
                  )}
                  <div>
                    <span className="text-[10px] font-mono text-red-500 uppercase tracking-widest font-bold">{g.topic}</span>
                    <h3 className="text-xl font-black uppercase mt-2">{g.name}</h3>
                  </div>
                  <div className="mt-8 flex items-center justify-between pt-4 border-t border-zinc-800/30">
                    <span className="text-xs font-mono font-bold flex items-center gap-1.5"><Users size={14}/> {g.membersCount.toLocaleString()} membros</span>
                    <button 
                      onClick={() => handleJoinRequest(g)}
                      disabled={!!status}
                      className={`px-5 py-2.5 rounded-xl text-xs font-black uppercase transition-all cursor-pointer ${
                        status === 'Pendente de Aprovação'
                          ? 'bg-amber-500/20 text-amber-500 border border-amber-500/40'
                          : l ? 'bg-stone-900 text-white hover:bg-red-600' : 'bg-white text-black hover:bg-red-600 hover:text-white'
                      }`}
                    >
                      {status || (g.isPrivate ? 'Pedir Entrada' : 'Participar')}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>
      <Footer />
    </div>
  );
};

export default GruposComunidadePage;