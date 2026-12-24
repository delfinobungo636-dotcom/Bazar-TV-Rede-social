// AdminDashboardV7.tsx — Bazar Control Studio Command Center (Enterprise Fixed Edition)
import React, { useEffect, useState, useCallback, useRef, useMemo } from 'react';
import { 
  Users, Activity, Database, AlertTriangle, 
  Zap, ShieldCheck, Globe, Trash2, Power,
  Layers, Wifi, RefreshCcw, Terminal, WifiOff,
  Search, ShieldAlert, Clock, Sun, Moon, Film, Eye, X, CheckCircle2,
  TrendingUp, BarChart2, MessageCircle, Music, Upload, Compass, Lock,
  ArrowUpRight, Monitor, Smartphone, Cpu, ExternalLink
} from 'lucide-react';

// FIREBASE CORE E AUTH
import { db, auth } from '../../../shared/services/firebase';
import { 
  collection, 
  query, 
  limit, 
  onSnapshot, 
  getCountFromServer, 
  getDocs,
  doc,
  deleteDoc,
  setDoc,
  serverTimestamp
} from 'firebase/firestore';

// ENGINE DE VISUALIZAÇÃO
import { 
  AreaChart, 
  Area, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer
} from 'recharts';

import { useSocialTheme } from '../../hooks/useSocialTheme';

interface InfraMetrics {
  totalUsers: number;
  activeSessions: number;
  totalContent: number;
  systemHealth: number;
  realBandwidth: number; 
  lastSync: Date;
  totalStories: number;
}

interface SessionData {
  id: string;
  collectionSource: 'active_sessions' | 'social_active_sessions';
  title: string;
  resolution: string;
  bandwidth: number;
  timestamp: Date;
  userId: string;
  pathName: string;
  deviceType: string;
  province: string;
}

interface GroupedUserSessions {
  userId: string;
  displayName: string;
  sessions: SessionData[];
  isMultiDevice: boolean;
  totalBandwidth: number;
  mainProvince: string;
}

interface PageInspectionStats {
  routeKey: string;
  label: string;
  activeCount: number;
  hourlyHistory: { hour: string; count: number }[];
}

const parseTimestamp = (raw: any): Date => {
  if (!raw) return new Date();
  if (typeof raw.toDate === 'function') return raw.toDate();
  if (typeof raw.toMillis === 'function') return new Date(raw.toMillis());
  if (typeof raw === 'number') return new Date(raw);
  if (typeof raw === 'string') return new Date(raw);
  return new Date();
};

const matchRoute = (pathStr: string, routeKey: string): boolean => {
  if (!pathStr) return false;
  const normalized = pathStr.toLowerCase();
  if (routeKey === '/clips') {
    return normalized === '/' || normalized === '' || normalized.includes('/clips') || normalized.includes('feed');
  }
  if (routeKey === '/profile') {
    return normalized.includes('/profile') || normalized.includes('/user/');
  }
  if (routeKey === '/publish') {
    return normalized.includes('publish') || normalized.includes('publicar') || normalized.includes('immersive');
  }
  if (routeKey === '/friends') {
    return normalized.includes('/friends');
  }
  if (routeKey === '/groups') {
    return normalized.includes('/groups') || normalized.includes('/group');
  }
  if (routeKey === '/insights') {
    return normalized.includes('/insights') || normalized.includes('/stats');
  }
  if (routeKey === '/messages') {
    return normalized.includes('/messages') || normalized.includes('/chat') || normalized.includes('/direct');
  }
  if (routeKey === '/stories') {
    return normalized.includes('/stories') || normalized.includes('story');
  }
  if (routeKey === '/audio') {
    return normalized.includes('/audio') || normalized.includes('sound') || normalized.includes('musica');
  }
  return normalized.includes(routeKey.replace('/', ''));
};

