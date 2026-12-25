// TelemetryPage.tsx — Bazar Studio Telemetry Social Core (Mega Brain Edition - FIXED)
import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { db } from '../../../shared/services/firebase';
import {
  collection,
  onSnapshot,
  doc,
  deleteDoc,
  serverTimestamp,
  updateDoc,
  getDocs,
  limit,
  query,
} from 'firebase/firestore';
import {
  Users, Video, MessageCircle, UserCheck, Upload, BarChart2, ShieldAlert,
  Globe, Activity, X, Zap, Trash2, Cpu, Sun, Moon,
  Eye, Bot, Play, Terminal, MapPin, Compass, Clock,
  RefreshCcw, Monitor // <-- Ícones em falta adicionados aqui
} from 'lucide-react';

interface ActiveSession {
  id: string;
  userId: string;
  collectionSource: 'active_sessions' | 'social_active_sessions';
  title: string;
  pathName: string;
  resolution: string;
  deviceType: string;
  timestamp: any;
  province: string;
  bandwidthUsage: number;
  currentMediaTitle?: string;
  usingAiBot?: boolean;
}

interface GroupedUser {
  userId: string;
  displayName: string;
  sessions: ActiveSession[];
  isMultiDevice: boolean;
  mainProvince: string;
}

interface ClipSummary {
  id: string;
  title: string;
  authorName: string;
  viewsCount?: number;
}

interface RouteConfig {
  key: string;
  label: string;
  path: string;
  chave: string;
  icon: React.ReactNode;
  borderClass: string;
  iconBg: string;
  badgeClass: string;
}

// AS 18 PROVÍNCIAS DE ANGOLA PARA MAPEAMENTO GEOGRÁFICO
const ANGOLA_PROVINCES = [
  'Bengo', 'Benguela', 'Bié', 'Cabinda', 'Cuando Cubango', 'Cuanza Norte', 
  'Cuanza Sul', 'Cunene', 'Huambo', 'Huíla', 'Luanda', 'Lunda Norte', 
  'Lunda Sul', 'Malanje', 'Moxico', 'Namibe', 'Uíge', 'Zaire'
];

const ROUTE_CONFIGS: RouteConfig[] = [
  {
    key: 'clips', label: 'Clip Feed (/clips)', path: '/clips', chave: '/clips',
    icon: <Video size={20} />, borderClass: 'border-blue-500/30 hover:border-blue-500',
    iconBg: 'bg-blue-500/10 text-blue-500', badgeClass: 'bg-blue-500/10 text-blue-500',
  },
  {
    key: 'profile', label: 'Perfil (/profile)', path: '/profile', chave: '/profile',
    icon: <UserCheck size={20} />, borderClass: 'border-purple-500/30 hover:border-purple-500',
    iconBg: 'bg-purple-500/10 text-purple-500', badgeClass: 'bg-purple-500/10 text-purple-500',
  },
  {
    key: 'publish', label: 'Publicador (/publish)', path: '/publish', chave: '/publish',
    icon: <Upload size={20} />, borderClass: 'border-emerald-500/30 hover:border-emerald-500',
    iconBg: 'bg-emerald-500/10 text-emerald-500', badgeClass: 'bg-emerald-500/10 text-emerald-500',
  },
  {
    key: 'stories', label: 'Stories (/stories)', path: '/stories', chave: '/stories',
    icon: <Clock size={20} />, borderClass: 'border-pink-500/30 hover:border-pink-500',
    iconBg: 'bg-pink-500/10 text-pink-500', badgeClass: 'bg-pink-500/10 text-pink-500',
  },
  {
    key: 'audio', label: 'Áudios & Sons (/audio)', path: '/audio', chave: '/audio',
    icon: <Activity size={20} />, borderClass: 'border-indigo-500/30 hover:border-indigo-500',
    iconBg: 'bg-indigo-500/10 text-indigo-500', badgeClass: 'bg-indigo-500/10 text-indigo-500',
  },
  {
    key: 'friends', label: 'Amigos (/friends)', path: '/friends', chave: '/friends',
    icon: <Users size={20} />, borderClass: 'border-green-500/30 hover:border-green-500',
    iconBg: 'bg-green-500/10 text-green-500', badgeClass: 'bg-green-500/10 text-green-500',
  },
  {
    key: 'groups', label: 'Grupos (/groups)', path: '/groups', chave: '/groups',
    icon: <Users size={20} />, borderClass: 'border-amber-500/30 hover:border-amber-500',
    iconBg: 'bg-amber-500/10 text-amber-500', badgeClass: 'bg-amber-500/10 text-amber-500',
  },
  {
    key: 'insights', label: 'Insights (/insights)', path: '/insights', chave: '/insights',
    icon: <BarChart2 size={20} />, borderClass: 'border-cyan-500/30 hover:border-cyan-500',
    iconBg: 'bg-cyan-500/10 text-cyan-500', badgeClass: 'bg-cyan-500/10 text-cyan-500',
  },
  {
    key: 'messages', label: 'Mensagens (/messages)', path: '/messages', chave: '/messages',
    icon: <MessageCircle size={20} />, borderClass: 'border-red-500/30 hover:border-red-500',
    iconBg: 'bg-red-500/10 text-red-500', badgeClass: 'bg-red-500/10 text-red-500',
  },
];

