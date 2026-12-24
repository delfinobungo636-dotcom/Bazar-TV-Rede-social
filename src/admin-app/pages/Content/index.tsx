import React, { useEffect, useState, useMemo } from 'react';
import { 
  Trash2, Edit, Search, BarChart3, TrendingUp, Eye, Clock, 
  Activity, Database, RefreshCcw, Zap, Plus, Share2, 
  ThumbsUp, MessageSquare, User, X, Sun, Moon, Video
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';

// FIREBASE & ANALYTICS
import { db } from '../../../shared/services/firebase';
import { 
  collection, deleteDoc, doc, onSnapshot, query, orderBy, updateDoc 
} from 'firebase/firestore';
import { 
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, 
  ResponsiveContainer, LineChart, Line, BarChart, Bar 
} from 'recharts';

type BadgeType = 'new' | 'season' | 'trending' | 'none';

interface ContentItem {
  id: string;
  title: string;
  description: string;
  thumbnailUrl: string;
  category: string;
  type: 'clip' | 'live' | 'post';
  views: number;
  likesCount?: number; 
  commentsCount?: number;
  publisherName?: string;
  publisherAvatar?: string;
  userId?: string;
  badge: BadgeType;
  retentionData: { second: number; retention: number; }[];
  analytics: {
    daily: { label: string; clicks: number; watchTime: number; }[];
    monthly: { label: string; clicks: number; watchTime: number; }[];
  };
  totalWatchTime?: number;
  fileSizeMB?: number;
}

const ContentIntelligence = () => {
  const navigate = useNavigate();
  
  // --- TEMA (DIA/NOITE) ---
  const [localLight, setLocalLight] = useState<boolean>(() => {
    const h = new Date().getHours();
    return h >= 6 && h < 18;
  });
  const l = localLight;

  const [contents, setContents] = useState<ContentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [timeRange, setTimeRange] = useState<'daily' | 'monthly'>('daily');
  
  const [activeUsers, setActiveUsers] = useState(0);
  const [totalStorageGB, setTotalStorageGB] = useState(0);
  const [totalBandwidthGB, setTotalBandwidthGB] = useState(0);

  // ESTADOS DO MODAL DE EDIÇÃO
  const [editingItem, setEditingItem] = useState<ContentItem | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editCategory, setEditCategory] = useState('');

  useEffect(() => {
    // Ordenado pelos mais vistos (views desc) na coleção "clips"
    const qClips = query(collection(db, "clips"), orderBy("views", "desc"));
    
    const unsubscribeClips = onSnapshot(qClips, (snapshot) => {
      let calculatedStorageBytes = 0;

      const data = snapshot.docs.map(docSnapshot => {
        const itemData = docSnapshot.data();
        const fileSize = itemData.fileSizeMB || 15;
        calculatedStorageBytes += fileSize;

        const dummyAnalytics = [
          { label: '00:00', clicks: 2, watchTime: 12 },
          { label: '04:00', clicks: 5, watchTime: 30 },
          { label: '08:00', clicks: 12, watchTime: 80 },
          { label: '12:00', clicks: 25, watchTime: 150 },
          { label: '16:00', clicks: 18, watchTime: 110 },
          { label: '20:00', clicks: 30, watchTime: 200 }
        ];

        const dummyRetention = [
          { second: 0, retention: 100 },
          { second: 5, retention: 92 },
          { second: 15, retention: 85 },
          { second: 30, retention: 70 },
          { second: 45, retention: 50 },
          { second: 60, retention: 35 }
        ];

        return {
          id: docSnapshot.id,
          ...itemData,
          type: itemData.type || 'clip',
          publisherName: itemData.publisherName || itemData.authorName || 'Membro Bazar',
          commentsCount: itemData.commentsCount ?? (Array.isArray(itemData.comments) ? itemData.comments.length : 0),
          retentionData: itemData.retentionData?.length > 0 ? itemData.retentionData : dummyRetention,
          analytics: {
            daily: itemData.analytics?.daily?.length > 0 ? itemData.analytics.daily : dummyAnalytics,
            monthly: itemData.analytics?.monthly?.length > 0 ? itemData.analytics.monthly : dummyAnalytics
          }
        };
      }) as ContentItem[];

      setContents(data);
      setTotalStorageGB(Number((calculatedStorageBytes / 1024).toFixed(2)));
      setLoading(false);
    }, (err) => {
      if (err.code !== 'permission-denied') {
        console.warn('Erro ao ouvir conteúdos:', err.message);
      }
      setLoading(false);
    });

    const unsubscribeSessions = onSnapshot(collection(db, "active_sessions"), (snapshot) => {
      const activeCount = snapshot.size;
      setActiveUsers(activeCount);
      setTotalBandwidthGB(Number((activeCount * 0.1 * 1.5).toFixed(2)));
    }, () => {});

    return () => { 
      unsubscribeClips(); 
      unsubscribeSessions(); 
    };
  }, []);

  const handleDelete = async (id: string, title: string) => {
    if (!window.confirm(`Tem a certeza absoluta que deseja eliminar o corte "${title}" do Firestore?`)) return;
    try {
      await deleteDoc(doc(db, "clips", id));
    } catch (error) {
      console.error("Erro ao eliminar:", error);
    }
  };

  const handleOpenEdit = (item: ContentItem) => {
    setEditingItem(item);
    setEditTitle(item.title);
    setEditDescription(item.description);
    setEditCategory(item.category || '');
  };

  const handleSaveEdit = async () => {
    if (!editingItem) return;
    try {
      await updateDoc(doc(db, "clips", editingItem.id), {
        title: editTitle,
        description: editDescription,
        category: editCategory
      });
      setEditingItem(null);
    } catch (error) {
      console.error("Erro ao atualizar:", error);
    }
  };

  const formatTotalTime = (seconds: number = 0) => {
    if (!seconds) return "4h 12m";
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    return hours > 0 ? `${hours}h ${minutes}m` : `${minutes}m`;
  };

  const filteredContents = useMemo(() => 
    contents.filter(c => c.title.toLowerCase().includes(searchTerm.toLowerCase())),
    [contents, searchTerm]
  );

  return (
    <div className={`min-h-screen p-4 md:p-8 font-sans w-full max-w-[100vw] overflow-x-hidden transition-colors duration-500 ${
      l ? 'bg-[#f4f1ea] text-stone-900 selection:bg-blue-600/20' : 'bg-[#050505] text-zinc-100 selection:bg-blue-500'
    }`}>
      
      <header className="max-w-7xl mx-auto mb-10 flex flex-col xl:flex-row justify-between items-start xl:items-end gap-6 w-full">
        <div>
          <div className="flex items-center gap-2 mb-3">
            <div className="w-2 h-2 bg-blue-500 rounded-full animate-ping" />
            <span className={`text-[10px] font-black tracking-[0.4em] uppercase ${l ? 'text-blue-600' : 'text-blue-500'}`}>Social Feed Command</span>
          </div>
          <h1 className={`text-3xl sm:text-5xl font-black tracking-tighter italic truncate ${l ? 'text-stone-900' : 'text-transparent bg-clip-text bg-gradient-to-r from-white to-zinc-600'}`}>
            CONTENT MODERATOR
          </h1>
        </div>

        <div className="flex flex-col sm:flex-row flex-wrap items-center gap-4 w-full xl:w-auto">
          <div className="flex w-full sm:w-auto gap-4">
            <StatCard l={l} label="Live Traffic" val={`${activeUsers} online`} icon={<Activity size={14}/>} color={l ? 'text-emerald-600' : 'text-emerald-400'} />
            <StatCard l={l} label="Storage (CDN)" val={`${totalStorageGB} GB`} icon={<Database size={14}/>} color={l ? 'text-blue-600' : 'text-blue-400'} />
            <StatCard l={l} label="Bandwidth Out" val={`${totalBandwidthGB} GB`} icon={<Zap size={14}/>} color={l ? 'text-orange-600' : 'text-yellow-400'} />
          </div>
          
          <button
            type="button"
            onClick={() => setLocalLight(!l)}
            className={`w-full sm:w-auto px-4 py-3.5 rounded-2xl text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-2 border transition-all ${
              l ? 'bg-amber-200/60 border-amber-400 text-amber-900 shadow-sm hover:bg-amber-200' : 'bg-zinc-900 border-zinc-700 text-amber-400 hover:border-zinc-500 shadow-xl'
            }`}
          >
            {l ? <Sun size={16} className="text-amber-600" /> : <Moon size={16} />}
          </button>
        </div>
      </header>

      <div className="max-w-7xl mx-auto mb-8 grid grid-cols-1 md:grid-cols-4 gap-4 w-full">
        <div className="md:col-span-3 relative w-full shadow-sm">
          <Search className={`absolute left-4 top-1/2 -translate-y-1/2 ${l ? 'text-stone-500' : 'text-zinc-500'}`} size={18} />
          <input 
            type="text" 
            placeholder="Procurar cortes ou autores..."
            className={`w-full border rounded-2xl py-4 pl-12 pr-4 outline-none transition-all text-sm font-medium ${
              l ? 'bg-white border-stone-300 text-stone-900 focus:border-blue-500' : 'bg-zinc-900/50 border-zinc-800 text-white focus:border-blue-500'
            }`}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
        <button 
          onClick={() => navigate('/upload')}
          className="bg-blue-600 text-white font-black text-xs rounded-2xl flex items-center justify-center gap-2 hover:bg-blue-500 transition-all py-4 md:py-0 w-full cursor-pointer shadow-lg"
        >
          <Plus size={16} /> PUBLICAR CORTE
        </button>
      </div>

      <main className="max-w-7xl mx-auto space-y-6 w-full">
        {loading ? (
          <div className="h-96 flex items-center justify-center"><RefreshCcw className="animate-spin text-blue-500" size={40}/></div>
        ) : filteredContents.map((item, idx) => (
          <div 
            key={item.id}
            className={`rounded-[2rem] border transition-all duration-500 overflow-hidden w-full ${
              expandedId === item.id 
                ? (l ? 'bg-white border-blue-300 shadow-2xl' : 'bg-zinc-900/80 border-blue-500/50 shadow-2xl') 
                : (l ? 'bg-white border-stone-200 hover:border-stone-300 shadow-sm' : 'bg-zinc-900/20 border-zinc-800 hover:border-zinc-700')
            }`}
          >
            <div 
              className="p-4 sm:p-6 flex flex-col lg:flex-row items-center gap-6 cursor-pointer w-full"
              onClick={() => setExpandedId(expandedId === item.id ? null : item.id)}
            >
              {/* Badge de Mais Visto / Posição */}
              <div className="relative group shrink-0 flex items-center">
                <img src={item.thumbnailUrl || 'https://via.placeholder.com/150'} className={`w-20 h-32 md:w-24 md:h-40 object-cover rounded-2xl shadow-xl group-hover:scale-105 transition-transform border ${l ? 'border-stone-200' : 'border-zinc-800'}`} alt="thumbnail" />
                <div className="absolute top-2 left-2 bg-black/70 backdrop-blur-md px-2 py-0.5 rounded-full text-[10px] font-black text-white">
                  #{idx + 1}
                </div>
                <div className="absolute top-2 right-2 bg-black/60 backdrop-blur-md p-1.5 rounded-lg text-white">
                  <Video size={12} />
                </div>
              </div>

              <div className="flex-1 w-full min-w-0">
                <div className="flex items-center gap-3 mb-1 flex-wrap">
                  <h2 className={`text-xl sm:text-2xl font-black italic uppercase tracking-tighter truncate max-w-full sm:max-w-md ${l ? 'text-stone-900' : 'text-white'}`}>{item.title}</h2>
                  <span className={`text-[10px] px-2 py-0.5 border rounded shrink-0 font-bold uppercase ${l ? 'border-stone-300 text-stone-500 bg-stone-100' : 'border-zinc-700 text-zinc-400 bg-zinc-800/50'}`}>
                    {item.type}
                  </span>
                </div>
                
                {/* QUEM POSTOU / AUTOR */}
                <div className="flex items-center gap-2 mb-2">
                  <div className="w-5 h-5 rounded-full bg-blue-500/20 border border-blue-500/40 flex items-center justify-center text-[10px] font-bold text-blue-500">
                    <User size={10} />
                  </div>
                  <span className={`text-xs font-semibold ${l ? 'text-stone-700' : 'text-zinc-300'}`}>
                    Postado por: <strong className={l ? 'text-stone-900' : 'text-white'}>{item.publisherName}</strong>
                  </span>
                </div>

                <p className={`text-sm line-clamp-2 max-w-xl ${l ? 'text-stone-600' : 'text-zinc-500'}`}>{item.description}</p>
                
                <div className="flex flex-wrap gap-4 lg:gap-6 mt-4">
                  <MiniMetric l={l} label="VISUALIZAÇÕES" val={item.views?.toLocaleString() || "0"} color={l ? 'text-blue-600' : 'text-blue-400'} icon={<Eye size={12}/>} />
                  <MiniMetric l={l} label="COMENTÁRIOS" val={item.commentsCount?.toLocaleString() || "0"} color={l ? 'text-purple-600' : 'text-purple-400'} icon={<MessageSquare size={12}/>} />
                  <MiniMetric l={l} label="LIKES" val={item.likesCount?.toLocaleString() || "0"} color={l ? 'text-orange-600' : 'text-yellow-400'} icon={<ThumbsUp size={12}/>} />
                  <MiniMetric l={l} label="WATCH TIME" val={formatTotalTime(item.totalWatchTime)} color={l ? 'text-emerald-600' : 'text-emerald-400'} icon={<Clock size={12}/>} />
                </div>
              </div>

              <div className="flex gap-2 shrink-0 self-end lg:self-center" onClick={(e) => e.stopPropagation()}>
                <ActionBtn l={l} icon={<Edit size={18}/>} hoverColor="hover:text-blue-500" onClick={() => handleOpenEdit(item)} />
                <ActionBtn l={l} icon={<Share2 size={18}/>} hoverColor="hover:text-emerald-500" onClick={() => {
                  navigator.clipboard.writeText(window.location.origin);
                  alert("Link do Corte copiado!");
                }} />
                <ActionBtn l={l} icon={<Trash2 size={18}/>} hoverColor="hover:text-red-500" onClick={() => handleDelete(item.id, item.title)} />
              </div>
            </div>

            {/* PAINEL DE TELEMETRIA EXPANDIDO (GRÁFICOS) */}
            {expandedId === item.id && (
              <div className={`p-4 sm:p-8 border-t animate-in fade-in slide-in-from-top-4 duration-500 w-full overflow-hidden ${
                l ? 'border-stone-200 bg-stone-50' : 'border-zinc-800 bg-black/40'
              }`}>
                <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 w-full">
                  
                  {/* 1. CLICK FLOW (INTERAÇÃO SOCIAL) */}
                  <div className={`p-4 sm:p-6 rounded-[2rem] border relative w-full overflow-hidden shadow-sm ${
                    l ? 'bg-white border-stone-200' : 'bg-zinc-900/50 border-zinc-800'
                  }`}>
                    <div className="flex justify-between items-center mb-6 flex-wrap gap-4">
                      <h3 className={`text-[10px] font-black tracking-widest uppercase flex items-center gap-2 ${l ? 'text-stone-500' : 'text-zinc-400'}`}>
                        <TrendingUp size={14} className={l ? 'text-blue-600' : 'text-blue-500'}/> Interação (Clicks)
                      </h3>
                      <select 
                        className={`text-[10px] border rounded-lg px-2 py-1 outline-none font-bold cursor-pointer transition-colors ${
                          l ? 'bg-stone-100 border-stone-300 text-stone-700' : 'bg-zinc-800 border-zinc-700 text-white'
                        }`}
                        value={timeRange}
                        onChange={(e) => setTimeRange(e.target.value as any)}
                      >
                        <option value="daily">24H</option>
                        <option value="monthly">30 DIAS</option>
                      </select>
                    </div>
                    
                    <div className="h-56 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={item.analytics[timeRange]}>
                          <CartesianGrid strokeDasharray="3 3" stroke={l ? '#e7e5e4' : '#1f1f1f'} vertical={false} />
                          <XAxis dataKey="label" stroke={l ? '#a8a29e' : '#444'} fontSize={9} axisLine={false} tickLine={false} />
                          <YAxis stroke={l ? '#a8a29e' : '#444'} fontSize={9} axisLine={false} tickLine={false} width={25} />
                          <Tooltip 
                            contentStyle={{ backgroundColor: l ? '#fff' : '#111', border: `1px solid ${l ? '#d6d3d1' : '#333'}`, borderRadius: '12px', fontSize: '11px', color: l ? '#1c1917' : '#fff' }} 
                          />
                          <Area type="monotone" dataKey="clicks" stroke={l ? '#2563eb' : '#3b82f6'} strokeWidth={3} fill={l ? '#2563eb' : '#3b82f6'} fillOpacity={0.15} />
                        </AreaChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  {/* 2. NÚMERO DE VISTOS (VIEWS) */}
                  <div className={`p-4 sm:p-6 rounded-[2rem] border relative w-full overflow-hidden shadow-sm ${
                    l ? 'bg-white border-stone-200' : 'bg-zinc-900/50 border-zinc-800'
                  }`}>
                    <h3 className={`text-[10px] font-black tracking-widest uppercase mb-6 flex items-center gap-2 ${l ? 'text-stone-500' : 'text-zinc-400'}`}>
                      <Eye size={14} className={l ? 'text-emerald-600' : 'text-emerald-500'}/> Histórico de Views
                    </h3>
                    
                    <div className="h-56 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={item.analytics[timeRange]}>
                          <CartesianGrid strokeDasharray="3 3" stroke={l ? '#e7e5e4' : '#1f1f1f'} vertical={false} />
                          <XAxis dataKey="label" stroke={l ? '#a8a29e' : '#444'} fontSize={9} axisLine={false} tickLine={false} />
                          <YAxis stroke={l ? '#a8a29e' : '#444'} fontSize={9} axisLine={false} tickLine={false} width={25} />
                          <Tooltip 
                            contentStyle={{ backgroundColor: l ? '#fff' : '#111', border: `1px solid ${l ? '#d6d3d1' : '#333'}`, borderRadius: '12px', fontSize: '11px', color: l ? '#1c1917' : '#fff' }} 
                          />
                        
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  {/* 3. RETENÇÃO DO CORTE */}
                  <div className={`p-4 sm:p-6 rounded-[2rem] border relative w-full overflow-hidden shadow-sm ${
                    l ? 'bg-white border-stone-200' : 'bg-zinc-900/50 border-zinc-800'
                  }`}>
                    <div className="absolute top-0 right-0 p-4">
                       <Zap size={30} className={l ? 'text-orange-500/10' : 'text-yellow-500/10'} />
                    </div>
                    <h3 className={`text-[10px] font-black tracking-widest uppercase mb-6 flex items-center gap-2 ${l ? 'text-stone-500' : 'text-zinc-400'}`}>
                      <Clock size={14} className={l ? 'text-orange-500' : 'text-yellow-500'}/> Retenção de Ecrã (s)
                    </h3>
                    
                    <div className="h-56 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={item.retentionData}>
                          <CartesianGrid strokeDasharray="3 3" stroke={l ? '#e7e5e4' : '#1f1f1f'} vertical={false} />
                          <XAxis dataKey="second" stroke={l ? '#a8a29e' : '#444'} fontSize={9} unit="s" axisLine={false} />
                          <YAxis stroke={l ? '#a8a29e' : '#444'} fontSize={9} unit="%" axisLine={false} width={25} />
                          <Tooltip 
                            contentStyle={{ backgroundColor: l ? '#fff' : '#111', border: `1px solid ${l ? '#d6d3d1' : '#333'}`, borderRadius: '12px', fontSize: '11px', color: l ? '#1c1917' : '#fff' }} 
                          />
                          <Line type="stepAfter" dataKey="retention" stroke={l ? '#f59e0b' : '#eab308'} strokeWidth={3} dot={false} />
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                </div>
              </div>
            )}
          </div>
        ))}
      </main>

      {/* MODAL DE EDIÇÃO */}
      {editingItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4 animate-in fade-in">
          <div className={`border w-full max-w-lg rounded-[2rem] p-6 sm:p-8 relative shadow-2xl ${
            l ? 'bg-white border-stone-300' : 'bg-zinc-900 border-zinc-700'
          }`}>
            <button onClick={() => setEditingItem(null)} className={`absolute top-6 right-6 transition-colors ${
              l ? 'text-stone-400 hover:text-stone-900' : 'text-zinc-500 hover:text-white'
            }`}>
              <X size={20} />
            </button>
            <h3 className={`text-xl font-black italic uppercase tracking-tighter mb-6 ${l ? 'text-stone-900' : 'text-white'}`}>Editar Publicação</h3>
            <div className="space-y-4">
              <div>
                <label className={`block text-[10px] font-black uppercase tracking-widest mb-2 ${l ? 'text-stone-500' : 'text-zinc-400'}`}>Legenda / Título</label>
                <input 
                  type="text" value={editTitle} onChange={(e) => setEditTitle(e.target.value)} 
                  className={`w-full border rounded-xl p-3 text-sm font-medium outline-none transition-all ${
                    l ? 'bg-stone-50 border-stone-200 text-stone-900 focus:border-blue-500' : 'bg-zinc-800 border-zinc-700 text-white focus:border-blue-500'
                  }`} 
                />
              </div>
              <div>
                <label className={`block text-[10px] font-black uppercase tracking-widest mb-2 ${l ? 'text-stone-500' : 'text-zinc-400'}`}>Categoria</label>
                <input 
                  type="text" value={editCategory} onChange={(e) => setEditCategory(e.target.value)} 
                  className={`w-full border rounded-xl p-3 text-sm font-medium outline-none transition-all ${
                    l ? 'bg-stone-50 border-stone-200 text-stone-900 focus:border-blue-500' : 'bg-zinc-800 border-zinc-700 text-white focus:border-blue-500'
                  }`} 
                />
              </div>
              <div>
                <label className={`block text-[10px] font-black uppercase tracking-widest mb-2 ${l ? 'text-stone-500' : 'text-zinc-400'}`}>Descrição Detalhada</label>
                <textarea 
                  rows={4} value={editDescription} onChange={(e) => setEditDescription(e.target.value)} 
                  className={`w-full border rounded-xl p-3 text-sm font-medium outline-none resize-none transition-all ${
                    l ? 'bg-stone-50 border-stone-200 text-stone-900 focus:border-blue-500' : 'bg-zinc-800 border-zinc-700 text-white focus:border-blue-500'
                  }`} 
                />
              </div>
              <div className="flex gap-4 pt-4">
                <button onClick={() => setEditingItem(null)} className={`flex-1 font-bold py-3.5 rounded-xl transition text-xs uppercase tracking-widest border border-transparent ${
                  l ? 'bg-stone-100 text-stone-600 hover:bg-stone-200' : 'bg-zinc-800 text-white hover:bg-zinc-700'
                }`}>Cancelar</button>
                <button onClick={handleSaveEdit} className="flex-1 bg-blue-600 hover:bg-blue-500 text-white font-bold py-3.5 rounded-xl transition text-xs uppercase tracking-widest shadow-lg shadow-blue-600/20">
                  Salvar Alterações
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};

const StatCard = ({ label, val, icon, color, l }: any) => (
  <div className={`border px-5 py-3 rounded-2xl flex items-center gap-3 shadow-sm flex-1 min-w-[140px] sm:min-w-[160px] ${
    l ? 'bg-white border-stone-200' : 'bg-zinc-900/80 border-zinc-800'
  }`}>
    <div className={`p-2 rounded-xl shrink-0 ${l ? 'bg-stone-100 text-stone-500' : 'bg-zinc-800 text-zinc-400'}`}>{icon}</div>
    <div className="min-w-0">
      <p className={`text-[9px] font-black uppercase tracking-widest truncate ${l ? 'text-stone-400' : 'text-zinc-500'}`}>{label}</p>
      <p className={`text-sm sm:text-base font-black italic truncate ${color}`}>{val}</p>
    </div>
  </div>
);

const MiniMetric = ({ label, val, color, icon, l }: any) => (
  <div className="flex flex-col">
    <p className={`text-[9px] font-black uppercase tracking-tighter mb-0.5 flex items-center gap-1 ${l ? 'text-stone-400' : 'text-zinc-600'}`}>
      {icon} {label}
    </p>
    <p className={`text-sm md:text-base font-mono font-bold ${color}`}>{val}</p>
  </div>
);

const ActionBtn = ({ icon, hoverColor, onClick, l }: any) => (
  <button 
    onClick={onClick} 
    className={`w-10 h-10 flex items-center justify-center rounded-xl transition-all cursor-pointer ${hoverColor} ${
      l ? 'bg-stone-100 text-stone-500 hover:bg-stone-200' : 'bg-zinc-800/50 text-zinc-500 hover:bg-zinc-800'
    }`}
  >
    {icon}
  </button>
);

export default ContentIntelligence;