export const AdminDashboardV7 = () => {
  const { isDay: l, toggleDayMode } = useSocialTheme();

  const [isLive, setIsLive] = useState(true);
  const [metrics, setMetrics] = useState<InfraMetrics>({
    totalUsers: 0,
    activeSessions: 0,
    totalContent: 0,
    systemHealth: 100,
    realBandwidth: 0,
    lastSync: new Date(),
    totalStories: 0,
  });

  const [performanceHistory, setPerformanceHistory] = useState<any[]>([]);
  const [activeSessionsList, setActiveSessionsList] = useState<SessionData[]>([]);
  const [recentLogs, setRecentLogs] = useState<any[]>([]);
  const [nodeStatus, setNodeStatus] = useState<'stable' | 'warning' | 'critical'>('stable');
  const [isKilling, setIsKilling] = useState<string | null>(null);

  // CONTROLO DE MODAIS FULLSCREEN
  const [activeModal, setActiveModal] = useState<
    'none' | 'terminal' | 'killswitch' | 'diagnostics' | 'traffic_monitor' | 'security' | 'route_inspect'
  >('none');
  
  const [selectedRouteForInspect, setSelectedRouteForInspect] = useState<PageInspectionStats | null>(null);
  const [selectedSessionForInspect, setSelectedSessionForInspect] = useState<SessionData | null>(null);

  // ROTAS MONITORIZADAS
  const [pageStats, setPageStats] = useState<PageInspectionStats[]>([
    { routeKey: '/clips', label: 'Clip Feed (/clips)', activeCount: 0, hourlyHistory: [] },
    { routeKey: '/profile', label: 'Perfil (/profile)', activeCount: 0, hourlyHistory: [] },
    { routeKey: '/publish', label: 'Publicador Imersivo (/publish)', activeCount: 0, hourlyHistory: [] },
    { routeKey: '/friends', label: 'Amigos (/friends)', activeCount: 0, hourlyHistory: [] },
    { routeKey: '/groups', label: 'Grupos & Comunidades (/groups)', activeCount: 0, hourlyHistory: [] },
    { routeKey: '/insights', label: 'Insights & Painel (/insights)', activeCount: 0, hourlyHistory: [] },
    { routeKey: '/messages', label: 'Mensagens Diretas (/messages)', activeCount: 0, hourlyHistory: [] },
    { routeKey: '/stories', label: 'Stories Studio (/stories)', activeCount: 0, hourlyHistory: [] },
    { routeKey: '/audio', label: 'Hub de Sons & Áudios (/audio)', activeCount: 0, hourlyHistory: [] },
  ]);

  const activeSessionsRef = useRef(0);
  const currentBandwidthRef = useRef(0); 
  const [dbLatency, setDbLatency] = useState(0);
  const [networkStatus, setNetworkStatus] = useState(navigator.onLine ? 'Conectado' : 'Offline');
  const [region, setRegion] = useState('Cabinda / AO');
  
  const isSSL = window.location.protocol === 'https:' || window.location.hostname === 'localhost';

  const addSystemLog = useCallback((type: 'INFO' | 'ERROR' | 'WARN' | 'ACTION', message: string) => {
    setRecentLogs(prev => {
      const newLog = { id: Math.random().toString(36), type, message, time: new Date() };
      return [newLog, ...prev].slice(0, 50);
    });
  }, []);

  // REGISTO AUTOMÁTICO DE PRESENÇA ADMIN NO FIRESTORE
  useEffect(() => {
    let presenceDocRef: any = null;
    let presencePermissionWarned = false;
    const registerPresence = async () => {
      const currentUser = auth.currentUser;
      const guestId = localStorage.getItem('bazar_guest_id') || `guest_${Math.random().toString(36).substring(2, 9)}`;
      if (!localStorage.getItem('bazar_guest_id')) {
        localStorage.setItem('bazar_guest_id', guestId);
      }
      
      const sessionId = currentUser ? currentUser.uid : guestId;
      presenceDocRef = doc(db, 'active_sessions', sessionId);

      try {
        await setDoc(presenceDocRef, {
          userId: sessionId,
          title: currentUser ? `Admin (${currentUser.displayName || currentUser.email || 'Logado'})` : 'Admin (Command Center)',
          resolution: 'Desktop 1080p',
          bandwidthUsage: 0.8,
          deviceType: /Mobi|Android/i.test(navigator.userAgent) ? 'mobile' : 'desktop',
          timestamp: serverTimestamp(),
          province: 'Cabinda / Luanda',
          pathName: window.location.pathname || '/admin'
        }, { merge: true });
      } catch (err: any) {
        if (err?.code === 'permission-denied') {
          if (!presencePermissionWarned) {
            presencePermissionWarned = true;
            addSystemLog('WARN', 'Presença admin em modo apenas-leitura (permissões Firestore pendentes).');
          }
        } else {
          console.warn('Aviso ao registar presença admin:', err?.message || err);
        }
      }
    };

    registerPresence();
    const presenceHeartbeat = setInterval(registerPresence, 25000);

    return () => {
      clearInterval(presenceHeartbeat);
      if (presenceDocRef) {
        deleteDoc(presenceDocRef).catch(() => {});
      }
    };
  }, [addSystemLog]);

  // SINCRONIZAÇÃO EM TEMPO REAL DAS MÉTRICAS DO FIRESTORE
  const syncGlobalCounts = useCallback(async () => {
    try {
      const [userSnapshot, clipsSnapshot, storiesSnapshot] = await Promise.all([
        getCountFromServer(collection(db, "users")),
        getCountFromServer(collection(db, "clips")),
        getCountFromServer(collection(db, "stories"))
      ]);

      const realClipsCount = clipsSnapshot.data().count;
      const realUsersCount = userSnapshot.data().count;
      const realStoriesCount = storiesSnapshot.data().count;

      setMetrics(prev => ({
        ...prev,
        totalUsers: realUsersCount,
        totalContent: realClipsCount,
        totalStories: realStoriesCount,
        lastSync: new Date()
      }));
    } catch (error: any) {
      addSystemLog('ERROR', `Falha na sincronização global: ${error.message}`);
    }
  }, [addSystemLog]);

  // PING REAL NO FIRESTORE
  const pingFirebase = useCallback(async () => {
    if (!isLive) return;
    const start = performance.now();
    try {
      await getDocs(query(collection(db, "active_sessions"), limit(1)));
      const end = performance.now();
      setDbLatency(Math.round(end - start));
      setNodeStatus('stable');
    } catch (err: any) {
      if (err?.code === 'permission-denied') {
        const end = performance.now();
        setDbLatency(Math.round(end - start));
      } else {
        setDbLatency(999);
        setNodeStatus('critical');
      }
    }
  }, [isLive]);

  useEffect(() => {
    setRegion(Intl.DateTimeFormat().resolvedOptions().timeZone || 'Cabinda / AO');
    const handleOnline = () => { setNetworkStatus('Conectado'); addSystemLog('INFO', 'Conexão à Internet reestabelecida.'); };
    const handleOffline = () => { setNetworkStatus('Offline'); setNodeStatus('critical'); addSystemLog('ERROR', 'Perda de conexão à Internet.'); };
    
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => { window.removeEventListener('online', handleOnline); window.removeEventListener('offline', handleOffline); };
  }, [addSystemLog]);

  // STREAM COMBINADO SEM DUPLICADOS
  useEffect(() => {
    if (!isLive) return;

    const rawMap = new Map<string, any>();

    const processCombined = () => {
      const now = new Date();
      let totalCalculatedBandwidth = 0;
      const parsedSessions: SessionData[] = [];

      rawMap.forEach((data, docKey) => {
        const sessionTime = parseTimestamp(data.timestamp);
        // Descartar sessões inativas há mais de 20 minutos
        if ((now.getTime() - sessionTime.getTime()) / 60000 > 20) return;

        let sessionBandwidth = Number(data.bandwidthUsage || 0.4);
        if (data.resolution) {
          const res = String(data.resolution).toLowerCase();
          if (res.includes('4k')) sessionBandwidth = 2.5;
          else if (res.includes('1080')) sessionBandwidth = 0.8;
          else if (res.includes('720')) sessionBandwidth = 0.4;
        }

        totalCalculatedBandwidth += sessionBandwidth;
        const pathName = data.pathName || data.currentRoute || data.path || '/clips';
        const userId = data.userId || data.id || docKey;

        parsedSessions.push({
          id: data.id || docKey,
          collectionSource: data._collectionSource,
          title: data.title || 'Utilizador Bazar',
          resolution: data.resolution || 'Vertical 9:16',
          bandwidth: sessionBandwidth,
          timestamp: sessionTime,
          userId: userId,
          pathName: pathName,
          deviceType: data.deviceType || (/Mobi|Android/i.test(navigator.userAgent) ? 'mobile' : 'desktop'),
          province: data.province || 'Cabinda / Luanda',
        });
      });

      parsedSessions.sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());
      const activeCount = parsedSessions.length;

      activeSessionsRef.current = activeCount;
      currentBandwidthRef.current = totalCalculatedBandwidth;

      setActiveSessionsList(parsedSessions);
      setMetrics(prev => ({
        ...prev,
        activeSessions: activeCount,
        realBandwidth: totalCalculatedBandwidth
      }));

      // HISTÓRICO POR PÁGINAS
      setPageStats(prevPages => prevPages.map(page => {
        const matches = parsedSessions.filter(s => matchRoute(s.pathName || '', page.routeKey)).length;
        const currentHourLabel = `${now.getHours()}h`;
        const updatedHistory = [...page.hourlyHistory];
        const lastIdx = updatedHistory.length - 1;

        if (lastIdx >= 0 && updatedHistory[lastIdx].hour === currentHourLabel) {
          updatedHistory[lastIdx] = { hour: currentHourLabel, count: Math.max(updatedHistory[lastIdx].count, matches) };
        } else {
          updatedHistory.push({ hour: currentHourLabel, count: matches });
          if (updatedHistory.length > 4) updatedHistory.shift();
        }

        return { ...page, activeCount: matches, hourlyHistory: updatedHistory };
      }));
    };

    const q1 = query(collection(db, "active_sessions"), limit(100));
    const q2 = query(collection(db, "social_active_sessions"), limit(100));

    const unsub1 = onSnapshot(q1, (snapshot) => {
      for (const k of Array.from(rawMap.keys())) {
        if (k.startsWith('act_')) rawMap.delete(k);
      }
      snapshot.docs.forEach(d => rawMap.set(`act_${d.id}`, { id: d.id, _collectionSource: 'active_sessions', ...d.data() }));
      processCombined();
    }, (err) => {
      if (err.code !== 'permission-denied') {
        addSystemLog('WARN', `Stream active_sessions indisponível: ${err.message}`);
      }
    });

    const unsub2 = onSnapshot(q2, (snapshot) => {
      for (const k of Array.from(rawMap.keys())) {
        if (k.startsWith('soc_')) rawMap.delete(k);
      }
      snapshot.docs.forEach(d => rawMap.set(`soc_${d.id}`, { id: d.id, _collectionSource: 'social_active_sessions', ...d.data() }));
      processCombined();
    }, (err) => {
      if (err.code === 'permission-denied') {
        addSystemLog('WARN', 'Coleção social_active_sessions restrita nas regras ativas — a usar active_sessions.');
      } else {
        addSystemLog('WARN', `Stream social_active_sessions indisponível: ${err.message}`);
      }
    });

    const countInterval = setInterval(syncGlobalCounts, 30000);
    const pingInterval = setInterval(pingFirebase, 10000);

    syncGlobalCounts();
    pingFirebase();

    return () => {
      unsub1();
      unsub2();
      clearInterval(countInterval);
      clearInterval(pingInterval);
    };
  }, [isLive, syncGlobalCounts, pingFirebase]);

  // AGRUPAMENTO ESTRITO POR UTILIZADOR PARA O KILL SWITCH (ELIMINA REPETIÇÃO)
  const groupedUserSessions = useMemo<GroupedUserSessions[]>(() => {
    const userMap = new Map<string, SessionData[]>();

    activeSessionsList.forEach((s) => {
      const key = s.userId || s.title || s.id;
      const existing = userMap.get(key) || [];
      userMap.set(key, [...existing, s]);
    });

    const result: GroupedUserSessions[] = [];

    userMap.forEach((sessions, userId) => {
      const mainTitle = sessions[0]?.title || 'Utilizador Anónimo';
      const isMulti = sessions.length > 1;
      const sumBandwidth = sessions.reduce((acc, curr) => acc + curr.bandwidth, 0);
      const prov = sessions[0]?.province || 'Cabinda / Luanda';

      result.push({
        userId,
        displayName: mainTitle,
        sessions,
        isMultiDevice: isMulti,
        totalBandwidth: sumBandwidth,
        mainProvince: prov
      });
    });

    return result;
  }, [activeSessionsList]);

  // GRÁFICO DINÂMICO
  useEffect(() => {
    const ticker = setInterval(() => {
      if (!isLive) return;
      const currentActive = activeSessionsRef.current;
      const actualTraffic = currentBandwidthRef.current; 
      const microVariance = currentActive > 0 ? (Math.random() * 0.08 - 0.04) : 0;
      const finalGraphValue = Math.max(0, actualTraffic + microVariance);

      setPerformanceHistory(prev => {
        const newPoint = {
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
          load: Number(finalGraphValue.toFixed(2)), 
          active: currentActive
        };
        return [...prev.slice(-19), newPoint];
      });

      if (networkStatus === 'Offline' || dbLatency > 1500) setNodeStatus('critical');
      else if (dbLatency > 800) setNodeStatus('warning');
      else setNodeStatus('stable');

    }, 2000);

    return () => clearInterval(ticker);
  }, [isLive, dbLatency, networkStatus]);

  // EXPULSÃO DE SESSÃO DEDICADA
  const handleKillSession = async (session: SessionData) => {
    if (!window.confirm(`ATENÇÃO: Deseja realmente expulsar a sessão do utilizador "${session.title}" na rota ${session.pathName}?`)) return;
    
    const sessionKey = `${session.collectionSource}_${session.id}`;
    setIsKilling(sessionKey);
    addSystemLog('ACTION', `A expulsar sessão ${session.id}...`);
    try {
      await deleteDoc(doc(db, session.collectionSource, session.id));
      addSystemLog('INFO', `Sessão ${session.id} expulsa com sucesso.`);
    } catch (error: any) {
      addSystemLog('ERROR', `Falha ao remover sessão: ${error.message}`);
    } finally {
      setIsKilling(null);
    }
  };

  return (
    <div className={`min-h-screen font-sans p-4 lg:p-8 flex flex-col gap-8 w-full max-w-[100vw] overflow-x-hidden transition-colors duration-500 ${
      l ? 'bg-[#f4f1ea] text-stone-900' : 'bg-[#050505] text-zinc-100'
    }`}>
      
      {/* HEADER PRINCIPAL */}
      <nav className={`flex flex-col md:flex-row justify-between items-start md:items-center gap-6 border-b pb-6 w-full ${l ? 'border-stone-300' : 'border-zinc-900'}`}>
        <div className="flex items-center gap-4">
          <div className={`w-12 h-12 rounded-2xl flex items-center justify-center shadow-lg transition-colors ${
            nodeStatus === 'critical' ? 'bg-red-600 animate-pulse' : nodeStatus === 'warning' ? 'bg-yellow-500' : l ? 'bg-blue-100' : 'bg-blue-600/10 shadow-[0_0_20px_rgba(37,99,235,0.2)]'
          }`}>
            <ShieldAlert size={24} className={nodeStatus === 'stable' ? (l ? 'text-blue-600' : 'text-blue-500') : 'text-white'} />
          </div>
          <div>
            <h1 className="text-2xl sm:text-3xl font-black italic tracking-tighter truncate">BAZAR <span className={l ? 'text-stone-500' : 'text-zinc-500'}>CONTROL</span></h1>
            <p className={`text-[10px] font-mono font-bold uppercase tracking-widest truncate ${l ? 'text-stone-500' : 'text-zinc-500'}`}>Command Center v7.0 • Cabinda / Angola</p>
          </div>
        </div>

        {/* RESUMO EXECUTIVO */}
        <div className={`hidden xl:flex items-center gap-4 px-5 py-2.5 rounded-2xl border ${l ? 'bg-white border-stone-200' : 'bg-zinc-900/60 border-zinc-800'}`}>
          <div className="p-2 rounded-xl bg-blue-500/10 text-blue-500">
            <TrendingUp size={18} />
          </div>
          <div>
            <p className="text-[10px] font-bold uppercase text-zinc-400">Tendência de Alcance Global</p>
            <p className="text-xs font-black text-blue-500">{metrics.totalContent} Cortes Reais • {metrics.totalUsers} Criadores</p>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-end sm:items-center gap-4 w-full md:w-auto">
          <div className={`flex items-center gap-4 p-2.5 rounded-2xl border backdrop-blur-md w-full sm:w-auto overflow-x-auto ${
            l ? 'bg-white/80 border-stone-200 shadow-sm' : 'bg-zinc-900/40 border-zinc-800/50'
          }`}>
            <button 
              onClick={() => setIsLive(!isLive)}
              className={`flex items-center gap-2 px-6 py-3 rounded-xl text-xs font-black transition-all whitespace-nowrap ${
                isLive 
                  ? 'bg-blue-600 text-white shadow-lg shadow-blue-600/20' 
                  : l ? 'bg-stone-200 text-stone-500 hover:bg-stone-300' : 'bg-zinc-800 text-zinc-400 hover:bg-zinc-700'
              }`}
            >
              {isLive ? <RefreshCcw size={16} className="animate-spin-slow" /> : <Power size={16} />}
              {isLive ? 'SISTEMA ONLINE' : 'SISTEMA PAUSADO'}
            </button>
            <div className={`h-10 w-[1px] mx-2 shrink-0 ${l ? 'bg-stone-300' : 'bg-zinc-800'}`} />
            <div className="px-4 text-right shrink-0">
              <p className={`text-[9px] font-bold uppercase tracking-widest ${l ? 'text-stone-500' : 'text-zinc-500'}`}>Última Sync</p>
              <p className={`text-xs font-mono font-bold ${l ? 'text-blue-600' : 'text-blue-400'}`}>{metrics.lastSync.toLocaleTimeString()}</p>
            </div>
          </div>
          
          <button
            type="button"
            onClick={toggleDayMode}
            className={`px-4 py-3.5 rounded-2xl text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-2 border transition-all shrink-0 w-full sm:w-auto ${
              l ? 'bg-amber-200/60 border-amber-400 text-amber-900 shadow-inner' : 'bg-zinc-900 border-zinc-700 text-amber-400 hover:border-zinc-500'
            }`}
          >
            {l ? <Sun size={16} className="text-amber-600" /> : <Moon size={16} />}
          </button>
        </div>
      </nav>

      {/* CARDS DE MÉTRICAS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 w-full">
        <MetricCard l={l} icon={<Users size={20}/>} title="Perfis Registados" value={metrics.totalUsers.toLocaleString()} detail="Criadores na rede social" color={l ? '#2563eb' : '#3b82f6'} />

        <div onClick={() => setActiveModal('killswitch')} className="cursor-pointer">
          <MetricCard l={l} icon={<Activity size={20}/>} title="Sessões Concorrentes" value={metrics.activeSessions.toLocaleString()} detail="Espectadores neste momento" color={l ? '#7e22ce' : '#a855f7'} pulse={isLive && metrics.activeSessions > 0} />
        </div>

        <MetricCard l={l} icon={<Film size={20}/>} title="Cortes Partilhados" value={metrics.totalContent.toLocaleString()} detail="Reels e vídeos no Firestore" color={l ? '#059669' : '#10b981'} />

        <div onClick={() => setActiveModal('traffic_monitor')} className="cursor-pointer">
          <MetricCard l={l} icon={<Wifi size={20}/>} title="Tráfego Estimado" value={`${metrics.realBandwidth.toFixed(2)} MB/s`} detail="Saída agregada de dados" color={nodeStatus === 'critical' ? '#ef4444' : (l ? '#d97706' : '#f59e0b')} />
        </div>
      </div>

      {/* GRÁFICO DE TRÁFEGO GLOBAL */}
      <section className="w-full">
        <div 
          onClick={() => setActiveModal('traffic_monitor')}
          className={`border p-6 sm:p-8 rounded-[2.5rem] relative overflow-hidden h-[420px] flex flex-col w-full shadow-lg transition-all cursor-pointer hover:border-blue-500 ${
            l ? 'bg-white border-stone-300' : 'bg-zinc-900/20 border-zinc-800'
          }`}
        >
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
            <div>
              <h3 className={`text-sm font-black uppercase tracking-[0.2em] flex items-center gap-2 ${l ? 'text-stone-500' : 'text-zinc-400'}`}>
                Monitor Global de Tráfego Social <ArrowUpRight size={16} className="text-blue-500" />
              </h3>
            </div>
            <div className="flex items-center gap-4 sm:gap-6">
              <span className={`flex items-center gap-2 text-[10px] font-black tracking-widest uppercase ${l ? 'text-blue-600' : 'text-blue-500'}`}>
                <div className={`w-2.5 h-2.5 rounded-full animate-ping ${l ? 'bg-blue-600' : 'bg-blue-500'}`} /> Tráfego (MB/s)
              </span>
              <span className={`flex items-center gap-2 text-[10px] font-black tracking-widest uppercase ${l ? 'text-purple-600' : 'text-purple-500'}`}>
                <div className={`w-2.5 h-2.5 rounded-full ${l ? 'bg-purple-600' : 'bg-purple-500'}`} /> Sessões Ativas
              </span>
            </div>
          </div>

          <div className="flex-1 w-full min-h-0">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={performanceHistory}>
                <defs>
                  <linearGradient id="colorLoad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={l ? "#2563eb" : "#3b82f6"} stopOpacity={0.3}/>
                    <stop offset="95%" stopColor={l ? "#2563eb" : "#3b82f6"} stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke={l ? '#e7e5e4' : '#1a1a1a'} vertical={false} />
                <XAxis dataKey="time" stroke={l ? '#a8a29e' : '#555'} fontSize={10} axisLine={false} tickLine={false} dy={10} />
                <YAxis stroke={l ? '#a8a29e' : '#555'} fontSize={10} axisLine={false} tickLine={false} dx={-10} width={30} />
                <Tooltip 
                  contentStyle={{ 
                    backgroundColor: l ? '#fff' : '#09090b', 
                    border: `1px solid ${l ? '#d6d3d1' : '#27272a'}`, 
                    borderRadius: '16px', 
                    color: l ? '#1c1917' : '#fff' 
                  }} 
                  itemStyle={{ fontSize: '12px', fontWeight: 'bold' }} 
                />
                <Area isAnimationActive={false} type="monotone" dataKey="load" stroke={l ? '#2563eb' : '#3b82f6'} strokeWidth={3} fill="url(#colorLoad)" />
                <Area isAnimationActive={false} type="step" dataKey="active" stroke={l ? '#9333ea' : '#a855f7'} strokeWidth={2} fill="transparent" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      {/* INSPEÇÃO DE REDE POR PÁGINAS & ROTAS (ABRE A INSPEÇÃO DAQUELA ROTA ESPECÍFICA) */}
      <section className="w-full space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h3 className={`text-base font-black uppercase tracking-[0.15em] ${l ? 'text-stone-800' : 'text-zinc-200'}`}>Inspeção de Rede por Páginas & Rotas</h3>
            <p className={`text-xs ${l ? 'text-stone-500' : 'text-zinc-500'}`}>Clica num card para ver os utilizadores ligados exatamente a esta rota</p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-3 gap-6">
          {pageStats.map(page => (
            <div 
              key={page.routeKey} 
              onClick={() => {
                setSelectedRouteForInspect(page);
                setActiveModal('route_inspect');
              }}
              className={`p-6 rounded-[2rem] border flex flex-col justify-between transition-all shadow-sm cursor-pointer ${
                l ? 'bg-white border-stone-300 hover:border-blue-400' : 'bg-zinc-900/30 border-zinc-800 hover:border-zinc-700'
              }`}
            >
              <div>
                <div className="flex justify-between items-start mb-3">
                  <span className={`text-[9px] font-mono font-black uppercase px-2.5 py-0.5 rounded-full ${l ? 'bg-blue-100 text-blue-700' : 'bg-blue-500/10 text-blue-400'}`}>
                    Rota Ativa
                  </span>
                  <span className={`text-xs font-black font-mono flex items-center gap-1 ${page.activeCount > 0 ? 'text-emerald-500' : 'text-zinc-500'}`}>
                    <Eye size={12} /> {page.activeCount} online
                  </span>
                </div>
                <h4 className={`text-sm font-bold mb-1 ${l ? 'text-stone-900' : 'text-white'}`}>{page.label}</h4>
                <p className={`text-[10px] font-mono mb-4 ${l ? 'text-stone-400' : 'text-zinc-500'}`}>Chave: {page.routeKey}</p>
              </div>

              <div className={`space-y-1.5 pt-3 border-t ${l ? 'border-stone-200' : 'border-zinc-800/80'}`}>
                <span className={`text-[9px] uppercase font-bold tracking-wider ${l ? 'text-stone-500' : 'text-zinc-500'}`}>Memória Horária (Ativa):</span>
                <div className="grid grid-cols-4 gap-1 text-center font-mono">
                  {page.hourlyHistory.length > 0 ? page.hourlyHistory.map((h, hIdx) => (
                    <div key={hIdx} className={`p-1.5 rounded-xl border text-[9px] ${l ? 'bg-stone-50 border-stone-200' : 'bg-black/40 border-zinc-800'}`}>
                      <div className={`text-[8px] ${l ? 'text-stone-400' : 'text-zinc-500'}`}>{h.hour}</div>
                      <div className={`font-bold ${l ? 'text-blue-600' : 'text-blue-400'}`}>{h.count}</div>
                    </div>
                  )) : (
                    <div className={`col-span-4 text-[9px] p-2 text-left italic ${l ? 'text-stone-500' : 'text-zinc-500'}`}>Sem histórico recente</div>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* QUADRO DE 3 COLUNAS INTEGRADO */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-8 w-full mt-4">
        
        {/* 1. TERMINAL */}
        <div 
          onClick={() => setActiveModal('terminal')}
          className={`border p-6 rounded-[2.5rem] shadow-inner h-[380px] flex flex-col relative overflow-hidden w-full cursor-pointer transition-all hover:border-purple-500 ${
            l ? 'bg-stone-50 border-stone-300 shadow-md' : 'bg-[#050505] border-zinc-800'
          }`}
        >
          <div className={`flex items-center justify-between mb-4 border-b pb-4 ${l ? 'border-stone-200' : 'border-zinc-900'}`}>
            <div className="flex items-center gap-2">
              <Terminal size={18} className={l ? 'text-stone-500' : 'text-zinc-500'} />
              <h3 className={`text-xs font-black uppercase tracking-widest ${l ? 'text-stone-500' : 'text-zinc-500'}`}>Terminal do Sistema</h3>
            </div>
            <span className="text-[10px] font-bold text-purple-400 uppercase flex items-center gap-1">
              Expandir <ArrowUpRight size={12} />
            </span>
          </div>
          
          <div className="flex-1 overflow-y-auto pr-4 font-mono text-[11px] space-y-2 custom-scrollbar">
            {recentLogs.length > 0 ? recentLogs.map((log) => (
              <div key={log.id} className={`flex flex-col sm:flex-row gap-2 sm:gap-4 border-b pb-2 p-1.5 rounded transition-colors break-words ${
                l ? 'border-stone-200 hover:bg-stone-200/50' : 'border-zinc-900/50 hover:bg-zinc-900/40'
              }`}>
                <span className={`shrink-0 ${l ? 'text-stone-500' : 'text-zinc-600'}`}>[{log.time.toLocaleTimeString()}]</span>
                <span className={`shrink-0 font-bold ${
                  log.type === 'ERROR' ? (l ? 'text-red-600' : 'text-red-500') 
                  : log.type === 'WARN' ? (l ? 'text-amber-600' : 'text-yellow-500') 
                  : log.type === 'ACTION' ? (l ? 'text-purple-600' : 'text-purple-400') 
                  : (l ? 'text-blue-600' : 'text-blue-400')
                }`}>[{log.type}]</span>
                <span className={log.type === 'ERROR' ? (l ? 'text-red-500' : 'text-red-300') : (l ? 'text-stone-700' : 'text-zinc-400')}>{log.message}</span>
              </div>
            )) : (
              <div className={`italic flex items-center justify-center h-full ${l ? 'text-stone-400' : 'text-zinc-700'}`}>Nenhum evento registado.</div>
            )}
          </div>
        </div>

        {/* 2. KILL SWITCH DIRETO (ESTRITAMENTE AGRUPADO POR UTILIZADOR - SEM REPETIÇÕES) */}
        <div 
          onClick={() => setActiveModal('killswitch')}
          className={`border p-6 rounded-[2.5rem] flex-1 flex flex-col h-[380px] w-full cursor-pointer transition-all hover:border-red-500 ${
            l ? 'bg-white border-stone-300' : 'bg-zinc-900/30 border-zinc-800'
          }`}
        >
           <div className="flex justify-between items-center mb-6 border-b pb-4 border-zinc-800/40">
              <h3 className={`text-xs font-black uppercase tracking-widest flex items-center gap-2 ${l ? 'text-stone-500' : 'text-zinc-400'}`}>
                <Lock size={16} className={`${l ? 'text-red-600' : 'text-red-500'} shrink-0`}/> Kill Switch Direto
              </h3>
              <span className={`text-[10px] font-black px-3 py-1 rounded-full border shrink-0 ${
                l ? 'bg-red-100 text-red-700 border-red-200' : 'bg-red-600/20 text-red-400 border-red-600/30'
              }`}>
                {groupedUserSessions.length} CONTAS ONLINE
              </span>
           </div>

           <div className="flex-1 overflow-y-auto pr-2 space-y-3 custom-scrollbar">
              {groupedUserSessions.length > 0 ? groupedUserSessions.map((group) => (
                <div key={group.userId} className={`border p-3.5 rounded-2xl relative group transition-colors ${
                  l ? 'bg-stone-50 border-stone-200 hover:border-stone-400' : 'bg-black/50 border-zinc-800 hover:border-zinc-600'
                }`}>
                  <div className="flex justify-between items-start mb-1">
                    <div className="min-w-0 flex-1">
                      <p className={`text-[10px] font-mono uppercase truncate pr-2 ${l ? 'text-stone-500' : 'text-zinc-500'}`}>
                        ID: {group.userId.slice(0, 8)} | Província: {group.mainProvince}
                      </p>
                      {group.isMultiDevice && (
                        <span className="text-[9px] font-black text-amber-500 uppercase flex items-center gap-1 mt-0.5">
                          <Smartphone size={10} /> [{group.sessions.length} Dispositivos Conectados]
                        </span>
                      )}
                    </div>
                  </div>
                  <h4 className={`text-xs font-bold truncate ${l ? 'text-stone-800' : 'text-white'}`}>{group.displayName}</h4>
                  
                  <div className="mt-2 text-[10px] text-zinc-400 font-mono space-y-1">
                    {group.sessions.map((s, idx) => (
                      <div key={`${s.collectionSource}_${s.id}_${idx}`} className="flex justify-between items-center bg-black/20 p-1.5 rounded-lg">
                        <span className="truncate">📱 {s.deviceType} • {s.pathName}</span>
                        <button 
                          onClick={(e) => { e.stopPropagation(); handleKillSession(s); }}
                          disabled={isKilling === `${s.collectionSource}_${s.id}`}
                          className="px-2 py-0.5 rounded bg-red-600/20 hover:bg-red-600 text-red-400 hover:text-white font-bold text-[9px] shrink-0"
                        >
                          Expulsar
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )) : (
                <div className={`h-full flex flex-col items-center justify-center border-2 border-dashed rounded-2xl p-6 text-center ${
                  l ? 'text-stone-400 border-stone-300' : 'text-zinc-600 border-zinc-800'
                }`}>
                  <Users size={32} className="mb-3 opacity-20" />
                  <p className="text-xs font-black uppercase tracking-widest">Nenhum utilizador ativo.</p>
                </div>
              )}
           </div>
        </div>

        {/* 3. DIAGNÓSTICO DE NÓS */}
        <div 
          onClick={() => setActiveModal('diagnostics')}
          className={`border p-6 rounded-[2.5rem] w-full cursor-pointer transition-all hover:border-blue-500 h-[380px] flex flex-col justify-between ${
            l ? 'bg-white border-stone-300' : 'bg-black border-zinc-800'
          }`}
        >
          <div>
            <h3 className={`text-xs font-black uppercase tracking-widest mb-6 flex items-center gap-2 ${l ? 'text-stone-500' : 'text-zinc-500'}`}>
              <Layers size={14} /> DIAGNÓSTICO DE NÓS
            </h3>
            <div className="space-y-6">
              <NodeItem 
                l={l} 
                label="Firestore Realtime" 
                status={dbLatency > 800 ? "Lento" : "Operacional"} 
                latency={`${dbLatency}ms`} 
                health={Math.max(10, Math.min(100, 100 - Math.round(dbLatency / 10)))} 
              />
              <NodeItem l={l} label="Gateway Social Auth" status={networkStatus === 'Conectado' ? "Estável" : "Offline"} latency="-- ms" health={networkStatus === 'Conectado' ? 100 : 0} />
            </div>
          </div>
          <div className={`text-[10px] font-mono pt-4 border-t ${l ? 'text-stone-400 border-stone-200' : 'text-zinc-600 border-zinc-900'}`}>
            Coleções ativas em tempo real: active_sessions / social_active_sessions / clips / users / stories
          </div>
        </div>

      </div>

      {/* FOOTER */}
      <footer className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6 pt-6 w-full">
        <div onClick={() => setActiveModal('security')} className="cursor-pointer">
          <HealthBadge l={l} icon={isSSL ? <ShieldCheck className="text-blue-500" /> : <AlertTriangle className="text-red-500" />} title="Segurança da Camada" status={isSSL ? "Conexão Segura" : "Inseguro (IP Local)"} danger={!isSSL} />
        </div>
        <HealthBadge l={l} icon={<Globe className={l ? "text-emerald-600" : "text-emerald-500"} />} title="Região de Controlo" status={region} />
        <HealthBadge l={l} icon={networkStatus === 'Conectado' ? <Wifi className={l ? "text-purple-600" : "text-purple-500"} /> : <WifiOff className="text-red-500" />} title="Status da Rede" status={networkStatus} danger={networkStatus === 'Offline'} />
      </footer>

      {/* ============================================================================ */}
      {/* SEGUNDAS PÁGINAS INTEIRAS / MODAIS DE INSPEÇÃO AVANÇADA */}
      {/* ============================================================================ */}

      {/* MODAL 1: INSPEÇÃO DE ROTA ESPECÍFICA CLICADA */}
      {activeModal === 'route_inspect' && selectedRouteForInspect && (
        <div className="fixed inset-0 z-[1000] bg-black/95 backdrop-blur-2xl flex flex-col p-6 text-white animate-fade-in">
          <div className="flex items-center justify-between pb-4 border-b border-zinc-800">
            <div className="flex items-center gap-3">
              <Eye className="text-blue-500" size={24} />
              <div>
                <h2 className="text-xl font-black">{selectedRouteForInspect.label}</h2>
                <p className="text-xs text-zinc-400">Utilizadores ativos conectados especificamente nesta rota</p>
              </div>
            </div>
            <button onClick={() => setActiveModal('none')} className="p-2 rounded-full bg-zinc-900 text-zinc-400">
              <X size={20} />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto py-6">
            {activeSessionsList.filter(s => matchRoute(s.pathName, selectedRouteForInspect.routeKey)).length === 0 ? (
              <div className="text-center py-20 text-zinc-500">
                <Users size={48} className="mx-auto mb-3 opacity-30" />
                <p className="font-bold">Nenhum utilizador ativo nesta rota no momento.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {activeSessionsList
                  .filter(s => matchRoute(s.pathName, selectedRouteForInspect.routeKey))
                  .map((session, sIdx) => (
                    <div key={`${session.collectionSource}_${session.id}_${sIdx}`} className="p-5 rounded-3xl bg-zinc-900 border border-zinc-800 space-y-3">
                      <div className="flex justify-between items-start">
                        <div>
                          <p className="font-bold text-sm text-white">{session.title}</p>
                          <p className="text-xs text-zinc-500 font-mono">ID: {session.id}</p>
                        </div>
                        <span className="px-2 py-0.5 rounded bg-green-500/10 text-green-400 text-[10px] font-black">ONLINE</span>
                      </div>
                      
                      <div className="text-xs text-zinc-400 space-y-1">
                        <p>📱 Dispositivo: <span className="text-white font-medium">{session.deviceType}</span></p>
                        <p>📍 Província: <span className="text-white font-medium">{session.province}</span></p>
                        <p>⚡ Consumo: <span className="text-amber-400 font-bold">{session.bandwidth} MB/s</span></p>
                      </div>

                      <div className="flex gap-2 pt-2">
                        <button
                          onClick={() => setSelectedSessionForInspect(session)}
                          className="flex-1 py-2 rounded-xl bg-blue-600/20 hover:bg-blue-600 text-blue-400 hover:text-white font-bold text-xs"
                        >
                          Inspecionar Ecrã
                        </button>
                        <button
                          onClick={() => handleKillSession(session)}
                          className="py-2 px-3 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold text-xs"
                        >
                          Expulsar
                        </button>
                      </div>
                    </div>
                  ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* MODAL 2: KILL SWITCH COMPLETO */}
      {activeModal === 'killswitch' && (
        <div className="fixed inset-0 z-[1000] bg-black/95 backdrop-blur-2xl flex flex-col p-6 text-white animate-fade-in">
          <div className="flex items-center justify-between pb-4 border-b border-zinc-800">
            <div className="flex items-center gap-3">
              <Lock className="text-red-500" size={24} />
              <h2 className="text-xl font-black">Central de Expulsão de Sessões ({groupedUserSessions.length} Contas Reais)</h2>
            </div>
            <button onClick={() => setActiveModal('none')} className="p-2 rounded-full bg-zinc-900 text-zinc-400">
              <X size={20} />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto py-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {groupedUserSessions.map((group) => (
              <div key={group.userId} className="p-6 rounded-3xl bg-zinc-900 border border-zinc-800 flex flex-col justify-between space-y-4">
                <div>
                  <div className="flex justify-between items-start mb-2">
                    <h3 className="font-bold text-base text-white">{group.displayName}</h3>
                    {group.isMultiDevice && (
                      <span className="px-2.5 py-1 rounded bg-amber-500/20 text-amber-400 text-[10px] font-black">
                        {group.sessions.length} DISPOSITIVOS
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-zinc-500 font-mono mb-3">ID Utilizador: {group.userId}</p>
                  <p className="text-xs text-zinc-400">Província Principal: <span className="text-white font-bold">{group.mainProvince}</span></p>
                  <p className="text-xs text-zinc-400">Consumo Total: <span className="text-amber-400 font-bold">{group.totalBandwidth.toFixed(2)} MB/s</span></p>

                  <div className="mt-4 space-y-2 border-t border-zinc-800 pt-3">
                    <p className="text-[10px] font-bold text-zinc-500 uppercase">Sessões Ativas deste Utilizador:</p>
                    {group.sessions.map((s, idx) => (
                      <div key={`${s.collectionSource}_${s.id}_${idx}`} className="p-2 rounded-xl bg-black/40 border border-zinc-800 flex items-center justify-between text-xs">
                        <div>
                          <p className="font-bold text-white text-[11px]">{s.deviceType} • {s.pathName}</p>
                          <p className="text-[9px] text-zinc-500">{s.timestamp.toLocaleTimeString()}</p>
                        </div>
                        <div className="flex gap-1">
                          <button
                            onClick={() => setSelectedSessionForInspect(s)}
                            className="p-1.5 rounded bg-blue-600/20 text-blue-400 hover:bg-blue-600 hover:text-white"
                            title="Inspecionar"
                          >
                            <Eye size={12} />
                          </button>
                          <button
                            onClick={() => handleKillSession(s)}
                            className="p-1.5 rounded bg-red-600/20 text-red-400 hover:bg-red-600 hover:text-white"
                            title="Expulsar esta sessão"
                          >
                            <Trash2 size={12} />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* MODAL 3: INSPECIONAR ECRÃ INDIVIDUAL */}
      {selectedSessionForInspect && (
        <div className="fixed inset-0 z-[1200] bg-black/95 backdrop-blur-2xl flex flex-col p-6 text-white animate-fade-in">
          <div className="flex items-center justify-between pb-4 border-b border-zinc-800">
            <div className="flex items-center gap-3">
              <Eye className="text-blue-500" size={24} />
              <div>
                <h2 className="text-xl font-black">Inspeção do Dispositivo do Utilizador</h2>
                <p className="text-xs text-zinc-400">Sessão: {selectedSessionForInspect.id}</p>
              </div>
            </div>
            <button onClick={() => setSelectedSessionForInspect(null)} className="p-2 rounded-full bg-zinc-900 text-zinc-400">
              <X size={20} />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto py-6 grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="p-6 rounded-3xl bg-zinc-900 border border-zinc-800 space-y-4">
              <h3 className="font-black text-sm uppercase text-blue-400">Dados do Dispositivo</h3>
              <p className="text-sm">Nome/Título: <span className="font-bold">{selectedSessionForInspect.title}</span></p>
              <p className="text-sm">Rota Atual: <span className="font-bold text-green-400">{selectedSessionForInspect.pathName}</span></p>
              <p className="text-sm">Resolução: <span className="font-bold">{selectedSessionForInspect.resolution}</span></p>
              <p className="text-sm">Consumo Estimado: <span className="font-bold">{selectedSessionForInspect.bandwidth} MB/s</span></p>
              <p className="text-sm">Região: <span className="font-bold">{selectedSessionForInspect.province}</span></p>
            </div>

            <div className="p-6 rounded-3xl bg-zinc-900 border border-zinc-800 flex flex-col justify-between">
              <div>
                <h3 className="font-black text-sm uppercase text-red-500">Controlo Direto de Segurança</h3>
                <p className="text-xs text-zinc-400 mt-2">Derruba a ligação e expulsa o utilizador imediatamente do sistema.</p>
              </div>

              <button
                onClick={() => {
                  handleKillSession(selectedSessionForInspect);
                  setSelectedSessionForInspect(null);
                }}
                className="w-full py-3.5 rounded-2xl bg-red-600 hover:bg-red-700 text-white font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2"
              >
                <Trash2 size={16} /> Expulsar e Destruir Conexão
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 4: TERMINAL COMPLETO */}
      {activeModal === 'terminal' && (
        <div className="fixed inset-0 z-[1000] bg-black/95 backdrop-blur-2xl flex flex-col p-6 text-white animate-fade-in">
          <div className="flex items-center justify-between pb-4 border-b border-zinc-800">
            <div className="flex items-center gap-3">
              <Terminal className="text-purple-500" size={24} />
              <h2 className="text-xl font-black">Terminal do Sistema (Logs Consolidados)</h2>
            </div>
            <button onClick={() => setActiveModal('none')} className="p-2 rounded-full bg-zinc-900 text-zinc-400">
              <X size={20} />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto py-6 font-mono text-xs space-y-2">
            {recentLogs.map((log) => (
              <div key={log.id} className="p-3 rounded-xl bg-zinc-900/80 border border-zinc-800 flex gap-4">
                <span className="text-zinc-500">[{log.time.toLocaleTimeString()}]</span>
                <span className="font-bold text-purple-400">[{log.type}]</span>
                <span className="text-zinc-200">{log.message}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* MODAL 5: SEGURANÇA E SSL */}
      {activeModal === 'security' && (
        <div className="fixed inset-0 z-[1000] bg-black/95 backdrop-blur-2xl flex flex-col p-6 text-white animate-fade-in">
          <div className="flex items-center justify-between pb-4 border-b border-zinc-800">
            <div className="flex items-center gap-3">
              <ShieldCheck className="text-blue-500" size={24} />
              <h2 className="text-xl font-black">Análise da Camada de Segurança (SSL & IP)</h2>
            </div>
            <button onClick={() => setActiveModal('none')} className="p-2 rounded-full bg-zinc-900 text-zinc-400">
              <X size={20} />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto py-6 space-y-6">
            <div className="p-6 rounded-3xl bg-zinc-900 border border-zinc-800 space-y-3">
              <h3 className="font-bold text-lg text-amber-400">Por que razão aparece "Inseguro" no topo do navegador?</h3>
              <p className="text-sm text-zinc-300 leading-relaxed">
                A indicação <span className="text-red-400 font-bold">"Inseguro"</span> surge porque o painel está a ser acedido através do IP local (<code className="bg-black px-2 py-1 rounded text-blue-400">http://192.168.0.125:5173</code>) sem certificado SSL ativo durante o desenvolvimento.
              </p>
              <p className="text-sm text-zinc-300 leading-relaxed">
                Em produção no domínio HTTPS oficial, o certificado encripta os dados e a indicação muda para <span className="text-emerald-400 font-bold">"Conexão Segura"</span>.
              </p>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};

const MetricCard = ({ icon, title, value, detail, color, pulse, l }: any) => (
  <div className={`border p-6 rounded-[2.5rem] transition-all group relative overflow-hidden w-full shadow-lg ${
    l ? 'bg-white border-stone-300 hover:bg-stone-50' : 'bg-zinc-900/30 border-zinc-800 hover:bg-zinc-900/50'
  }`}>
    <div className={`absolute top-0 right-0 w-32 h-32 blur-[80px] transition-opacity ${l ? 'opacity-10 group-hover:opacity-20' : 'opacity-5 group-hover:opacity-10 bg-white'}`} style={{ backgroundColor: color }} />
    <div className="flex justify-between items-start mb-6 relative z-10">
      <div className={`p-3 rounded-2xl transition-colors border shadow-sm group-hover:scale-105 ${
        l ? 'bg-white border-stone-200 text-stone-500' : 'bg-black border-zinc-800 text-zinc-500 group-hover:text-white shadow-xl'
      }`} style={{ color: pulse ? color : '' }}>
        {icon}
      </div>
      {pulse && <div className="w-2.5 h-2.5 rounded-full animate-ping" style={{ backgroundColor: color }} />}
    </div>
    <p className={`text-[10px] font-black uppercase tracking-[0.2em] mb-2 relative z-10 truncate ${l ? 'text-stone-500' : 'text-zinc-500'}`}>{title}</p>
    <h2 className="text-3xl sm:text-4xl font-black tracking-tighter mb-2 relative z-10 truncate" style={{ color: color }}>{value}</h2>
    <p className={`text-[11px] font-medium relative z-10 truncate ${l ? 'text-stone-500' : 'text-zinc-600'}`}>{detail}</p>
  </div>
);

const NodeItem = ({ label, status, latency, health, l }: any) => {
  const isDegraded = status === 'Lento' || status === 'Offline';
  return (
    <div className="group w-full">
      <div className="flex justify-between items-center mb-2">
        <span className={`text-[11px] font-bold ${l ? 'text-stone-600' : 'text-zinc-400'}`}>{label}</span>
        <span className={`text-[9px] font-black uppercase ${isDegraded ? 'text-red-500' : 'text-green-500'}`}>{status}</span>
      </div>
      <div className={`w-full h-2 rounded-full overflow-hidden shadow-inner ${l ? 'bg-stone-200' : 'bg-zinc-900'}`}>
        <div className={`h-full rounded-full transition-all duration-1000 ${isDegraded ? 'bg-red-600' : 'bg-blue-600'}`} style={{ width: `${health}%` }} />
      </div>
      <div className="flex justify-between mt-2">
        <span className={`text-[9px] font-mono tracking-widest uppercase ${l ? 'text-stone-400' : 'text-zinc-600'}`}>LATÊNCIA: {latency}</span>
        <span className={`text-[9px] font-mono tracking-widest uppercase ${l ? 'text-stone-400' : 'text-zinc-600'}`}>SAÚDE: {Math.round(health)}%</span>
      </div>
    </div>
  );
};

const HealthBadge = ({ icon, title, status, danger, l }: any) => (
  <div className={`border p-6 rounded-3xl flex items-center gap-4 transition-colors w-full overflow-hidden shadow-sm ${
    danger 
      ? (l ? 'border-red-300 bg-red-50' : 'border-red-900/50 bg-red-900/10') 
      : (l ? 'border-stone-300 bg-white' : 'border-zinc-800/80 bg-zinc-900/20')
  }`}>
    <div className={`p-3.5 rounded-2xl border shrink-0 shadow-sm ${
      danger 
        ? (l ? 'border-red-200 bg-white' : 'border-red-800 bg-black shadow-lg') 
        : (l ? 'border-stone-200 bg-stone-50' : 'border-zinc-800 bg-black shadow-lg')
    }`}>{icon}</div>
    <div className="min-w-0 flex-1">
      <p className={`text-[9px] font-black uppercase tracking-widest mb-1 truncate ${l ? 'text-stone-500' : 'text-zinc-500'}`}>{title}</p>
      <h4 className={`text-xs font-bold uppercase tracking-wider truncate ${danger ? 'text-red-500' : (l ? 'text-stone-800' : 'text-white')}`}>{status}</h4>
    </div>
  </div>
);

export default AdminDashboardV7;