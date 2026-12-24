import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { 
  Users, Search, AlertTriangle, CheckCircle, XCircle, Calendar, 
  Clock, RefreshCw, Sun, Moon, Briefcase, DollarSign, Plus, Trash2, 
  ShieldCheck, TrendingUp, X, Save, Loader2, Activity 
} from 'lucide-react';
import { db } from '../../../shared/services/firebase';
import { 
  collection, query, onSnapshot, doc, updateDoc, orderBy, 
  addDoc, deleteDoc, serverTimestamp 
} from 'firebase/firestore';

interface UserSub {
  id: string;
  email: string;
  plan?: string;
  status?: string;
  subscriptionStatus?: 'active' | 'expired' | 'canceled' | 'waiting_payment' | 'pending';
  subscriptionEnds?: any;
  createdAt?: any;
}

interface Sponsor {
  id: string;
  brandName: string;
  category: string;
  tier: 'gold' | 'silver' | 'bronze' | 'title';
  monthlyValueUSD: number;
  status: 'active' | 'pending' | 'expired';
  contactEmail: string;
  impressions: number;
  contractEnds?: any;
}

const Subscriptions = () => {
  const [activeTab, setActiveTab] = useState<'subscriptions' | 'sponsors'>('subscriptions');
  
  // States - Subscriptions
  const [users, setUsers] = useState<UserSub[]>([]);
  const [activeSessionsCount, setActiveSessionsCount] = useState<number>(0);
  const [searchTermSub, setSearchTermSub] = useState('');
  const [filterMode, setFilterMode] = useState<'all' | 'active' | 'risk'>('all');

  // States - Sponsors
  const [sponsors, setSponsors] = useState<Sponsor[]>([]);
  const [searchTermSp, setSearchTermSp] = useState('');
  const [showSponsorModal, setShowSponsorModal] = useState(false);
  const [sponsorForm, setSponsorForm] = useState({
    brandName: '', category: 'Tecnologia / Telco', tier: 'gold' as Sponsor['tier'],
    monthlyValueUSD: 1500, status: 'active' as Sponsor['status'],
    contactEmail: '', impressions: 50000
  });
  const [loadingSp, setLoadingSp] = useState(false);

  // Tema
  const [localLight, setLocalLight] = useState<boolean>(() => {
    const h = new Date().getHours();
    return h >= 6 && h < 18;
  });
  const l = localLight;

  // Ouvinte Subscrições & Sessões Concorrentes Globais (social_active_sessions)
  useEffect(() => {
    const q = query(collection(db, 'users'), orderBy('createdAt', 'desc'));
    const unsubscribeUsers = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map(docItem => ({ id: docItem.id, ...docItem.data() })) as UserSub[];
      const subscribers = data.filter(u => 
        u.subscriptionStatus === 'active' || 
        u.subscriptionStatus === 'expired' || 
        u.subscriptionStatus === 'canceled' || 
        u.status === 'expired' ||
        u.plan
      );
      setUsers(subscribers);
    }, () => {});

    // Sincronizando com a coleção unificada de sessões ativas da telemetria
    const unsubscribeSessions = onSnapshot(collection(db, 'social_active_sessions'), (snapshot) => {
      setActiveSessionsCount(snapshot.size);
    }, () => {});

    return () => {
      unsubscribeUsers();
      unsubscribeSessions();
    };
  }, []);

  // Ouvinte Patrocínios (coleção 'sponsors')
  useEffect(() => {
    const q = query(collection(db, 'sponsors'), orderBy('brandName'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map(docItem => ({ id: docItem.id, ...docItem.data() })) as Sponsor[];
      setSponsors(data.length > 0 ? data : [
        { id: 'sp_1', brandName: 'Unitel / 5G Cabinda', category: 'Telecom', tier: 'title', monthlyValueUSD: 4500, status: 'active', contactEmail: 'parcerias@unitel.ao', impressions: 120000 },
        { id: 'sp_2', brandName: 'BFA Digital', category: 'Banca', tier: 'gold', monthlyValueUSD: 2500, status: 'active', contactEmail: 'marketing@bfa.ao', impressions: 75000 }
      ]);
    }, () => {
      setSponsors([
        { id: 'sp_1', brandName: 'Unitel / 5G Cabinda', category: 'Telecom', tier: 'title', monthlyValueUSD: 4500, status: 'active', contactEmail: 'parcerias@unitel.ao', impressions: 120000 },
        { id: 'sp_2', brandName: 'BFA Digital', category: 'Banca', tier: 'gold', monthlyValueUSD: 2500, status: 'active', contactEmail: 'marketing@bfa.ao', impressions: 75000 }
      ]);
    });
    return () => unsubscribe();
  }, []);

  const logSystemAction = useCallback(async (type: 'success' | 'warning' | 'error', message: string, origin = 'Sub_Sponsor_Manager') => {
    try { 
      await addDoc(collection(db, 'system_logs'), { type, message, timestamp: serverTimestamp(), origin }); 
    } catch (e) {}
  }, []);

  const getDaysLeft = useCallback((endDate: any) => {
    if (!endDate) return 0;
    const end = endDate.toDate ? endDate.toDate() : new Date(endDate);
    const diffTime = end.getTime() - new Date().getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return diffDays < 0 ? 0 : diffDays;
  }, []);

  const formatDate = useCallback((timestamp: any) => {
    if (!timestamp) return '--/--/----';
    const date = timestamp.toDate ? timestamp.toDate() : new Date(timestamp);
    return date.toLocaleDateString('pt-PT', { day: '2-digit', month: 'short', year: 'numeric' });
  }, []);

  // Ações Subscrições
  const handleCancelSub = async (user: UserSub) => {
    if (!window.confirm("Cortar Acesso de subscrição imediatamente?")) return;
    try {
      await updateDoc(doc(db, 'users', user.id), { subscriptionStatus: 'canceled', status: 'canceled', subscriptionEnds: new Date() });
      await logSystemAction('warning', `Assinatura Cancelada MANUALMENTE: ${user.email}`);
    } catch (error) { alert("Erro ao cancelar."); }
  };

  const handleExtendSub = async (user: UserSub) => {
    if (!window.confirm(`Adicionar 30 dias de Bónus para ${user.email}?`)) return;
    try {
      const currentEnd = user.subscriptionEnds?.toDate ? user.subscriptionEnds.toDate() : new Date();
      const baseDate = currentEnd > new Date() ? currentEnd : new Date();
      const newEnd = new Date(baseDate);
      newEnd.setDate(newEnd.getDate() + 30);
      await updateDoc(doc(db, 'users', user.id), { subscriptionStatus: 'active', status: 'active', subscriptionEnds: newEnd, plan: user.plan || 'mobile' });
      await logSystemAction('success', `Bónus de 30 Dias aplicado a: ${user.email}`);
    } catch (error) { alert("Erro ao renovar."); }
  };

  // Ações Patrocínios
  const handleCreateSponsor = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoadingSp(true);
    try {
      await addDoc(collection(db, 'sponsors'), {
        ...sponsorForm,
        createdAt: serverTimestamp()
      });
      await logSystemAction('success', `Novo Patrocínio registado: ${sponsorForm.brandName}`, 'Sponsor_Hub');
      setShowSponsorModal(false);
      setSponsorForm({ brandName: '', category: 'Tecnologia / Telco', tier: 'gold', monthlyValueUSD: 1500, status: 'active', contactEmail: '', impressions: 50000 });
    } catch (err) {
      alert('Erro ao registar patrocínio no Firestore.');
    } finally {
      setLoadingSp(false);
    }
  };

  const handleDeleteSponsor = async (id: string, name: string) => {
    if (!window.confirm(`Remover marca parceira "${name}" do ecossistema?`)) return;
    try {
      await deleteDoc(doc(db, 'sponsors', id));
      await logSystemAction('error', `Parceiro removido: ${name}`, 'Sponsor_Hub');
    } catch (e) {
      alert('Erro ao remover.');
    }
  };

  // Cálculos Subscrições
  const { filteredSub, activeSubCount, riskSubCount } = useMemo(() => {
    let filteredList = users.filter(u => (u.email || '').toLowerCase().includes(searchTermSub.toLowerCase()));
    if (filterMode === 'active') {
      filteredList = filteredList.filter(u => u.subscriptionStatus === 'active' && u.status !== 'expired' && getDaysLeft(u.subscriptionEnds) > 0);
    }
    if (filterMode === 'risk') {
      filteredList = filteredList.filter(u => u.subscriptionStatus === 'active' && u.status !== 'expired' && getDaysLeft(u.subscriptionEnds) <= 5 && getDaysLeft(u.subscriptionEnds) > 0);
    }
    let activeC = 0;
    let riskC = 0;
    users.forEach(u => {
      const days = getDaysLeft(u.subscriptionEnds);
      if (u.subscriptionStatus === 'active' && u.status !== 'expired' && days > 0) {
        activeC++;
        if (days <= 5) riskC++;
      }
    });
    return { filteredSub: filteredList, activeSubCount: activeC, riskSubCount: riskC };
  }, [users, searchTermSub, filterMode, getDaysLeft]);

  // Cálculos Patrocínios
  const filteredSponsors = useMemo(() => {
    return sponsors.filter(s => s.brandName.toLowerCase().includes(searchTermSp.toLowerCase()));
  }, [sponsors, searchTermSp]);

  const totalMonthlySponsorship = useMemo(() => {
    return sponsors.filter(s => s.status === 'active').reduce((acc, curr) => acc + (Number(curr.monthlyValueUSD) || 0), 0);
  }, [sponsors]);

  return (
    <div className={`p-4 md:p-8 min-h-screen w-full font-sans transition-colors duration-300 ${
      l ? 'bg-[#f4f1ea] text-stone-900 selection:bg-blue-600/20' : 'bg-[#050505] text-zinc-200 selection:bg-blue-500/30'
    }`}>
      <div className="max-w-7xl mx-auto space-y-8">
        
        {/* HEADER */}
        <header className={`flex flex-col md:flex-row justify-between items-start md:items-end gap-6 mb-6 pb-6 border-b ${l ? 'border-stone-300' : 'border-zinc-900'}`}>
          <div className="flex items-center gap-4">
            <div className={`w-12 h-12 rounded-xl flex items-center justify-center border shadow-md ${l ? 'bg-blue-700 text-white border-blue-600' : 'bg-blue-600/20 text-blue-500 border-blue-500/50 shadow-[0_0_25px_rgba(37,99,235,0.2)]'}`}>
              <Briefcase size={24} />
            </div>
            <div>
              <h1 className={`text-3xl font-black italic tracking-tighter ${l ? 'text-stone-900' : 'text-white'}`}>MONETIZATION & <span className="text-blue-500">REVENUE</span></h1>
              <p className={`text-[10px] font-mono font-bold uppercase tracking-widest mt-1 ${l ? 'text-stone-500' : 'text-zinc-500'}`}>Gestão de Subscrições & Patrocínios v6.0</p>
            </div>
          </div>

          <div className="flex items-center gap-3 w-full md:w-auto justify-end">
            <button
              type="button"
              onClick={() => setLocalLight(!l)}
              className={`px-4 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider flex items-center gap-2 border transition-all ${
                l ? 'bg-amber-200/60 border-amber-400 text-amber-900 shadow-inner' : 'bg-zinc-900 border-zinc-700 text-amber-400 hover:border-zinc-500'
              }`}
            >
              {l ? <Sun size={15} className="text-amber-600" /> : <Moon size={15} />}
              {l ? 'Luz Dia' : 'Luz Noite'}
            </button>
          </div>
        </header>

        {/* ABAS: ASSINATURAS VS PATROCÍNIOS */}
        <div className="flex gap-3 mb-6">
          <button
            onClick={() => setActiveTab('subscriptions')}
            className={`px-6 py-3 rounded-2xl text-xs font-black uppercase tracking-widest transition-all flex items-center gap-2 border ${
              activeTab === 'subscriptions'
                ? 'bg-blue-600 text-white border-blue-500 shadow-lg shadow-blue-600/30'
                : l ? 'bg-white border-stone-300 text-stone-600 hover:bg-stone-100' : 'bg-zinc-900/40 border-zinc-800 text-zinc-400 hover:bg-zinc-800'
            }`}
          >
            <Calendar size={16} /> Assinaturas ({users.length})
          </button>
          <button
            onClick={() => setActiveTab('sponsors')}
            className={`px-6 py-3 rounded-2xl text-xs font-black uppercase tracking-widest transition-all flex items-center gap-2 border ${
              activeTab === 'sponsors'
                ? 'bg-blue-600 text-white border-blue-500 shadow-lg shadow-blue-600/30'
                : l ? 'bg-white border-stone-300 text-stone-600 hover:bg-stone-100' : 'bg-zinc-900/40 border-zinc-800 text-zinc-400 hover:bg-zinc-800'
            }`}
          >
            <TrendingUp size={16} /> Patrocínios / Marcas ({sponsors.length})
          </button>
        </div>

        {/* CONTEÚDO 1: SUBSCRIPTIONS */}
        {activeTab === 'subscriptions' && (
          <div className="space-y-8 animate-in fade-in duration-300">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
              <div className={`p-6 rounded-[2rem] border flex justify-between items-center shadow-lg ${l ? 'bg-white border-stone-300' : 'bg-zinc-900/20 border-zinc-800'}`}>
                <div>
                  <p className="text-[9px] font-black uppercase tracking-[0.2em] text-zinc-500 mb-1">Clientes Ativos</p>
                  <p className={`text-4xl font-black tracking-tighter ${l ? 'text-stone-900' : 'text-white'}`}>{activeSubCount}</p>
                </div>
                <div className="p-3 bg-blue-500/10 rounded-2xl border border-blue-500/25"><CheckCircle className="text-blue-500"/></div>
              </div>
              <div className={`p-6 rounded-[2rem] border flex justify-between items-center shadow-lg ${l ? 'bg-white border-yellow-300' : 'bg-zinc-900/20 border-yellow-500/30'}`}>
                <div>
                  <p className="text-[9px] font-black uppercase tracking-[0.2em] text-yellow-500 mb-1">A Expirar (&lt;5 Dias)</p>
                  <p className={`text-4xl font-black tracking-tighter ${l ? 'text-stone-900' : 'text-white'}`}>{riskSubCount}</p>
                </div>
                <div className="p-3 bg-yellow-500/10 rounded-2xl border border-yellow-500/25"><Clock className="text-yellow-500"/></div>
              </div>
              <div className={`p-6 rounded-[2rem] border flex justify-between items-center shadow-lg ${l ? 'bg-white border-stone-300' : 'bg-zinc-900/20 border-zinc-800'}`}>
                <div>
                  <p className="text-[9px] font-black uppercase tracking-[0.2em] text-zinc-500 mb-1">Sessões Concorrentes</p>
                  <p className={`text-4xl font-black text-purple-500 tracking-tighter`}>{activeSessionsCount}</p>
                </div>
                <div className="p-3 bg-purple-500/10 rounded-2xl border border-purple-500/25"><Activity className="text-purple-500"/></div>
              </div>
              <div className={`p-6 rounded-[2rem] border flex justify-between items-center shadow-lg ${l ? 'bg-white border-stone-300' : 'bg-zinc-900/20 border-zinc-800'}`}>
                <div>
                  <p className="text-[9px] font-black uppercase tracking-[0.2em] text-zinc-500 mb-1">Total Histórico</p>
                  <p className={`text-4xl font-black tracking-tighter ${l ? 'text-stone-900' : 'text-white'}`}>{users.length}</p>
                </div>
                <div className={`p-3 rounded-2xl border ${l ? 'bg-stone-100 border-stone-300 text-stone-600' : 'bg-zinc-800 border-zinc-700 text-zinc-400'}`}><Users/></div>
              </div>
            </div>

            <div className={`border rounded-[2rem] overflow-hidden shadow-2xl ${l ? 'bg-white border-stone-300' : 'bg-black border-zinc-800'}`}>
              <div className={`p-6 border-b flex flex-col xl:flex-row justify-between gap-4 items-center ${l ? 'bg-stone-100/60 border-stone-300' : 'bg-zinc-900/40 border-zinc-800'}`}>
                <div className={`flex border rounded-xl p-1 ${l ? 'bg-stone-200 border-stone-300' : 'bg-zinc-900 border-zinc-800'}`}>
                  <button onClick={() => setFilterMode('all')} className={`px-4 py-2 text-[10px] font-black uppercase tracking-widest rounded-lg transition-all ${filterMode === 'all' ? (l ? 'bg-stone-800 text-white' : 'bg-zinc-700 text-white') : 'text-zinc-500'}`}>Todos</button>
                  <button onClick={() => setFilterMode('active')} className={`px-4 py-2 text-[10px] font-black uppercase tracking-widest rounded-lg transition-all ${filterMode === 'active' ? 'bg-blue-600 text-white' : 'text-zinc-500'}`}>Ativos</button>
                  <button onClick={() => setFilterMode('risk')} className={`px-4 py-2 text-[10px] font-black uppercase tracking-widest rounded-lg transition-all ${filterMode === 'risk' ? 'bg-yellow-600 text-white' : 'text-zinc-500'}`}>Em Risco</button>
                </div>

                <div className="relative w-full xl:w-80">
                  <Search className="absolute left-4 top-3.5 text-zinc-500" size={16} />
                  <input 
                    type="text" placeholder="Filtrar email..." 
                    className={`w-full border pl-11 pr-4 py-3 rounded-xl text-xs outline-none transition-all font-mono ${l ? 'bg-stone-50 border-stone-300 text-stone-900 focus:border-blue-600' : 'bg-black border-zinc-800 text-white focus:border-blue-500'}`}
                    value={searchTermSub} onChange={e => setSearchTermSub(e.target.value)}
                  />
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left">
                  <thead className={`text-[10px] uppercase font-black tracking-widest border-b ${l ? 'bg-stone-100 text-stone-500 border-stone-300' : 'bg-zinc-900/80 text-zinc-500 border-zinc-800'}`}>
                    <tr>
                      <th className="p-5">Conta / Plano</th>
                      <th className="p-5 text-center">Status</th>
                      <th className="p-5 text-center">Prazo Restante</th>
                      <th className="p-5 text-center">Data de Corte</th>
                      <th className="p-5 text-right">Ação Rápida</th>
                    </tr>
                  </thead>
                  <tbody className={`divide-y ${l ? 'divide-stone-200' : 'divide-zinc-900/50'}`}>
                    {filteredSub.map(user => {
                      const daysLeft = getDaysLeft(user.subscriptionEnds);
                      const isActive = user.subscriptionStatus === 'active' && user.status !== 'expired' && daysLeft > 0;
                      const isWarning = isActive && daysLeft <= 5;

                      return (
                        <tr key={user.id} className={`transition-colors group ${l ? 'hover:bg-stone-50' : 'hover:bg-zinc-900/30'}`}>
                          <td className="p-5">
                            <div className={`font-bold text-xs tracking-tight mb-1 ${l ? 'text-stone-900' : 'text-white'}`}>{user.email}</div>
                            <span className={`text-[9px] font-black uppercase tracking-widest px-2 py-1 rounded border ${l ? 'bg-stone-200 text-stone-700 border-stone-300' : 'bg-zinc-800 text-zinc-400 border-zinc-700'}`}>
                              {user.plan || 'Indefinido'}
                            </span>
                          </td>
                          <td className="p-5 text-center">
                            {isActive ? (
                              <span className={`text-[9px] font-black uppercase tracking-widest px-3 py-1.5 rounded-full border flex items-center justify-center gap-1 w-max mx-auto ${isWarning ? 'bg-yellow-500/10 text-yellow-500 border-yellow-500/30' : 'bg-green-500/10 text-green-500 border-green-500/30'}`}>
                                {isWarning ? <AlertTriangle size={12}/> : <div className="w-1.5 h-1.5 bg-green-500 rounded-full animate-pulse"/>}
                                {isWarning ? 'Risco' : 'Live'}
                              </span>
                            ) : (
                              <span className="text-[9px] font-black uppercase tracking-widest px-3 py-1.5 rounded-full border bg-red-500/10 text-red-500 border-red-500/30 flex items-center justify-center gap-1 w-max mx-auto">
                                <XCircle size={12}/> Expirado
                              </span>
                            )}
                          </td>
                          <td className="p-5 text-center">
                            {isActive ? (
                              <span className={`font-mono font-black text-lg ${isWarning ? 'text-yellow-500' : (l ? 'text-stone-900' : 'text-zinc-200')}`}>
                                {daysLeft} <span className="text-[10px] text-zinc-500 font-sans">dias</span>
                              </span>
                            ) : <span className="font-mono text-zinc-500 font-bold">0</span>}
                          </td>
                          <td className={`p-5 text-center font-mono text-[10px] ${l ? 'text-stone-600' : 'text-zinc-400'}`}>
                            {formatDate(user.subscriptionEnds)}
                          </td>
                          <td className="p-5 text-right">
                            <div className="flex justify-end gap-2 opacity-100 xl:opacity-0 group-hover:opacity-100 transition-opacity">
                              <button onClick={() => handleExtendSub(user)} title="+30 Dias Bónus" className={`p-2 rounded-xl border transition-all ${l ? 'bg-stone-100 hover:bg-blue-100 text-stone-600 hover:text-blue-700 border-stone-300' : 'bg-zinc-800 hover:bg-blue-600/20 text-zinc-400 hover:text-blue-500 border-zinc-700'}`}><RefreshCw size={14} /></button>
                              {isActive && <button onClick={() => handleCancelSub(user)} title="Cortar Sinal" className={`p-2 rounded-xl border transition-all ${l ? 'bg-stone-100 hover:bg-red-100 text-stone-600 hover:text-red-700 border-stone-300' : 'bg-zinc-800 hover:bg-red-900/20 text-zinc-400 hover:text-red-500 border-zinc-700'}`}><XCircle size={14} /></button>}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* CONTEÚDO 2: SPONSORS / PATROCÍNIOS */}
        {activeTab === 'sponsors' && (
          <div className="space-y-8 animate-in fade-in duration-300">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className={`p-6 rounded-[2rem] border flex justify-between items-center shadow-lg ${l ? 'bg-white border-stone-300' : 'bg-zinc-900/20 border-zinc-800'}`}>
                <div>
                  <p className="text-[9px] font-black uppercase tracking-[0.2em] text-zinc-500 mb-1">Receita Mensal (MRR Marcas)</p>
                  <p className="text-4xl font-black text-emerald-500 tracking-tighter">${totalMonthlySponsorship.toLocaleString()}</p>
                </div>
                <div className="p-3 bg-emerald-500/10 rounded-2xl border border-emerald-500/25"><DollarSign className="text-emerald-500"/></div>
              </div>
              <div className={`p-6 rounded-[2rem] border flex justify-between items-center shadow-lg ${l ? 'bg-white border-stone-300' : 'bg-zinc-900/20 border-zinc-800'}`}>
                <div>
                  <p className="text-[9px] font-black uppercase tracking-[0.2em] text-zinc-500 mb-1">Marcas Ativas</p>
                  <p className={`text-4xl font-black tracking-tighter ${l ? 'text-stone-900' : 'text-white'}`}>{sponsors.filter(s => s.status === 'active').length}</p>
                </div>
                <div className="p-3 bg-blue-500/10 rounded-2xl border border-blue-500/25"><ShieldCheck className="text-blue-500"/></div>
              </div>
              <div className={`p-6 rounded-[2rem] border flex justify-between items-center shadow-lg ${l ? 'bg-white border-stone-300' : 'bg-zinc-900/20 border-zinc-800'}`}>
                <div className="flex-1">
                  <p className="text-[9px] font-black uppercase tracking-[0.2em] text-zinc-500 mb-1">Nova Parceria</p>
                  <button 
                    onClick={() => setShowSponsorModal(true)}
                    className="mt-1 w-full py-2.5 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-black uppercase tracking-wider flex items-center justify-center gap-2 shadow-md transition-all"
                  >
                    <Plus size={14} /> Registar Marca
                  </button>
                </div>
              </div>
            </div>

            <div className={`border rounded-[2rem] overflow-hidden shadow-2xl ${l ? 'bg-white border-stone-300' : 'bg-black border-zinc-800'}`}>
              <div className={`p-6 border-b flex justify-between gap-4 items-center ${l ? 'bg-stone-100/60 border-stone-300' : 'bg-zinc-900/40 border-zinc-800'}`}>
                <h3 className={`font-bold text-sm uppercase tracking-widest ${l ? 'text-stone-800' : 'text-zinc-300'}`}>Carteira de Patrocínios & Publicidade</h3>
                <div className="relative w-full sm:w-80">
                  <Search className="absolute left-4 top-3.5 text-zinc-500" size={16} />
                  <input 
                    type="text" placeholder="Procurar marca parceira..." 
                    className={`w-full border pl-11 pr-4 py-3 rounded-xl text-xs outline-none transition-all font-mono ${l ? 'bg-stone-50 border-stone-300 text-stone-900 focus:border-blue-600' : 'bg-black border-zinc-800 text-white focus:border-blue-500'}`}
                    value={searchTermSp} onChange={e => setSearchTermSp(e.target.value)}
                  />
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left">
                  <thead className={`text-[10px] uppercase font-black tracking-widest border-b ${l ? 'bg-stone-100 text-stone-500 border-stone-300' : 'bg-zinc-900/80 text-zinc-500 border-zinc-800'}`}>
                    <tr>
                      <th className="p-5">Marca / Categoria</th>
                      <th className="p-5 text-center">Tier / Nível</th>
                      <th className="p-5 text-center">Valor / Mês (USD)</th>
                      <th className="p-5 text-center">Impressões Estimadas</th>
                      <th className="p-5 text-center">Status</th>
                      <th className="p-5 text-right">Acções</th>
                    </tr>
                  </thead>
                  <tbody className={`divide-y ${l ? 'divide-stone-200' : 'divide-zinc-900/50'}`}>
                    {filteredSponsors.map(sponsor => (
                      <tr key={sponsor.id} className={`transition-colors group ${l ? 'hover:bg-stone-50' : 'hover:bg-zinc-900/30'}`}>
                        <td className="p-5">
                          <div className={`font-bold text-xs tracking-tight mb-1 ${l ? 'text-stone-900' : 'text-white'}`}>{sponsor.brandName}</div>
                          <span className={`text-[9px] font-mono text-zinc-500`}>{sponsor.category} • {sponsor.contactEmail}</span>
                        </td>
                        <td className="p-5 text-center">
                          <span className={`text-[9px] font-black uppercase tracking-widest px-2.5 py-1 rounded-md border ${
                            sponsor.tier === 'title' ? 'bg-amber-500/10 text-amber-500 border-amber-500/30' :
                            sponsor.tier === 'gold' ? 'bg-yellow-500/10 text-yellow-500 border-yellow-500/30' :
                            'bg-blue-500/10 text-blue-500 border-blue-500/30'
                          }`}>
                            {sponsor.tier} Partner
                          </span>
                        </td>
                        <td className="p-5 text-center font-mono font-black text-emerald-500">
                          ${sponsor.monthlyValueUSD.toLocaleString()}
                        </td>
                        <td className="p-5 text-center font-mono text-xs">
                          {sponsor.impressions?.toLocaleString() || 0} imp.
                        </td>
                        <td className="p-5 text-center">
                          <span className="text-[9px] font-black uppercase tracking-widest px-3 py-1.5 rounded-full border bg-green-500/10 text-green-500 border-green-500/30">
                            {sponsor.status}
                          </span>
                        </td>
                        <td className="p-5 text-right">
                          <button onClick={() => handleDeleteSponsor(sponsor.id, sponsor.brandName)} title="Remover Parceiro" className={`p-2 rounded-xl border transition-all ${l ? 'bg-stone-100 hover:bg-red-100 text-stone-600 hover:text-red-700 border-stone-300' : 'bg-zinc-800 hover:bg-red-900/20 text-zinc-400 hover:text-red-500 border-zinc-700'}`}>
                            <Trash2 size={14} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* MODAL CRIAR PATROCÍNIO */}
        {showSponsorModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4 animate-in fade-in">
            <div className={`border w-full max-w-md rounded-[2rem] p-6 sm:p-8 relative shadow-2xl ${l ? 'bg-white border-stone-300' : 'bg-zinc-900 border-zinc-700 text-white'}`}>
              <button onClick={() => setShowSponsorModal(false)} className="absolute top-6 right-6 text-zinc-400 hover:text-white">
                <X size={20} />
              </button>
              <h3 className="text-xl font-black italic uppercase tracking-tighter mb-6">Registar Nova Marca / Patrocínio</h3>
              <form onSubmit={handleCreateSponsor} className="space-y-4">
                <div>
                  <label className="block text-[10px] font-black uppercase tracking-widest mb-1 text-zinc-400">Nome da Marca</label>
                  <input type="text" required value={sponsorForm.brandName} onChange={e => setSponsorForm({...sponsorForm, brandName: e.target.value})} className={`w-full border rounded-xl p-3 text-xs outline-none ${l ? 'bg-stone-50 border-stone-300 text-black' : 'bg-zinc-800 border-zinc-700'}`} placeholder="Ex: Pumangol, Unitel..." />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10px] font-black uppercase tracking-widest mb-1 text-zinc-400">Tier / Categoria</label>
                    <select value={sponsorForm.tier} onChange={e => setSponsorForm({...sponsorForm, tier: e.target.value as any})} className={`w-full border rounded-xl p-3 text-xs outline-none ${l ? 'bg-stone-50 border-stone-300 text-black' : 'bg-zinc-800 border-zinc-700'}`}>
                      <option value="title">Title Sponsor</option>
                      <option value="gold">Gold Partner</option>
                      <option value="silver">Silver Partner</option>
                      <option value="bronze">Bronze Partner</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[10px] font-black uppercase tracking-widest mb-1 text-zinc-400">Valor / Mês (USD)</label>
                    <input type="number" required value={sponsorForm.monthlyValueUSD} onChange={e => setSponsorForm({...sponsorForm, monthlyValueUSD: Number(e.target.value)})} className={`w-full border rounded-xl p-3 text-xs outline-none font-mono ${l ? 'bg-stone-50 border-stone-300 text-black' : 'bg-zinc-800 border-zinc-700'}`} />
                  </div>
                </div>
                <div>
                  <label className="block text-[10px] font-black uppercase tracking-widest mb-1 text-zinc-400">Email de Contacto</label>
                  <input type="email" required value={sponsorForm.contactEmail} onChange={e => setSponsorForm({...sponsorForm, contactEmail: e.target.value})} className={`w-full border rounded-xl p-3 text-xs outline-none ${l ? 'bg-stone-50 border-stone-300 text-stone-900' : 'bg-zinc-800 border-zinc-700 text-white'}`} placeholder="parcerias@marca.com" />
                </div>
                <button type="submit" disabled={loadingSp} className="w-full bg-blue-600 hover:bg-blue-500 text-white font-bold py-3.5 rounded-xl transition text-xs uppercase tracking-widest flex items-center justify-center gap-2">
                  {loadingSp ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />} Salvar Patrocínio
                </button>
              </form>
            </div>
          </div>
        )}

      </div>
    </div>
  );
};

export default Subscriptions;