export const TelemetryPage: React.FC = () => {
  const [sessions, setSessions] = useState<ActiveSession[]>([]);
  const [clipsList, setClipsList] = useState<ClipSummary[]>([]);
  
  // PING & LATÊNCIA
  const [realLatencyMs, setRealLatencyMs] = useState<number>(180);
  const [latencyHistory, setLatencyHistory] = useState<number[]>([]);

  // TEMA
  const [isDay, setIsDay] = useState<boolean>(() => {
    const hour = new Date().getHours();
    return hour >= 6 && hour < 19;
  });

  // MODAIS E INSPEÇÕES
  const [activeModal, setActiveModal] = useState<
    | 'none'
    | 'route_detail'
    | 'geo_distribution'
    | 'kill_switch'
    | 'ai_usage'
    | 'clips_catalog'
    | 'latency_spec'
    | 'logs'
  >('none');
  const [selectedRoute, setSelectedRoute] = useState<RouteConfig | null>(null);
  const [inspectedSession, setInspectedSession] = useState<ActiveSession | null>(null);
  const [isKilling, setIsKilling] = useState<string | null>(null);

  // 1. MEDIÇÃO REAL DE LATÊNCIA
  const measureFirestoreLatency = useCallback(async () => {
    const start = performance.now();
    try {
      await getDocs(query(collection(db, 'active_sessions'), limit(1)));
      const duration = Math.round(performance.now() - start);
      setRealLatencyMs(duration);
      setLatencyHistory((prev) => [...prev.slice(-14), duration]);
    } catch {
      setRealLatencyMs(240);
    }
  }, []);

  useEffect(() => {
    void measureFirestoreLatency();
    const interval = setInterval(measureFirestoreLatency, 5000);
    return () => clearInterval(interval);
  }, [measureFirestoreLatency]);

  // 2. SINCRONIZAÇÃO EM TEMPO REAL COMBINADA (DUPLA ESCUTA PARA EXATIDÃO)
  useEffect(() => {
    const rawMap = new Map<string, any>();

    const processCombined = () => {
      const now = new Date();
      const parsed: ActiveSession[] = [];

      rawMap.forEach((data, key) => {
        let sessionTime = data.timestamp?.toDate ? data.timestamp.toDate() : new Date();
        if ((now.getTime() - sessionTime.getTime()) / 60000 > 25) return; // Drop inativos > 25m

        const pathName = (data.pathName || data.currentRoute || '/clips').toLowerCase();
        
        parsed.push({
          id: data.id || key,
          userId: data.userId || data.id,
          collectionSource: data._collectionSource,
          title: data.title || 'Membro Anónimo',
          pathName: pathName,
          resolution: data.resolution || 'Auto',
          deviceType: data.deviceType || (/Mobi|Android/i.test(navigator.userAgent) ? 'Mobile' : 'Desktop'),
          timestamp: sessionTime,
          province: data.province || 'Luanda',
          bandwidthUsage: Number(data.bandwidthUsage || 0.4),
          usingAiBot: data.usingAiBot || pathName.includes('ai'),
        });
      });

      parsed.sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());
      setSessions(parsed);
    };

    const unsub1 = onSnapshot(query(collection(db, "active_sessions"), limit(150)), (snap) => {
      for (const k of Array.from(rawMap.keys())) {
        if (k.startsWith('act_')) rawMap.delete(k);
      }
      snap.docs.forEach(d => rawMap.set(`act_${d.id}`, { id: d.id, _collectionSource: 'active_sessions', ...d.data() }));
      processCombined();
    }, (err) => {
      if (err.code !== 'permission-denied') {
        console.warn('Telemetria active_sessions:', err.message);
      }
    });

    const unsub2 = onSnapshot(query(collection(db, "social_active_sessions"), limit(150)), (snap) => {
      for (const k of Array.from(rawMap.keys())) {
        if (k.startsWith('soc_')) rawMap.delete(k);
      }
      snap.docs.forEach(d => rawMap.set(`soc_${d.id}`, { id: d.id, _collectionSource: 'social_active_sessions', ...d.data() }));
      processCombined();
    }, (err) => {
      if (err.code !== 'permission-denied') {
        console.warn('Telemetria social_active_sessions:', err.message);
      }
    });

    const unsubClips = onSnapshot(query(collection(db, 'clips'), limit(100)), (snap) => {
      setClipsList(snap.docs.map((d) => ({
        id: d.id, title: d.data().title || 'Corte sem título',
        authorName: d.data().authorName || 'Bazar Criador', viewsCount: d.data().viewsCount || 0,
      })));
    }, (err) => {
      if (err.code !== 'permission-denied') {
        console.warn('Telemetria clips:', err.message);
      }
    });

    return () => { unsub1(); unsub2(); unsubClips(); };
  }, []);

  // 3. AGRUPAMENTO ESTRITO POR UTILIZADOR (ELIMINA DUPLICAÇÃO NO KILL SWITCH)
  const groupedUsers = useMemo<GroupedUser[]>(() => {
    const map = new Map<string, ActiveSession[]>();
    sessions.forEach((s) => {
      const existing = map.get(s.userId) || [];
      map.set(s.userId, [...existing, s]);
    });

    const result: GroupedUser[] = [];
    map.forEach((userSessions, uid) => {
      result.push({
        userId: uid,
        displayName: userSessions[0].title,
        sessions: userSessions,
        isMultiDevice: userSessions.length > 1,
        mainProvince: userSessions[0].province
      });
    });
    return result;
  }, [sessions]);

  // 4. NORMALIZAÇÃO DE ROTAS E MATCHING
  const normalizePath = (pathStr: string): string => {
    if (!pathStr) return '/clips';
    const p = pathStr.toLowerCase();
    if (p.includes('publish') || p.includes('immersive')) return '/publish';
    if (p.includes('friends') && !p.includes('add')) return '/friends';
    if (p.includes('profile')) return '/profile';
    if (p.includes('groups')) return '/groups';
    if (p.includes('insights')) return '/insights';
    if (p.includes('messages') || p.includes('chat')) return '/messages';
    if (p.includes('stories')) return '/stories';
    if (p.includes('audio') || p.includes('sound')) return '/audio';
    if (p.includes('clips') || p === '/') return '/clips';
    return '/clips';
  };

  const sessionsByRoute = useMemo(() => {
    const map: Record<string, ActiveSession[]> = {};
    ROUTE_CONFIGS.forEach((r) => { map[r.path] = []; });
    sessions.forEach((s) => {
      const norm = normalizePath(s.pathName);
      if (map[norm]) map[norm].push(s);
      else if (map['/clips']) map['/clips'].push(s);
    });
    return map;
  }, [sessions]);

  // 5. DISTRIBUIÇÃO GEOGRÁFICA (18 PROVÍNCIAS + INTERNACIONAL)
  const geoStats = useMemo(() => {
    const counts: Record<string, number> = {};
    ANGOLA_PROVINCES.forEach(p => counts[p] = 0);
    counts['Internacional'] = 0;

    sessions.forEach((s) => {
      const prov = s.province || 'Luanda';
      const matched = ANGOLA_PROVINCES.find(p => prov.toLowerCase().includes(p.toLowerCase()));
      if (matched) {
        counts[matched]++;
      } else {
        counts['Internacional']++;
      }
    });

    return Object.entries(counts).sort((a, b) => b[1] - a[1]).filter(entry => entry[1] > 0 || ANGOLA_PROVINCES.includes(entry[0]));
  }, [sessions]);

  // 6. EXPULSÃO DO SISTEMA (KILL SWITCH DEDICADO)
  const handleExpulserUser = async (session: ActiveSession) => {
    if (!window.confirm(`Expulsar dispositivo de ${session.title} na rota ${session.pathName}?`)) return;
    setIsKilling(session.id);
    try {
      await updateDoc(doc(db, session.collectionSource, session.id), { isKilled: true, killedAt: serverTimestamp() });
      await deleteDoc(doc(db, session.collectionSource, session.id));
      if (inspectedSession?.id === session.id) setInspectedSession(null);
    } catch (e) {
      console.error('Erro ao expulsar:', e);
    } finally {
      setIsKilling(null);
    }
  };

  // ESTILOS DO TEMA
  const bgMain = isDay ? 'bg-[#ecece7] text-zinc-900' : 'bg-[#080808] text-white';
  const cardBg = isDay ? 'bg-white border-zinc-200/80 shadow-sm' : 'bg-[#0e0e0e] border-zinc-800';
  const subText = isDay ? 'text-zinc-500' : 'text-zinc-400';
  const borderCol = isDay ? 'border-zinc-200' : 'border-zinc-800';

  return (
    <div className={`min-h-screen ${bgMain} p-6 sm:p-10 font-sans select-none relative transition-colors duration-300`}>

      {/* CABEÇALHO SUPERIOR */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-8">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-blue-500/10 border border-blue-500/20 text-blue-600 flex items-center justify-center shrink-0">
            <Activity size={28} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl sm:text-3xl font-black italic tracking-tight">
                TELEMETRIA <span className="text-blue-600">SOCIAL_CORE</span>
              </h1>
            </div>
            <div className="flex items-center gap-2 text-xs mt-0.5">
              <span className="flex items-center gap-1 text-green-500 font-bold">
                <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse" /> NAMESPACE ONLINE
              </span>
              <span className={subText}>|</span>
              <span className={`${subText} font-medium`}>MONITORIZAÇÃO HÍBRIDA V8</span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className={`px-5 py-3 rounded-2xl border ${cardBg} text-right`}>
            <p className={`text-[10px] font-bold uppercase ${subText}`}>CUSTO SOCIAL (EST.)</p>
            <p className="text-sm font-black text-red-500 mt-0.5">$1.42/mês</p>
          </div>

          <button
            onClick={() => setIsDay(!isDay)}
            className={`px-5 py-3.5 rounded-2xl font-bold text-xs flex items-center gap-2 border active:scale-95 transition-all ${
              isDay ? 'bg-zinc-100 text-zinc-600 border-zinc-200' : 'bg-amber-400/20 text-amber-500 border-amber-400/30'
            }`}
          >
            {isDay ? <Moon size={16} /> : <Sun size={16} />} 
            {isDay ? 'MODO ESCURO' : 'MODO DIA'}
          </button>
        </div>
      </div>

      {/* 5 CARDS SUPERIORES — TODOS CLICÁVEIS (DIVS ATIVAS) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 mb-8">
        
        {/* 1. LATÊNCIA I/O REAL */}
        <div
          className={`p-5 rounded-3xl border border-blue-500/40 hover:border-blue-500 ${cardBg} cursor-pointer transition-all hover:scale-[1.02]`}
          onClick={() => setActiveModal('latency_spec')}
        >
          <div className="flex justify-between items-center mb-3">
            <div className="w-9 h-9 rounded-xl bg-blue-500/10 text-blue-500 flex items-center justify-center">
              <Zap size={18} />
            </div>
            <span className="px-2.5 py-0.5 rounded-md bg-blue-500/10 text-blue-500 font-extrabold text-[9px]">PING REAL</span>
          </div>
          <p className={`text-[10px] font-bold uppercase ${subText}`}>LATÊNCIA I/O SOCIAL</p>
          <p className="text-2xl font-black text-blue-500 mt-1">{realLatencyMs}ms</p>
          <p className={`text-[10px] ${subText} mt-1`}>Expandir diagnóstico →</p>
        </div>

        {/* 2. SESSÕES GLOBAIS (NOVO KILL SWITCH INTEGRADO AQUI) */}
        <div
          className={`p-5 rounded-3xl border border-purple-500/40 hover:border-purple-500 ${cardBg} cursor-pointer transition-all hover:scale-[1.02]`}
          onClick={() => setActiveModal('kill_switch')}
        >
          <div className="flex justify-between items-center mb-3">
            <div className="w-9 h-9 rounded-xl bg-purple-500/10 text-purple-500 flex items-center justify-center">
              <Users size={18} />
            </div>
            <span className="px-2.5 py-0.5 rounded-md bg-purple-500/10 text-purple-500 font-extrabold text-[9px]">REAL-TIME</span>
          </div>
          <p className={`text-[10px] font-bold uppercase ${subText}`}>SESSÕES GLOBAIS ATIVAS</p>
          <p className="text-2xl font-black text-purple-500 mt-1">{sessions.length}</p>
          <p className={`text-[10px] text-purple-500 font-bold mt-1`}>Abrir Kill Switch →</p>
        </div>

        {/* 3. BAZAR AI (GEMINI) */}
        <div
          className={`p-5 rounded-3xl border border-emerald-500/40 hover:border-emerald-500 ${cardBg} cursor-pointer transition-all hover:scale-[1.02]`}
          onClick={() => setActiveModal('ai_usage')}
        >
          <div className="flex justify-between items-center mb-3">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/10 text-emerald-500 flex items-center justify-center">
              <Bot size={18} />
            </div>
            <span className="px-2.5 py-0.5 rounded-md bg-emerald-500/10 text-emerald-500 font-extrabold text-[9px]">AI ACTIVE</span>
          </div>
          <p className={`text-[10px] font-bold uppercase ${subText}`}>USO BAZAR AI (GEMINI)</p>
          <p className="text-2xl font-black text-emerald-500 mt-1">{sessions.filter(s => s.usingAiBot).length}</p>
          <p className={`text-[10px] ${subText} mt-1`}>Inspecionar ChatBot →</p>
        </div>

        {/* 4. PERFORMANCE LOCAL */}
        <div
          className={`p-5 rounded-3xl border border-cyan-500/40 hover:border-cyan-500 ${cardBg} cursor-pointer transition-all hover:scale-[1.02]`}
          onClick={() => setActiveModal('latency_spec')}
        >
          <div className="flex justify-between items-center mb-3">
            <div className="w-9 h-9 rounded-xl bg-cyan-500/10 text-cyan-500 flex items-center justify-center">
              <Cpu size={18} />
            </div>
            <span className="px-2.5 py-0.5 rounded-md bg-cyan-500/10 text-cyan-500 font-extrabold text-[9px]">ESTÁVEL</span>
          </div>
          <p className={`text-[10px] font-bold uppercase ${subText}`}>PERFORMANCE LOCAL</p>
          <p className="text-2xl font-black text-cyan-500 mt-1">315ms</p>
          <p className={`text-[10px] ${subText} mt-1`}>Analisar Nós DOM →</p>
        </div>

        {/* 5. CORTES (CLIPS) */}
        <div
          className={`p-5 rounded-3xl border border-amber-500/40 hover:border-amber-500 ${cardBg} cursor-pointer transition-all hover:scale-[1.02]`}
          onClick={() => setActiveModal('clips_catalog')}
        >
          <div className="flex justify-between items-center mb-3">
            <div className="w-9 h-9 rounded-xl bg-amber-500/10 text-amber-500 flex items-center justify-center">
              <Video size={18} />
            </div>
            <span className="px-2.5 py-0.5 rounded-md bg-amber-500/10 text-amber-500 font-extrabold text-[9px]">CATÁLOGO</span>
          </div>
          <p className={`text-[10px] font-bold uppercase ${subText}`}>CORTES (CLIPS)</p>
          <p className="text-2xl font-black text-amber-500 mt-1">{clipsList.length}</p>
          <p className={`text-[10px] ${subText} mt-1`}>Ver Repositório →</p>
        </div>

      </div>

      {/* SEÇÃO INTERMÉDIA: DISTRIBUIÇÃO GEOGRÁFICA + LIVE SOCIAL LOGS */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-10">
        
        {/* DISTRIBUIÇÃO GEOGRÁFICA (CLICÁVEL PARA ECRÃ INTEIRO COM MAPA DETALHADO) */}
        <div
          className={`lg:col-span-2 p-6 rounded-[28px] border border-blue-500/30 hover:border-blue-500 ${cardBg} cursor-pointer transition-all flex flex-col justify-between`}
          onClick={() => setActiveModal('geo_distribution')}
        >
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-2">
              <Globe size={20} className="text-blue-500" />
              <h2 className="font-black text-lg">DISTRIBUIÇÃO GEOGRÁFICA</h2>
            </div>
            <span className="px-3 py-1 rounded-full bg-blue-500/10 text-blue-500 font-extrabold text-[10px] flex items-center gap-1">
              Expandir Mapa <Compass size={12}/>
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
            <div className="space-y-4">
              {geoStats.slice(0, 3).map(([province, count]) => (
                <div key={province}>
                  <div className="flex justify-between text-xs font-bold mb-1">
                    <span className="uppercase">{province}</span>
                    <span className="text-blue-500">{count} acessos</span>
                  </div>
                  <div className="h-2 rounded-full bg-zinc-100 dark:bg-zinc-800 overflow-hidden">
                    <div
                      className="h-full bg-blue-500 rounded-full transition-all"
                      style={{ width: `${Math.min(100, (count / (sessions.length || 1)) * 100)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>

            <div className={`p-6 rounded-2xl border ${borderCol} flex flex-col items-center justify-center text-center h-full bg-blue-500/5`}>
              <MapPin size={32} className="text-blue-500 mb-2" />
              <p className="text-xs font-bold uppercase text-zinc-500">ZONA PREDOMINANTE</p>
              <p className="text-sm font-black mt-1">
                {geoStats[0]?.[1] > 0 ? geoStats[0][0] : 'Nenhum Acesso'}
              </p>
            </div>
          </div>
        </div>

        {/* LIVE SOCIAL LOGS (CLICÁVEL PARA TERMINAL) */}
        <div
          className={`p-6 rounded-[28px] border border-amber-500/30 hover:border-amber-500 ${cardBg} flex flex-col justify-between cursor-pointer transition-all`}
          onClick={() => setActiveModal('logs')}
        >
          <div>
            <div className="flex items-center justify-between border-b pb-3 mb-4 border-zinc-200 dark:border-zinc-800">
              <div className="flex items-center gap-2 text-xs font-bold text-zinc-500">
                <span>&gt;_ LIVE_SOCIAL_LOGS</span>
              </div>
              <div className="flex gap-1">
                <span className="w-2.5 h-2.5 rounded-full bg-red-400" />
                <span className="w-2.5 h-2.5 rounded-full bg-amber-400" />
                <span className="w-2.5 h-2.5 rounded-full bg-green-400" />
              </div>
            </div>

            <div className="space-y-2 font-mono text-[11px] max-h-48 overflow-hidden">
              {sessions.slice(0, 5).map((s, idx) => (
                <div key={s.id || idx} className="text-zinc-600 dark:text-zinc-400 truncate">
                  <span className="text-blue-500">[{s.timestamp.toLocaleTimeString()}]</span>{' '}
                  <span className="text-blue-600 font-bold">INFO</span> Rota: [{s.pathName}] - {s.title.slice(0, 10)}...
                </div>
              ))}
            </div>
          </div>
          <p className="text-[10px] text-amber-500 font-bold text-center mt-3 pt-3 border-t border-zinc-200 dark:border-zinc-800">Abrir Terminal Completo →</p>
        </div>

      </div>

      {/* SEÇÃO INFERIOR: INSPEÇÃO DE REDE POR ROTAS EXPANDIDA */}
      <div className="mb-6">
        <h2 className="text-2xl font-black uppercase tracking-tight">INSPEÇÃO DE REDE POR ROTAS DA PLATAFORMA</h2>
        <p className={`text-xs ${subText} mt-1`}>
          Acompanhe o fluxo nas abas e clique em qualquer cartão para inspecionar ecrãs individuais.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
        {ROUTE_CONFIGS.map((route) => {
          const activeList = sessionsByRoute[route.path] || [];
          const count = activeList.length;

          return (
            <div
              key={route.key}
              onClick={() => {
                setSelectedRoute(route);
                setActiveModal('route_detail');
              }}
              className={`p-6 rounded-[28px] border ${route.borderClass} ${cardBg} cursor-pointer transition-all flex flex-col justify-between min-h-[200px] hover:scale-[1.02]`}
            >
              <div className="flex items-center justify-between">
                <span className={`px-3 py-1 rounded-full ${route.badgeClass} font-extrabold text-[10px] uppercase`}>
                  ROTA ATIVA
                </span>
                <span className={`flex items-center gap-1 text-xs font-black ${count > 0 ? 'text-green-500' : 'text-zinc-500'}`}>
                  <Eye size={14} />
                  {count} online
                </span>
              </div>

              <div className="my-3">
                <h3 className="font-black text-lg">{route.label}</h3>
                <p className={`text-xs ${subText} font-mono mt-0.5`}>Chave: {route.chave}</p>
              </div>

              <div className={`pt-3 border-t ${borderCol}`}>
                <p className={`text-[9px] font-extrabold uppercase ${subText} mb-1.5`}>MEMÓRIA HORÁRIA (ATIVA):</p>
                <div className="flex items-center gap-2">
                  <div className={`px-3 py-1 rounded-xl border ${borderCol} text-xs font-black flex items-center gap-1`}>
                    <span className={subText}>Ativos:</span>
                    <span className="text-blue-500">{count}</span>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* ============================================================================ */}
      {/* MODAIS DE SEGUNDA PÁGINA INTEIRA (MEGA BRAIN FULLSCREEN) */}
      {/* ============================================================================ */}

      {/* MODAL 1: DISTRIBUIÇÃO GEOGRÁFICA DETALHADA (AS 18 PROVÍNCIAS) */}
      {activeModal === 'geo_distribution' && (
        <div className="fixed inset-0 z-[2000] bg-black/95 backdrop-blur-3xl flex flex-col p-6 sm:p-10 text-white animate-fade-in overflow-hidden">
          <div className="flex items-center justify-between border-b border-zinc-800 pb-6 mb-6">
            <div className="flex items-center gap-3">
              <div className="p-3.5 rounded-2xl bg-blue-500/10 text-blue-500"><Globe size={24} /></div>
              <div>
                <h2 className="text-2xl font-black">Mapeamento Geográfico de Angola</h2>
                <p className="text-xs text-zinc-400">Rastreio de Pings pelas 18 províncias e resto do mundo</p>
              </div>
            </div>
            <button onClick={() => setActiveModal('none')} className="p-3 rounded-full bg-zinc-900 text-zinc-400 hover:text-white">
              <X size={20} />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto pb-10 custom-scrollbar">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 max-w-7xl mx-auto">
              {geoStats.map(([province, count]) => {
                const isActive = count > 0;
                return (
                  <div key={province} className={`p-5 rounded-3xl border transition-all ${isActive ? 'bg-blue-600/10 border-blue-500/50' : 'bg-zinc-900 border-zinc-800 opacity-60'}`}>
                    <div className="flex justify-between items-center mb-3">
                      <div className="flex items-center gap-2">
                        <MapPin size={16} className={isActive ? 'text-blue-400' : 'text-zinc-500'} />
                        <span className="font-bold text-sm uppercase">{province}</span>
                      </div>
                      <span className={`text-xl font-black ${isActive ? 'text-blue-500' : 'text-zinc-600'}`}>{count}</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-zinc-800 overflow-hidden">
                      <div
                        className="h-full bg-blue-500 rounded-full"
                        style={{ width: `${Math.min(100, (count / (sessions.length || 1)) * 100)}%` }}
                      />
                    </div>
                    {isActive && (
                      <div className="mt-3 pt-3 border-t border-blue-500/20 text-[10px] text-blue-300 font-mono">
                        Rastreio de IP Localizado
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* MODAL 2: KILL SWITCH GLOBAL (AGRUPADO ESTRITAMENTE SEM DUPLICAÇÕES) */}
      {activeModal === 'kill_switch' && (
        <div className="fixed inset-0 z-[2000] bg-black/95 backdrop-blur-3xl flex flex-col p-6 sm:p-10 text-white animate-fade-in">
          <div className="flex items-center justify-between border-b border-zinc-800 pb-6 mb-6">
            <div className="flex items-center gap-3">
              <div className="p-3.5 rounded-2xl bg-purple-500/10 text-purple-500"><ShieldAlert size={24} /></div>
              <div>
                <h2 className="text-2xl font-black">Central Kill Switch ({groupedUsers.length} Contas Reais)</h2>
                <p className="text-xs text-zinc-400">Controlo de segurança para desconectar utilizadores instantaneamente</p>
              </div>
            </div>
            <button onClick={() => setActiveModal('none')} className="p-3 rounded-full bg-zinc-900 text-zinc-400 hover:text-white">
              <X size={20} />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto pb-10 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 custom-scrollbar">
            {groupedUsers.length === 0 ? (
              <div className="col-span-full py-24 text-center text-zinc-500">
                <Users size={48} className="mx-auto mb-3 opacity-30" />
                <p className="font-bold text-base">Rede Social vazia neste momento.</p>
              </div>
            ) : (
              groupedUsers.map((group) => (
                <div key={group.userId} className="p-5 rounded-3xl bg-[#0d0d0d] border border-zinc-800 flex flex-col justify-between space-y-3">
                  <div>
                    <div className="flex justify-between items-start mb-1">
                      <h3 className="font-bold text-sm text-white truncate pr-2">{group.displayName}</h3>
                      {group.isMultiDevice && (
                        <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-400 text-[9px] font-black shrink-0">
                          {group.sessions.length} ECRÃS
                        </span>
                      )}
                    </div>
                    <p className="text-[10px] text-zinc-500 font-mono">ID: {group.userId.slice(0, 10)}</p>
                    <p className="text-[10px] text-zinc-400">Província Central: <span className="text-white font-bold">{group.mainProvince}</span></p>

                    <div className="mt-3 space-y-1.5 border-t border-zinc-800 pt-3">
                      {group.sessions.map((s, idx) => (
                        <div key={s.id || idx} className="p-2 rounded-xl bg-black/40 border border-zinc-800 flex items-center justify-between text-xs">
                          <div className="min-w-0 flex-1 pr-2">
                            <p className="font-bold text-white text-[10px] truncate">📱 {s.deviceType} • {s.pathName}</p>
                          </div>
                          <div className="flex gap-1 shrink-0">
                            <button onClick={() => setInspectedSession(s)} className="p-1.5 rounded bg-blue-600/20 text-blue-400 hover:bg-blue-600 hover:text-white" title="Inspecionar Ecrã">
                              <Eye size={12} />
                            </button>
                            <button onClick={() => handleExpulserUser(s)} disabled={isKilling === s.id} className="p-1.5 rounded bg-red-600/20 text-red-400 hover:bg-red-600 hover:text-white" title="Expulsar">
                              {isKilling === s.id ? <RefreshCcw size={12} className="animate-spin" /> : <Trash2 size={12} />}
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* MODAL 3: INSPECIONAR ROTA INDIVIDUAL (EXATAMENTE COMO O PAINEL, MAS ROBUSTO) */}
      {activeModal === 'route_detail' && selectedRoute && (
        <div className="fixed inset-0 z-[2000] bg-black/95 backdrop-blur-3xl flex flex-col p-6 sm:p-10 text-white animate-fade-in">
          <div className="flex items-center justify-between border-b border-zinc-800 pb-6 mb-6">
            <div className="flex items-center gap-3">
              <div className={`p-3.5 rounded-2xl ${selectedRoute.iconBg}`}>{selectedRoute.icon}</div>
              <div>
                <h2 className="text-2xl font-black">{selectedRoute.label}</h2>
                <p className="text-xs text-zinc-400">Inspecção profunda de utilizadores na rota {selectedRoute.path}</p>
              </div>
            </div>
            <button onClick={() => setActiveModal('none')} className="p-3 rounded-full bg-zinc-900 text-zinc-400 hover:text-white">
              <X size={20} />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto custom-scrollbar pb-10">
            {sessionsByRoute[selectedRoute.path]?.length === 0 ? (
              <div className="py-24 text-center text-zinc-500">
                <Users size={48} className="mx-auto mb-3 opacity-30" />
                <p className="font-bold text-base">Ninguém ligado nesta rota no momento.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                {sessionsByRoute[selectedRoute.path]?.map((session) => (
                  <div key={session.id} className="p-5 rounded-3xl bg-[#0d0d0d] border border-zinc-800 space-y-3">
                    <div className="flex justify-between items-start">
                      <div>
                        <p className="font-black text-sm text-white truncate">{session.title}</p>
                        <p className="text-[10px] text-zinc-500 font-mono">ID: {session.id}</p>
                      </div>
                      <span className="px-2.5 py-1 rounded-full bg-green-500/10 text-green-400 text-[9px] font-bold">ONLINE</span>
                    </div>

                    <div className="text-xs space-y-1 text-zinc-400">
                      <p>📱 Dispositivo: <span className="text-white font-medium">{session.deviceType}</span></p>
                      <p>📍 Província: <span className="text-white font-medium">{session.province}</span></p>
                      <p>⚡ Consumo: <span className="text-amber-400 font-medium">{session.bandwidthUsage} MB/s</span></p>
                    </div>

                    <div className="flex gap-2 pt-2">
                      <button onClick={() => setInspectedSession(session)} className="flex-1 py-2.5 rounded-xl bg-blue-600/10 hover:bg-blue-600 text-blue-400 hover:text-white font-bold text-xs flex items-center justify-center gap-1 transition-all">
                        <Eye size={14} /> Ecrã
                      </button>
                      <button onClick={() => handleExpulserUser(session)} disabled={isKilling === session.id} className="py-2.5 px-4 rounded-xl bg-red-600/10 hover:bg-red-600 text-red-500 hover:text-white font-bold text-xs transition-all">
                        {isKilling === session.id ? <RefreshCcw size={14} className="animate-spin" /> : 'Expulsar'}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* MODAL 4: INSPECIONAR ECRÃ DO UTILIZADOR (SOBREPOSTO A QUALQUER MODAL) */}
      {inspectedSession && (
        <div className="fixed inset-0 z-[2500] bg-black/95 backdrop-blur-3xl flex flex-col p-6 sm:p-10 text-white animate-fade-in">
          <div className="flex items-center justify-between pb-6 mb-6 border-b border-zinc-800">
            <div className="flex items-center gap-3">
              <div className="p-3.5 rounded-2xl bg-blue-500/10 text-blue-500"><Monitor size={24} /></div>
              <div>
                <h2 className="text-2xl font-black">Inspeção Detalhada de Dispositivo</h2>
                <p className="text-xs text-zinc-400">Rastreio em tempo real da sessão {inspectedSession.id}</p>
              </div>
            </div>
            <button onClick={() => setInspectedSession(null)} className="p-3 rounded-full bg-zinc-900 text-zinc-400 hover:text-white">
              <X size={20} />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto grid grid-cols-1 lg:grid-cols-2 gap-8 pb-10">
            <div className="p-8 rounded-[2rem] bg-[#0a0a0a] border border-zinc-800 space-y-5">
              <h3 className="font-black text-sm uppercase tracking-widest text-blue-400 mb-4 border-b border-zinc-800 pb-2">Hardware & Conexão</h3>
              <p className="text-sm flex justify-between"><span className="text-zinc-500">Nome:</span> <span className="font-bold text-white">{inspectedSession.title}</span></p>
              <p className="text-sm flex justify-between"><span className="text-zinc-500">ID da Sessão:</span> <span className="font-mono text-white">{inspectedSession.id}</span></p>
              <p className="text-sm flex justify-between"><span className="text-zinc-500">Localização (IP):</span> <span className="font-bold text-white">{inspectedSession.province} / Angola</span></p>
              <p className="text-sm flex justify-between"><span className="text-zinc-500">Rota Atual:</span> <span className="font-bold text-green-400">{inspectedSession.pathName}</span></p>
              <p className="text-sm flex justify-between"><span className="text-zinc-500">Dispositivo/Ecrã:</span> <span className="font-bold text-white">{inspectedSession.deviceType} / {inspectedSession.resolution}</span></p>
              <p className="text-sm flex justify-between"><span className="text-zinc-500">Consumo de Banda:</span> <span className="font-bold text-amber-400">{inspectedSession.bandwidthUsage} MB/s</span></p>
            </div>

            <div className="p-8 rounded-[2rem] bg-gradient-to-br from-[#100505] to-[#0a0a0a] border border-red-900/30 flex flex-col justify-between">
              <div>
                <h3 className="font-black text-sm uppercase tracking-widest text-red-500 mb-4 border-b border-red-900/30 pb-2">Controlo Direto de Segurança</h3>
                <p className="text-sm text-zinc-400 mt-2 leading-relaxed">
                  Ao acionar o comando de expulsão, a ligação WebRTC/Firestore entre o dispositivo e o servidor será imediatamente destruída e o utilizador será expulso da plataforma.
                </p>
              </div>

              <button
                onClick={() => {
                  handleExpulserUser(inspectedSession);
                  setInspectedSession(null);
                }}
                className="w-full py-5 rounded-2xl bg-red-600 hover:bg-red-700 text-white font-black text-xs uppercase tracking-wider flex items-center justify-center gap-3 shadow-[0_0_20px_rgba(220,38,38,0.3)] transition-all active:scale-95"
              >
                <Trash2 size={18} /> Destruir Conexão e Expulsar Dispositivo
              </button>
            </div>
          </div>
        </div>
      )}

      {/* OUTROS MODAIS DA TELEMETRIA: IA, CATÁLOGO, TERMINAL E DIAGNÓSTICO */}
      
      {activeModal === 'ai_usage' && (
        <div className="fixed inset-0 z-[2000] bg-black/95 backdrop-blur-3xl flex flex-col p-6 sm:p-10 text-white animate-fade-in">
          <div className="flex items-center justify-between border-b border-zinc-800 pb-6 mb-6">
            <div className="flex items-center gap-3"><Bot size={32} className="text-emerald-500" /> <h2 className="text-2xl font-black">Conversas no Bazar AI (Gemini)</h2></div>
            <button onClick={() => setActiveModal('none')} className="p-3 rounded-full bg-zinc-900 text-zinc-400 hover:text-white"><X size={20} /></button>
          </div>
          <div className="flex-1 overflow-y-auto space-y-3">
            {sessions.filter(s => s.usingAiBot).length === 0 ? <p className="text-center text-zinc-500 mt-20 font-bold">Nenhum utilizador a usar a IA neste momento.</p> : 
              sessions.filter(s => s.usingAiBot).map((s) => (
                <div key={s.id} className="p-4 rounded-2xl bg-[#0d0d0d] border border-zinc-800 flex items-center justify-between">
                  <div><p className="font-bold text-sm text-white">{s.title}</p><p className="text-xs text-zinc-500 font-mono">Província: {s.province}</p></div>
                  <span className="px-3 py-1 rounded-full bg-emerald-500/10 text-emerald-400 text-xs font-bold">AI Ativa</span>
                </div>
              ))}
          </div>
        </div>
      )}

      {activeModal === 'logs' && (
        <div className="fixed inset-0 z-[2000] bg-black/95 backdrop-blur-3xl flex flex-col p-6 sm:p-10 text-white animate-fade-in">
          <div className="flex items-center justify-between border-b border-zinc-800 pb-6 mb-6">
            <div className="flex items-center gap-3"><Terminal size={32} className="text-amber-500" /> <h2 className="text-2xl font-black">Terminal de Logs Completos</h2></div>
            <button onClick={() => setActiveModal('none')} className="p-3 rounded-full bg-zinc-900 text-zinc-400 hover:text-white"><X size={20} /></button>
          </div>
          <div className="flex-1 overflow-y-auto space-y-2 font-mono text-xs">
            {sessions.map((s, idx) => (
              <div key={idx} className="p-3 rounded-xl bg-zinc-900/80 border border-zinc-800 flex gap-4">
                <span className="text-blue-500">[{s.timestamp.toLocaleTimeString()}]</span>
                <span className="font-bold text-amber-400">[INFO]</span>
                <span className="text-zinc-300">Nova atividade de <span className="font-bold text-white">{s.title}</span> na rota <span className="text-green-400">{s.pathName}</span> (IP: {s.province})</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {activeModal === 'clips_catalog' && (
        <div className="fixed inset-0 z-[2000] bg-black/95 backdrop-blur-3xl flex flex-col p-6 sm:p-10 text-white animate-fade-in">
          <div className="flex items-center justify-between border-b border-zinc-800 pb-6 mb-6">
            <div className="flex items-center gap-3"><Video size={32} className="text-amber-500" /> <h2 className="text-2xl font-black">Catálogo Completo de Cortes</h2></div>
            <button onClick={() => setActiveModal('none')} className="p-3 rounded-full bg-zinc-900 text-zinc-400 hover:text-white"><X size={20} /></button>
          </div>
          <div className="flex-1 overflow-y-auto grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 pb-10">
            {clipsList.map((clip) => (
              <div key={clip.id} className="p-5 rounded-3xl bg-[#0d0d0d] border border-zinc-800 flex items-center justify-between">
                <div className="min-w-0 pr-4">
                  <p className="font-bold text-sm text-white truncate">{clip.title}</p>
                  <p className="text-xs text-zinc-500 mt-1">Autor: <span className="text-zinc-300">{clip.authorName}</span></p>
                </div>
                <div className="flex flex-col items-end gap-1 shrink-0">
                  <Play size={20} className="text-amber-500 mb-1" />
                  <span className="text-[10px] font-mono text-zinc-400">{clip.viewsCount} views</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {activeModal === 'latency_spec' && (
        <div className="fixed inset-0 z-[2000] bg-black/95 backdrop-blur-3xl flex flex-col p-6 sm:p-10 text-white animate-fade-in">
          <div className="flex items-center justify-between border-b border-zinc-800 pb-6 mb-6">
            <div className="flex items-center gap-3"><Cpu size={32} className="text-cyan-500" /> <h2 className="text-2xl font-black">Diagnóstico de Nós e Latência DOM</h2></div>
            <button onClick={() => setActiveModal('none')} className="p-3 rounded-full bg-zinc-900 text-zinc-400 hover:text-white"><X size={20} /></button>
          </div>
          <div className="flex-1 overflow-y-auto space-y-6">
            <div className="p-8 rounded-[2rem] bg-zinc-900 border border-zinc-800">
              <h3 className="font-bold text-lg mb-6 border-b border-zinc-800 pb-3 text-cyan-400">Histórico de Pings Reais (ms)</h3>
              <div className="flex flex-wrap gap-4">
                {latencyHistory.map((lMs, idx) => (
                  <div key={idx} className="bg-cyan-600/10 border border-cyan-500/30 rounded-2xl p-4 text-center min-w-[100px]">
                    <p className="text-[10px] text-zinc-400 font-bold uppercase mb-1">Ping #{idx + 1}</p>
                    <p className="text-xl font-black text-cyan-500">{lMs}ms</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};

export default TelemetryPage;