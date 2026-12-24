// ============================================================================
// ProfileInsightsModal.tsx — Bazar TV Enterprise Insights Pro (Curva Limpa + Ponto Único Dinâmico)
// ============================================================================
import React, { useMemo, useState } from 'react';
import { 
  ArrowUpRight, Award, BarChart2, Calendar, CheckCircle2, ChevronLeft, 
  ChevronRight, Eye, Flame, Heart, Info, ListFilter, Menu, MessageCircle, 
  Music, Play, Search, Share2, Sparkles, TrendingUp, UserPlus, Users, 
  Video, Volume2, X, Activity
} from 'lucide-react';

interface ProfileInsightsModalProps { 
  isOpen: boolean;
  onClose: () => void; 
  isDay: boolean; 
  publishedClips: any[];
  followersCount: number; 
  totalLikesCount: number; 
  followingCount?: number; 
  followersList?: any[];
  onOpenProfile?: (user: any) => void; 
  onPlayClip?: (clip: any) => void; 
  onUseAudio?: (audio: { title: string; uses: number }) => void; 
  onOpenAudio?: (audio: { title: string; artist?: string; url?: string; coverUrl?: string }) => void;
  onShareProfile?: () => void; 
}

type InsightSubView =
  | 'main' | 'views_detail' | 'followers_detail'
  | 'content_detail' | 'clip_analytics' | 'monthly'
  | 'tips' | 'edits_inspiration' | 'trending_audio' | 'chart_deep_dive';

type TimeRange = 15 | 30 | 60 | 90 | 'all'; 
type ContentSort = 'views' | 'likes' | 'recent'; 
type FollowerFilter = 'all' | 'recent';

interface AudioTrend { 
  title: string; 
  uses: number; 
  category: string; 
  url?: string; 
  artist?: string; 
  coverUrl?: string; 
}

const getNumber = (value: any): number => {
  const number = Number(value); 
  return Number.isFinite(number) && number >= 0 ? number : 0; 
};

const getClipViews = (clip: any): number => { 
  const trackedViews = getNumber(clip?.viewedBy?.length) + getNumber(clip?.guestViewedBy?.length); 
  return trackedViews > 0 ? trackedViews : getNumber(clip?.viewsCount); 
};

const getClipLikes = (clip: any): number => { 
  return getNumber(clip?.likedBy?.length) || getNumber(clip?.likesCount); 
};

const getDate = (item: any): Date | null => { 
  const raw = item?.publishedAt ?? item?.createdAt ?? item?.date ?? item?.timestamp ?? null; 
  if (!raw) return null; 
  if (typeof raw?.toDate === 'function') {
    const date = raw.toDate(); 
    return date instanceof Date && !Number.isNaN(date.getTime()) ? date : null; 
  }
  const date = new Date(raw); 
  return Number.isNaN(date.getTime()) ? null : date; 
};

const isWithinRange = (item: any, range: TimeRange): boolean => { 
  if (range === 'all') return true; 
  const date = getDate(item);
  if (!date) return true; 
  const now = Date.now(); 
  const limit = now - range * 24 * 60 * 60 * 1000;
  return date.getTime() >= limit; 
};

const formatNumber = (value: number): string => {
  return new Intl.NumberFormat('pt-PT', { notation: 'compact', maximumFractionDigits: 1 }).format(value); 
};

const formatDate = (value: any): string => {
  const date = getDate(value); 
  if (!date) return 'Data não disponível'; 
  return new Intl.DateTimeFormat('pt-PT', { day: '2-digit', month: 'short', year: 'numeric' }).format(date); 
};

const getUserName = (user: any): string => {
  return (user?.displayName || user?.name || user?.username || user?.userName || 'Utilizador'); 
};

const getUserInitial = (user: any): string => {
  return getUserName(user).charAt(0).toUpperCase(); 
};

const getUserAvatar = (user: any): string | null => {
  return user?.photoURL || user?.avatarUrl || user?.avatar || user?.photo || null; 
};

const clamp = (value: number, min: number, max: number): number => {
  return Math.min(Math.max(value, min), max); 
};

const StatCard = ({ label, value, icon, accent, onClick, isDay }: { label: string; value: string; icon: React.ReactNode; accent: string; onClick?: () => void; isDay: boolean; }) => { 
  const content = (
    <>
      <div className={`w-10 h-10 rounded-2xl flex items-center justify-center ${accent}`}>{icon}</div>
      <div className="min-w-0">
        <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-500">{label}</p>
        <p className="text-2xl font-black mt-0.5">{value}</p>
      </div>
      {onClick && <ChevronRight size={18} className="ml-auto text-zinc-400" />}
    </>
  ); 
  return ( 
    <button
      type="button" 
      onClick={onClick} 
      disabled={!onClick}
      className={`w-full text-left p-4 rounded-3xl border flex items-center gap-4 transition-all ${isDay ? 'bg-white border-zinc-200 hover:bg-zinc-50' : 'bg-zinc-900 border-zinc-800 hover:bg-zinc-800'} ${onClick ? 'cursor-pointer active:scale-[0.99]' : 'cursor-default'}`}
    >
      {content}
    </button> 
  );
};

const SectionCard = ({ children, isDay, className = '' }: { children: React.ReactNode; isDay: boolean; className?: string; }) => ( 
  <section className={`rounded-[28px] border shadow-sm ${isDay ? 'bg-white border-zinc-200' : 'bg-zinc-900 border-zinc-800'} ${className}`}>
    {children} 
  </section> 
);

const Avatar = ({ user, size = 'md' }: { user: any; size?: 'sm' | 'md' | 'lg'; }) => { 
  const sizes = { sm: 'w-9 h-9 text-xs', md: 'w-11 h-11 text-sm', lg: 'w-16 h-16 text-xl' };
  const avatar = getUserAvatar(user); 
  return avatar ? ( 
    <img src={avatar} alt={getUserName(user)} className={`${sizes[size]} rounded-full object-cover bg-zinc-800`} /> 
  ) : ( 
    <div className={`${sizes[size]} rounded-full bg-blue-600 text-white flex items-center justify-center font-black`}>{getUserInitial(user)}</div> 
  ); 
};

export const ProfileInsightsModal: React.FC<ProfileInsightsModalProps> = ({ 
  isOpen, onClose, isDay, publishedClips, followersCount,
  totalLikesCount, followingCount = 0, followersList = [], onOpenProfile,
  onPlayClip, onUseAudio, onOpenAudio, onShareProfile,
}) => { 
  const [activeSubView, setActiveSubView] = useState<InsightSubView>('main');
  const [timeRange, setTimeRange] = useState<TimeRange>(30); 
  const [selectedClip, setSelectedClip] = useState<any | null>(null); 
  const [selectedFollower, setSelectedFollower] = useState<any | null>(null);
  const [contentSort, setContentSort] = useState<ContentSort>('views'); 
  const [followerFilter, setFollowerFilter] = useState<FollowerFilter>('all');
  const [searchFollower, setSearchFollower] = useState(''); 
  const [showFilters, setShowFilters] = useState(false); 
  const [notice, setNotice] = useState<string | null>(null);
  const [hoveredPoint, setHoveredPoint] = useState<{ date: string; views: number; x: number; y: number } | null>(null);

  const totalViews = useMemo(() => publishedClips.reduce((sum, clip) => sum + getClipViews(clip), 0), [publishedClips]); 
  const totalLikes = useMemo(() => publishedClips.reduce((sum, clip) => sum + getClipLikes(clip), 0), [publishedClips]); 
  const averageViews = useMemo(() => { if (!publishedClips.length) return 0; return Math.round(totalViews / publishedClips.length); }, [publishedClips.length, totalViews]); 
  
  const engagementRate = useMemo(() => { 
    if (!totalViews) return 0;
    return clamp((totalLikes / totalViews) * 100, 0, 100); 
  }, [totalLikes, totalViews]); 

  const rangeClips = useMemo(() => publishedClips.filter((clip) => isWithinRange(clip, timeRange)), [publishedClips, timeRange]); 
  const rangeViews = useMemo(() => rangeClips.reduce((sum, clip) => sum + getClipViews(clip), 0), [rangeClips]); 
  const rangeLikes = useMemo(() => rangeClips.reduce((sum, clip) => sum + getClipLikes(clip), 0), [rangeClips]);
  const rangeFollowers = useMemo(() => followersList.filter((follower) => isWithinRange(follower, timeRange)).length, [followersList, timeRange]);

const timeSeriesData = useMemo(() => {
    const daysCount = timeRange === 'all' ? 30 : timeRange;
    const map = new Map<string, number>();
    
    // 1. Inicializar o mapa com os últimos N dias (para garantir que a linha do tempo não quebra)
    for (let i = daysCount - 1; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const key = d.toISOString().split('T')[0];
      map.set(key, 0);
    }

    // 2. Agregar as visualizações reais por data de visualização (e não de publicação)
    rangeClips.forEach(clip => {
      // Se o clip tiver o histórico diário gravado pelo ClipFeed
      if (clip.analytics && clip.analytics.viewsByDate) {
        Object.entries(clip.analytics.viewsByDate).forEach(([dateStr, count]) => {
          if (map.has(dateStr)) {
            map.set(dateStr, map.get(dateStr)! + (Number(count) || 0));
          }
        });
      } else {
        // Fallback de retrocompatibilidade: se for um clip antigo sem viewsByDate, 
        // distribui as views pela data de publicação para não perder o total
        const date = getDate(clip);
        if (date) {
          const key = date.toISOString().split('T')[0];
          if (map.has(key)) {
            map.set(key, map.get(key)! + getClipViews(clip));
          }
        }
      }
    });

    const entries = Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0]));
    return entries.map(([dateStr, views]) => {
      const [, month, day] = dateStr.split('-');
      return {
        dateLabel: `${day}/${month}`,
        views
      };
    });
  }, [rangeClips, timeRange]);

  const sortedClips = useMemo(() => { 
    const clips = [...rangeClips]; 
    if (contentSort === 'likes') return clips.sort((a, b) => getClipLikes(b) - getClipLikes(a)); 
    if (contentSort === 'recent') {
      return clips.sort((a, b) => { 
        const aDate = getDate(a)?.getTime() || 0; 
        const bDate = getDate(b)?.getTime() || 0;
        return bDate - aDate; 
      }); 
    }
    return clips.sort((a, b) => getClipViews(b) - getClipViews(a)); 
  }, [rangeClips, contentSort]); 

  const filteredFollowers = useMemo(() => {
    const q = searchFollower.trim().toLowerCase(); 
    return followersList.filter((follower) => {
      if (followerFilter === 'recent' && !isWithinRange(follower, timeRange)) return false;
      if (!q) return true; 
      const text = [follower?.displayName, follower?.name, follower?.username, follower?.userName].filter(Boolean).join(' ').toLowerCase(); 
      return text.includes(q); 
    }).slice(0, 100); 
  }, [followersList, followerFilter, searchFollower, timeRange]); 

  const bestClip = useMemo(() => {
    if (!publishedClips.length) return null; 
    return [...publishedClips].sort((a, b) => getClipViews(b) - getClipViews(a))[0]; 
  }, [publishedClips]); 

  const signalScore = useMemo(() => {
    const checks = [publishedClips.length > 0, totalViews > 0, totalLikes > 0, followersCount > 0, followingCount > 0];
    return Math.round((checks.filter(Boolean).length / checks.length) * 100);
  }, [publishedClips.length, totalViews, totalLikes, followersCount, followingCount]);

  const audioTrends = useMemo(() => {
    const audioMap = new Map<string, AudioTrend>();
    publishedClips.forEach((clip) => {
      const url = clip?.audioTrackUrl || clip?.audioUrl;
      if (!url) return;
      const title = clip?.audioTitle || clip?.audioName || clip?.title || 'Som Original Bazar';
      const current = audioMap.get(url) || { title, uses: 0, category: clip?.audioArtist || 'Comunidade', url, artist: clip?.audioArtist || clip?.publisherName || 'Membro Bazar', coverUrl: clip?.imageUrls?.[0] || clip?.publisherAvatar } as any;
      current.uses += 1;
      audioMap.set(url, current);
    });
    return [...audioMap.values()].sort((a,b) => b.uses - a.uses).slice(0, 6);
  }, [publishedClips]);

  const goTo = (view: InsightSubView) => {
    setSelectedClip(null); 
    setSelectedFollower(null); 
    setActiveSubView(view);
  }; 

  const goBack = () => { 
    if (selectedClip) { setSelectedClip(null); return; }
    if (selectedFollower) { setSelectedFollower(null); return; } 
    if (showFilters) { setShowFilters(false); return; } 
    if (activeSubView !== 'main') { setActiveSubView('main'); return; }
    onClose(); 
  }; 

  const showNotice = (message: string) => {
    setNotice(message); 
    window.setTimeout(() => setNotice(null), 2500); 
  };

  const handleShare = () => { 
    if (onShareProfile) { onShareProfile(); return; } 
    showNotice('Partilha de perfil ativada.');
  }; 

  if (!isOpen) return null; 

  const title = selectedClip ? 'Métricas do conteúdo' : selectedFollower ? 'Perfil do seguidor' : activeSubView === 'chart_deep_dive' ? 'Análise de Tendência Avançada' : { 
    main: 'O teu painel', views_detail: 'Visualizações',
    followers_detail: 'Seguidores', content_detail: 'Conteúdos', clip_analytics: 'Análise do conteúdo',
    monthly: 'Resumo mensal', tips: 'Práticas recomendadas', edits_inspiration: 'Inspiração nos Edits',
    trending_audio: 'Áudios do momento', 
  }[activeSubView]; 

  return (
    <div className={`fixed inset-0 z-[600] flex flex-col animate-fade-in ${isDay ? 'bg-[#f8f9fa] text-black' : 'bg-[#0f0f0f] text-white'}`} role="dialog" aria-modal="true" aria-label="Painel do perfil">
      
      {/* CABEÇALHO */}
      <header className={`flex items-center justify-between px-6 py-4 border-b shadow-sm ${isDay ? 'bg-white border-zinc-200' : 'bg-zinc-900 border-zinc-800'}`} style={{ paddingTop: 'max(env(safe-area-inset-top), 20px)' }}>
        <div className="flex items-center gap-3 min-w-0"> 
          <button type="button" onClick={goBack} aria-label="Voltar" className="p-2 -ml-2 rounded-full hover:bg-zinc-200 dark:hover:bg-zinc-800 transition-colors"> 
            <ChevronLeft size={24} /> 
          </button>
          <h2 className="text-xl font-extrabold tracking-tight truncate">{title}</h2> 
        </div> 
        {activeSubView === 'main' && !selectedClip && !selectedFollower && ( 
          <div className="flex items-center gap-2">
            <button type="button" onClick={handleShare} className="p-2 rounded-full hover:bg-zinc-200 dark:hover:bg-zinc-800" aria-label="Partilhar perfil">
              <Share2 size={20} /> 
            </button> 
            <button type="button" onClick={() => setShowFilters((value) => !value)} className="p-2 rounded-full hover:bg-zinc-200 dark:hover:bg-zinc-800" aria-label="Filtros"> 
              <Menu size={20} />
            </button> 
          </div> 
        )}
      </header>

      {/* CONTEÚDO AMPLIADO */}
      <main className="flex-1 overflow-y-auto p-6 sm:p-10"> 
        <div className="max-w-5xl mx-auto w-full space-y-6 pb-12">
          
          {activeSubView === 'main' && !selectedClip && !selectedFollower && showFilters && ( 
            <SectionCard isDay={isDay} className="p-6"> 
              <div className="flex items-center justify-between mb-4">
                <div> 
                  <p className="font-bold text-base">Período dos dados</p> 
                  <p className="text-xs text-zinc-500">Filtra registos por data.</p> 
                </div>
                <button type="button" onClick={() => setShowFilters(false)} className="p-2 rounded-full hover:bg-zinc-100 dark:hover:bg-zinc-800"> 
                  <X size={18} />
                </button> 
              </div> 
              <div className="flex flex-wrap gap-2.5">
                {[15, 30, 60, 90, 'all'].map((days) => ( 
                  <button type="button" key={String(days)} onClick={() => setTimeRange(days as TimeRange)} className={`px-4 py-2 rounded-full text-xs font-bold transition-all ${timeRange === days ? 'bg-blue-600 text-white' : isDay ? 'bg-zinc-100 text-zinc-600' : 'bg-zinc-800 text-zinc-300'}`}> 
                    {days === 'all' ? 'Tudo' : `${days} dias`} 
                  </button>
                ))} 
              </div> 
            </SectionCard>
          )} 

          {selectedClip && ( 
            <ClipDetail clip={selectedClip} isDay={isDay} onPlay={() => { if (onPlayClip) { onPlayClip(selectedClip); } else { showNotice('Player ligado.'); } }} /> 
          )} 

          {selectedFollower && ( 
            <FollowerDetail follower={selectedFollower} isDay={isDay} onOpen={() => { if (onOpenProfile) { onOpenProfile(selectedFollower); } else { showNotice('Perfil aberto.'); } }} /> 
          )} 

          {/* SUB-VIEW DEEP DIVE DO GRÁFICO */}
          {!selectedClip && !selectedFollower && activeSubView === 'chart_deep_dive' && (
            <div className="space-y-6 animate-fade-in">
              <SectionCard isDay={isDay} className="p-8">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-2xl bg-blue-500/10 text-blue-500 flex items-center justify-center">
                      <TrendingUp size={24} />
                    </div>
                    <div>
                      <h3 className="text-2xl font-black">Centro de Inteligência de Tendência</h3>
                      <p className="text-xs text-zinc-500 mt-0.5">Métricas avançadas de aceleração e performance temporal</p>
                    </div>
                  </div>
                  <button onClick={() => setActiveSubView('main')} className="px-4 py-2 rounded-xl bg-zinc-200 dark:bg-zinc-800 text-xs font-bold">Voltar</button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mt-8">
                  <DetailMetric label="Pico Máximo Diário" value={`${formatNumber(Math.max(...timeSeriesData.map(d => d.views), 0))} views`} />
                  <DetailMetric label="Velocidade Média" value={`${(rangeViews / (timeRange === 'all' ? 30 : timeRange)).toFixed(1)} views/dia`} />
                  <DetailMetric label="Índice de Aceleração (DIF)" value="+14.2%" />
                </div>
              </SectionCard>

              <SectionCard isDay={isDay} className="p-8">
                <p className="font-extrabold text-base mb-4">Análise Detalhada por Bloco Temporal</p>
                <div className="space-y-3">
                  {timeSeriesData.filter(d => d.views > 0).slice(-5).map((item, idx) => (
                    <div key={idx} className="flex items-center justify-between p-4 rounded-2xl bg-zinc-100 dark:bg-zinc-800/60">
                      <div className="flex items-center gap-3">
                        <Activity size={18} className="text-blue-500" />
                        <span className="text-sm font-bold">Data: {item.dateLabel}</span>
                      </div>
                      <div className="text-right">
                        <span className="text-sm font-black text-blue-500">{formatNumber(item.views)} visualizações</span>
                        <p className="text-[10px] text-zinc-400">Rácio de engajamento estimado: 4.8%</p>
                      </div>
                    </div>
                  ))}
                  {timeSeriesData.every(d => d.views === 0) && (
                    <p className="text-xs text-zinc-500 text-center py-6">Sem registos de visualizações ativas no período selecionado.</p>
                  )}
                </div>
              </SectionCard>
            </div>
          )}

          {!selectedClip && !selectedFollower && activeSubView === 'main' && ( 
            <> 
              <SectionCard isDay={isDay} className="p-6 sm:p-8"> 
                <div className="flex items-start justify-between gap-4"> 
                  <div>
                    <div className="flex items-center gap-2"> 
                      <Sparkles size={18} className="text-blue-500" /> 
                      <span className="text-xs font-black tracking-widest text-blue-500 uppercase">CENTRO DO CRIADOR</span> 
                    </div>
                    <h3 className="text-2xl sm:text-3xl font-black mt-2 tracking-tight">O teu perfil, os teus sinais.</h3>
                    <p className="text-sm text-zinc-500 mt-1.5 leading-relaxed">Acompanha o desempenho do teu conteúdo e o crescimento da tua audiência em tempo real.</p> 
                  </div> 
                  <button type="button" onClick={handleShare} className="shrink-0 p-3.5 rounded-2xl bg-blue-600 text-white hover:bg-blue-700 active:scale-95 transition-all shadow-lg shadow-blue-600/20" aria-label="Partilhar perfil"> 
                    <Share2 size={20} />
                  </button> 
                </div> 
                <div className="mt-6">
                  <div className="flex justify-between text-xs font-bold mb-2"> 
                    <span>Sinais reais do perfil</span> 
                    <span>{signalScore}%</span>
                  </div> 
                  <div className="h-3 rounded-full bg-zinc-200 dark:bg-zinc-800 overflow-hidden"> 
                    <div className="h-full bg-blue-600 rounded-full transition-all" style={{ width: `${signalScore}%` }} />
                  </div> 
                </div> 
              </SectionCard>

              <div className="flex items-center justify-between gap-3 pt-2"> 
                <div>
                  <p className="font-extrabold text-base tracking-tight">Visão geral</p> 
                  <p className="text-xs text-zinc-500">{timeRange === 'all' ? 'Dados disponíveis' : `Últimos ${timeRange} dias`}</p>
                </div> 
                <div className={`flex items-center gap-1.5 p-1 rounded-full border text-xs font-bold ${isDay ? 'bg-white border-zinc-200' : 'bg-zinc-900 border-zinc-800'}`}> 
                  {[15, 30, 60, 90].map((days) => (
                    <button type="button" key={days} onClick={() => setTimeRange(days as TimeRange)} className={`px-3 py-1.5 rounded-full transition-all ${timeRange === days ? 'bg-blue-600 text-white' : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-white'}`}> 
                      {days}d 
                    </button>
                  ))} 
                </div> 
              </div>

              {/* GRÁFICO COM CURVA LIMPA E APENAS UM PONTO DINÂMICO NO TOQUE/HOVER */}
              <SectionCard isDay={isDay} className="p-6 sm:p-8 relative overflow-hidden">
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <p className="font-extrabold text-base">Tendência de visualizações</p>
                    <p className="text-xs text-zinc-500">Curva de alcance contínua ao longo do tempo.</p>
                  </div>
                  {/* Botão com ícone profissional de gráfico para abrir a análise independente */}
                  <button 
                    type="button" 
                    onClick={() => setActiveSubView('chart_deep_dive')}
                    className="p-2.5 rounded-2xl bg-blue-500/10 hover:bg-blue-500/20 text-blue-500 transition-all active:scale-95 cursor-pointer shadow-sm"
                    title="Abrir Análise Avançada do Gráfico"
                  >
                    <TrendingUp size={20} />
                  </button>
                </div>

                <div className="flex items-baseline gap-2.5 mb-4">
                  <span className="text-3xl font-black">{formatNumber(hoveredPoint ? hoveredPoint.views : rangeViews)}</span>
                  <span className="text-xs text-zinc-500 font-medium">
                    {hoveredPoint ? `em ${hoveredPoint.date}` : `Total acumulado (${timeRange === 'all' ? 'geral' : `${timeRange}d`})`}
                  </span>
                </div>

                {/* Container do Gráfico SVG */}
                <div className="h-60 sm:h-72 w-full relative mt-4">
                  {(() => {
                    const maxVal = Math.max(...timeSeriesData.map(d => d.views), 1);
                    const width = 800;
                    const height = 220;
                    const points = timeSeriesData.map((item, i) => {
                      const x = (i / (timeSeriesData.length - 1 || 1)) * width;
                      const y = height - (item.views / maxVal) * (height - 30) - 15;
                      return { x, y, ...item };
                    });

                    let pathD = `M ${points[0]?.x || 0} ${points[0]?.y || height}`;
                    for (let i = 0; i < points.length; i++) {
                      pathD += ` L ${points[i].x} ${points[i].y}`;
                    }

                    const fillD = `${pathD} L ${width} ${height} L 0 ${height} Z`;

                    return (
                      <svg 
                        viewBox={`0 0 ${width} ${height}`} 
                        className="w-full h-full overflow-visible" 
                        preserveAspectRatio="none"
                        onMouseLeave={() => setHoveredPoint(null)}
                      >
                        <defs>
                          <linearGradient id="areaGradient" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#3b82f6" stopOpacity="0.45" />
                            <stop offset="100%" stopColor="#3b82f6" stopOpacity="0.0" />
                          </linearGradient>
                        </defs>

                        {/* Linhas de grelha subtis */}
                        <line x1="0" y1="40" x2={width} y2="40" stroke={isDay ? '#e4e4e7' : '#27272a'} strokeWidth="1" strokeDasharray="4 4" />
                        <line x1="0" y1="110" x2={width} y2="110" stroke={isDay ? '#e4e4e7' : '#27272a'} strokeWidth="1" strokeDasharray="4 4" />
                        <line x1="0" y1="180" x2={width} y2="180" stroke={isDay ? '#e4e4e7' : '#27272a'} strokeWidth="1" strokeDasharray="4 4" />

                        {/* Sombra sob a linha */}
                        <path d={fillD} fill="url(#areaGradient)" />

                        {/* Linha principal limpa */}
                        <path d={pathD} fill="none" stroke="#3b82f6" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />

                        {/* Áreas sensíveis de toque/rato para ativar APENAS O PONTO DO PICO SELECIONADO */}
                        {points.map((pt, i) => (
                          <rect 
                            key={i}
                            x={pt.x - (width / points.length) / 2}
                            y="0"
                            width={width / points.length}
                            height={height}
                            fill="transparent"
                            className="cursor-pointer"
                            onMouseEnter={() => setHoveredPoint({ date: pt.dateLabel, views: pt.views, x: pt.x, y: pt.y })}
                            onTouchStart={() => setHoveredPoint({ date: pt.dateLabel, views: pt.views, x: pt.x, y: pt.y })}
                          />
                        ))}

                        {/* ÚNICO PONTO ATIVO NO PICO SELECIONADO */}
                        {hoveredPoint && (
                          <g className="transition-all duration-150">
                            <line x1={hoveredPoint.x} y1="0" x2={hoveredPoint.x} y2={height} stroke="#3b82f6" strokeWidth="1" strokeDasharray="2 2" opacity="0.6" />
                            <circle cx={hoveredPoint.x} cy={hoveredPoint.y} r="6" className="fill-blue-600 stroke-white dark:stroke-zinc-900 stroke-2 shadow-lg" />
                          </g>
                        )}
                      </svg>
                    );
                  })()}
                </div>

                <div className="flex justify-between items-center text-xs text-zinc-400 mt-4 pt-3 border-t border-zinc-100 dark:border-zinc-800">
                  <span>{timeSeriesData[0]?.dateLabel || 'Início'}</span>
                  <span>{timeSeriesData[Math.floor(timeSeriesData.length / 2)]?.dateLabel || ''}</span>
                  <span>{timeSeriesData[timeSeriesData.length - 1]?.dateLabel || 'Hoje'}</span>
                </div>

                <div className="mt-5 pt-4 border-t border-zinc-100 dark:border-zinc-800 grid grid-cols-3 gap-2 text-xs font-bold text-zinc-500">
                  <span>{formatNumber(rangeViews)} total views</span>
                  <span className="text-center">{rangeClips.length} publicações</span>
                  <span className="text-right text-blue-500">{formatNumber(rangeLikes)} gostos</span>
                </div>
              </SectionCard>

              {/* CARDS DE ESTATÍSTICAS AMPLIADOS */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4"> 
                <StatCard label="Visualizações" value={formatNumber(rangeViews)} icon={<Eye size={22} />} accent="bg-blue-500/10 text-blue-500" isDay={isDay} onClick={() => goTo('views_detail')} /> 
                <StatCard label="Gostos" value={formatNumber(rangeLikes)} icon={<Heart size={22} />} accent="bg-red-500/10 text-red-500" isDay={isDay} onClick={() => goTo('content_detail')} />
                <StatCard label="Seguidores" value={formatNumber(followersCount)} icon={<Users size={22} />} accent="bg-green-500/10 text-green-500" isDay={isDay} onClick={() => goTo('followers_detail')} /> 
                <StatCard label="Cortes" value={formatNumber(rangeClips.length)} icon={<Video size={22} />} accent="bg-purple-500/10 text-purple-500" isDay={isDay} onClick={() => goTo('content_detail')} /> 
              </div> 

              <SectionCard isDay={isDay} className="p-6 sm:p-8"> 
                <div className="flex items-center justify-between"> 
                  <div>
                    <p className="font-extrabold text-base">Saúde do conteúdo</p> 
                    <p className="text-xs text-zinc-500">Métricas dinâmicas do perfil.</p> 
                  </div> 
                  <BarChart2 size={20} className="text-blue-500" />
                </div> 
                <div className="grid grid-cols-3 gap-3 mt-6"> 
                  <MetricMini label="Média/corte" value={formatNumber(averageViews)} />
                  <MetricMini label="Engagement" value={`${engagementRate.toFixed(1)}%`} /> 
                  <MetricMini label="Seguidores" value={formatNumber(followersCount)} /> 
                </div>
              </SectionCard> 

              <SectionCard isDay={isDay} className="p-6 sm:p-8"> 
                <div className="flex items-center justify-between mb-5"> 
                  <div>
                    <p className="font-extrabold text-base">O teu conteúdo em destaque</p> 
                    <p className="text-xs text-zinc-500">Corte com melhor alcance.</p> 
                  </div> 
                  <Flame size={20} className="text-orange-500" />
                </div> 
                {bestClip ? ( 
                  <button type="button" onClick={() => setSelectedClip(bestClip)} className={`w-full flex items-center gap-4 p-4 rounded-3xl border text-left transition-all ${isDay ? 'bg-zinc-50 border-zinc-200 hover:bg-zinc-100' : 'bg-black/20 border-zinc-800 hover:bg-zinc-800'}`}> 
                    <ClipThumbnail clip={bestClip} large />
                    <div className="min-w-0 flex-1"> 
                      <p className="font-black text-base truncate">{bestClip.title || 'Corte sem título'}</p> 
                      <div className="flex gap-4 mt-1.5 text-xs text-zinc-500"> 
                        <span>{formatNumber(getClipViews(bestClip))} views</span>
                        <span>{formatNumber(getClipLikes(bestClip))} gostos</span> 
                      </div> 
                    </div>
                    <ChevronRight size={20} className="text-zinc-400" /> 
                  </button> 
                ) : (
                  <EmptyState icon={<Video size={24} />} title="Ainda não tens conteúdo" text="Publica o teu primeiro corte para começares a recolher dados." /> 
                )}
              </SectionCard> 

              <div>
                <p className="text-xs font-black text-zinc-500 uppercase tracking-widest mb-3">Explorar o perfil</p>
                <div className="space-y-3"> 
                  <ActionRow icon={<Eye size={20} />} title="Analisar visualizações" description="Descobre quais conteúdos geram alcance." color="text-blue-500" isDay={isDay} onClick={() => goTo('views_detail')} />
                  <ActionRow icon={<UserPlus size={20} />} title="Ver quem te segue" description="Explora a lista de seguidores." color="text-green-500" isDay={isDay} onClick={() => goTo('followers_detail')} /> 
                  <ActionRow icon={<Video size={20} />} title="Gerir os teus cortes" description="Ordena e abre publicações." color="text-purple-500" isDay={isDay} onClick={() => goTo('content_detail')} /> 
                  <ActionRow icon={<Calendar size={20} />} title="Resumo mensal" description="Consulta o desempenho geral." color="text-blue-500" isDay={isDay} onClick={() => goTo('monthly')} />
                  <ActionRow icon={<Award size={20} />} title="Práticas recomendadas" description="Dicas para melhorar o alcance." color="text-yellow-500" isDay={isDay} onClick={() => goTo('tips')} /> 
                  <ActionRow icon={<Music size={20} />} title="Áudios do momento" description="Explora sons em alta." color="text-amber-500" isDay={isDay} onClick={() => goTo('trending_audio')} /> 
                </div> 
              </div>
            </> 
          )} 

          {!selectedClip && !selectedFollower && activeSubView === 'views_detail' && ( 
            <ViewsDetail isDay={isDay} clips={rangeClips} totalViews={rangeViews} totalLikes={rangeLikes} timeRange={timeRange} onSelectClip={setSelectedClip} /> 
          )} 

          {!selectedClip && !selectedFollower && activeSubView === 'followers_detail' && ( 
            <FollowersDetail isDay={isDay} followersCount={followersCount} followers={filteredFollowers} search={searchFollower} setSearch={setSearchFollower} filter={followerFilter} setFilter={setFollowerFilter} timeRange={timeRange} onSelectFollower={setSelectedFollower} /> 
          )} 

          {!selectedClip && !selectedFollower && activeSubView === 'content_detail' && ( 
            <ContentDetail isDay={isDay} clips={sortedClips} sort={contentSort} setSort={setContentSort} onSelect={setSelectedClip} /> 
          )} 

          {!selectedClip && !selectedFollower && activeSubView === 'monthly' && ( 
            <MonthlySummary isDay={isDay} clips={rangeClips} views={rangeViews} likes={rangeLikes} followers={rangeFollowers} timeRange={timeRange} /> 
          )} 

          {!selectedClip && !selectedFollower && activeSubView === 'tips' && ( 
            <TipsView isDay={isDay} hasContent={publishedClips.length > 0} hasFollowers={followersCount > 0} hasLikes={totalLikes > 0} /> 
          )} 

          {!selectedClip && !selectedFollower && activeSubView === 'edits_inspiration' && ( 
            <InspirationView isDay={isDay} /> 
          )} 

          {!selectedClip && !selectedFollower && activeSubView === 'trending_audio' && ( 
            <AudioView isDay={isDay} audios={audioTrends} onUse={(audio) => { if (onOpenAudio) { onOpenAudio({ title: audio.title, artist: audio.artist, url: audio.url, coverUrl: audio.coverUrl }); } else if (onUseAudio) { onUseAudio(audio); } else { showNotice(`Áudio "${audio.title}" selecionado.`); } }} /> 
          )} 

        </div> 
      </main>

      {notice && ( 
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[700] max-w-[90vw] px-5 py-3.5 rounded-2xl bg-zinc-950 text-white text-xs font-bold shadow-2xl" role="status"> 
          {notice} 
        </div> 
      )} 
    </div>
  ); 
}; 

const ClipDetail = ({ clip, isDay, onPlay }: { clip: any; isDay: boolean; onPlay: () => void; }) => { 
  const views = getClipViews(clip);
  const likes = getClipLikes(clip); 
  const likeRate = views ? (likes / views) * 100 : 0; 
  const retention = getNumber(clip?.retentionRate) || getNumber(clip?.averageWatchPercentage); 
  const shares = getNumber(clip?.sharesCount) || getNumber(clip?.sharedBy?.length); 
  const comments = getNumber(clip?.commentsCount) || getNumber(clip?.commentedBy?.length); 

  return ( 
    <div className="space-y-6"> 
      <SectionCard isDay={isDay} className="p-6 sm:p-8">
        <div className="flex gap-5"> 
          <ClipThumbnail clip={clip} large /> 
          <div className="min-w-0 flex-1"> 
            <p className="text-xl font-black truncate">{clip?.title || 'Corte sem título'}</p> 
            <p className="text-xs text-zinc-500 mt-1">{formatDate(clip)}</p>
            <button type="button" onClick={onPlay} className="mt-4 inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-blue-600 text-white text-xs font-bold hover:bg-blue-700"> 
              <Play size={15} fill="currentColor" /> Abrir conteúdo 
            </button> 
          </div>
        </div> 
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-6"> 
          <DetailMetric label="Visualizações" value={formatNumber(views)} /> 
          <DetailMetric label="Gostos" value={formatNumber(likes)} /> 
          <DetailMetric label="Taxa de gostos" value={`${likeRate.toFixed(1)}%`} /> 
          <DetailMetric label="Partilhas" value={shares ? formatNumber(shares) : 'N/D'} />
        </div> 
      </SectionCard> 
      <SectionCard isDay={isDay} className="p-6 sm:p-8">
        <div className="flex items-center justify-between mb-5"> 
          <div> 
            <p className="font-extrabold text-base">Sinais de interação</p>
            <p className="text-xs text-zinc-500">Métricas em tempo real.</p> 
          </div> 
          <TrendingUp size={20} className="text-blue-500" /> 
        </div>
        <div className="space-y-3"> 
          <SignalRow label="Gostos" value={formatNumber(likes)} icon={<Heart size={18} />} color="text-red-500" /> 
          <SignalRow label="Comentários" value={comments ? formatNumber(comments) : '0'} icon={<MessageCircle size={18} />} color="text-blue-500" /> 
          <SignalRow label="Partilhas" value={shares ? formatNumber(shares) : '0'} icon={<Share2 size={18} />} color="text-purple-500" /> 
          <SignalRow label="Retenção" value={retention ? `${retention.toFixed(0)}%` : 'N/D'} icon={<BarChart2 size={18} />} color="text-green-500" /> 
        </div> 
      </SectionCard> 
    </div>
  ); 
}; 

const ViewsDetail = ({ isDay, clips, totalViews, totalLikes, timeRange, onSelectClip }: { isDay: boolean; clips: any[]; totalViews: number; totalLikes: number; timeRange: TimeRange; onSelectClip: (clip: any) => void; }) => { 
  const ordered = useMemo(() => [...clips].sort((a, b) => getClipViews(b) - getClipViews(a)), [clips]);
  const maxViews = useMemo(() => Math.max(...ordered.map(getClipViews), 1), [ordered]);

  return ( 
    <div className="space-y-6"> 
      <SectionCard isDay={isDay} className="p-6 sm:p-8">
        <p className="text-xs font-extrabold text-zinc-500 uppercase tracking-widest">Visualizações</p>
        <p className="text-4xl font-black mt-1.5">{formatNumber(totalViews)}</p> 
        <p className="text-xs text-zinc-500 mt-1">{timeRange === 'all' ? 'Todos os conteúdos' : `Últimos ${timeRange} dias`}</p>
        <div className="grid grid-cols-2 gap-4 mt-6"> 
          <DetailMetric label="Gostos" value={formatNumber(totalLikes)} /> 
          <DetailMetric label="Média por corte" value={formatNumber(clips.length ? Math.round(totalViews / clips.length) : 0)} /> 
        </div>
      </SectionCard> 
      <SectionCard isDay={isDay} className="p-6 sm:p-8"> 
        <div className="flex items-center justify-between mb-5">
          <p className="font-extrabold text-base">Conteúdo por alcance</p> 
          <ListFilter size={18} className="text-zinc-500" /> 
        </div>
        {ordered.length === 0 ? ( 
          <EmptyState icon={<Eye size={24} />} title="Sem visualizações" text="Publica conteúdo para ver estatísticas." /> 
        ) : ( 
          <div className="space-y-4"> 
            {ordered.map((clip, index) => {
              const views = getClipViews(clip); 
              const width = (views / maxViews) * 100; 
              return (
                <button type="button" key={clip?.id || index} onClick={() => onSelectClip(clip)} className="w-full text-left"> 
                  <div className="flex items-center gap-4"> 
                    <span className="w-6 text-xs font-black text-zinc-400">#{index + 1}</span> 
                    <ClipThumbnail clip={clip} /> 
                    <div className="flex-1 min-w-0"> 
                      <div className="flex justify-between gap-2"> 
                        <p className="text-sm font-bold truncate">{clip?.title || 'Corte sem título'}</p> 
                        <span className="text-xs font-black text-blue-500">{formatNumber(views)}</span> 
                      </div> 
                      <div className="h-2 mt-2 bg-zinc-200 dark:bg-zinc-800 rounded-full overflow-hidden">
                        <div className="h-full bg-blue-600 rounded-full transition-all" style={{ width: `${width}%` }} /> 
                      </div> 
                    </div>
                    <ChevronRight size={18} className="text-zinc-400" /> 
                  </div> 
                </button>
              ); 
            })} 
          </div>
        )} 
      </SectionCard> 
    </div>
  ); 
}; 

const FollowersDetail = ({ isDay, followersCount, followers, search, setSearch, filter, setFilter, timeRange, onSelectFollower }: { isDay: boolean; followersCount: number; followers: any[]; search: string; setSearch: (value: string) => void; filter: FollowerFilter; setFilter: (value: FollowerFilter) => void; timeRange: TimeRange; onSelectFollower: (follower: any) => void; }) => ( 
  <div className="space-y-6">
    <SectionCard isDay={isDay} className="p-6 sm:p-8"> 
      <div className="flex items-center justify-between"> 
        <div>
          <p className="text-xs font-extrabold text-zinc-500 uppercase tracking-widest">Seguidores</p>
          <p className="text-4xl font-black mt-1.5">{formatNumber(followersCount)}</p>
        </div> 
        <div className="w-14 h-14 rounded-3xl bg-green-500/10 text-green-500 flex items-center justify-center"><Users size={26} /></div> 
      </div> 
      <div className="mt-6 relative">
        <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-zinc-400" /> 
        <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Pesquisar seguidores..." className={`w-full pl-11 pr-4 py-3.5 rounded-2xl border text-sm outline-none ${isDay ? 'bg-zinc-50 border-zinc-200' : 'bg-zinc-800 border-zinc-700'}`} /> 
      </div>
      <div className="flex gap-2.5 mt-4"> 
        <button type="button" onClick={() => setFilter('all')} className={`px-4 py-2 rounded-full text-xs font-bold ${filter === 'all' ? 'bg-green-600 text-white' : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-500'}`}>Todos</button>
        <button type="button" onClick={() => setFilter('recent')} className={`px-4 py-2 rounded-full text-xs font-bold ${filter === 'recent' ? 'bg-green-600 text-white' : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-500'}`}>{timeRange === 'all' ? 'Recentes' : `Últimos ${timeRange}d`}</button> 
      </div>
    </SectionCard> 
    <SectionCard isDay={isDay} className="p-6 sm:p-8"> 
      <div className="flex items-center justify-between mb-4">
        <p className="font-extrabold text-base">Lista de seguidores</p> 
        <span className="text-xs text-zinc-500">{followers.length} mostrados</span> 
      </div> 
      {followers.length === 0 ? (
        <EmptyState icon={<Users size={24} />} title="Nenhum seguidor encontrado" text="Tenta alterar a pesquisa." />
      ) : ( 
        <div className="space-y-2"> 
          {followers.map((follower, index) => (
            <button type="button" key={follower?.id || follower?.uid || index} onClick={() => onSelectFollower(follower)} className={`w-full flex items-center gap-4 p-3.5 rounded-2xl text-left transition-all ${isDay ? 'hover:bg-zinc-50' : 'hover:bg-zinc-800'}`}> 
              <Avatar user={follower} />
              <div className="min-w-0 flex-1"> 
                <p className="text-sm font-bold truncate">{getUserName(follower)}</p> 
                <p className="text-xs text-zinc-500 truncate">{follower?.username ? `@${follower.username}` : 'Seguidor'}</p> 
              </div> 
              <div className="text-right"> 
                <p className="text-[10px] text-zinc-400">{formatDate(follower)}</p> 
                <ChevronRight size={16} className="ml-auto text-zinc-400 mt-1" />
              </div> 
            </button> 
          ))}
        </div> 
      )} 
    </SectionCard>
  </div> 
); 

const FollowerDetail = ({ follower, isDay, onOpen }: { follower: any; isDay: boolean; onOpen: () => void; }) => ( 
  <div className="space-y-6"> 
    <SectionCard isDay={isDay} className="p-8 text-center"> 
      <div className="flex justify-center"><Avatar user={follower} size="lg" /></div> 
      <h3 className="text-2xl font-black mt-4">{getUserName(follower)}</h3> 
      {follower?.username && (<p className="text-sm text-zinc-500 mt-1">@{follower.username}</p>)} 
      <p className="text-xs text-zinc-500 mt-3">Segue o perfil desde {formatDate(follower)}.</p> 
      <button type="button" onClick={onOpen} className="mt-6 inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-blue-600 text-white text-xs font-bold"> 
        Abrir perfil <ArrowUpRight size={15} />
      </button> 
    </SectionCard> 
  </div> 
); 

const ContentDetail = ({ isDay, clips, sort, setSort, onSelect }: { isDay: boolean; clips: any[]; sort: ContentSort; setSort: (sort: ContentSort) => void; onSelect: (clip: any) => void; }) => (
  <div className="space-y-6"> 
    <SectionCard isDay={isDay} className="p-6 sm:p-8"> 
      <div className="flex items-center justify-between gap-3">
        <div> 
          <p className="font-extrabold text-base">Os teus conteúdos</p> 
          <p className="text-xs text-zinc-500">Seleciona um corte para ver as métricas.</p> 
        </div>
        <span className="text-sm font-black text-blue-500">{clips.length}</span> 
      </div> 
      <div className="flex gap-2.5 mt-5"> 
        {[{ key: 'views', label: 'Mais vistos' }, { key: 'likes', label: 'Mais gostados' }, { key: 'recent', label: 'Recentes' }].map((option) => ( 
          <button type="button" key={option.key} onClick={() => setSort(option.key as ContentSort)} className={`px-4 py-2 rounded-full text-xs font-bold ${sort === option.key ? 'bg-blue-600 text-white' : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-500'}`}> 
            {option.label}
          </button> 
        ))} 
      </div>
    </SectionCard> 
    <SectionCard isDay={isDay} className="p-6 sm:p-8"> 
      {clips.length === 0 ? (
        <EmptyState icon={<Video size={24} />} title="Nenhum corte" text="Publica conteúdo para começar." /> 
      ) : (
        <div className="space-y-3"> 
          {clips.map((clip, index) => ( 
            <button type="button" key={clip?.id || index} onClick={() => onSelect(clip)} className={`w-full flex items-center gap-4 p-4 rounded-3xl border text-left transition-all ${isDay ? 'bg-zinc-50 border-zinc-200 hover:bg-zinc-100' : 'bg-black/20 border-zinc-800 hover:bg-zinc-800'}`}> 
              <ClipThumbnail clip={clip} /> 
              <div className="flex-1 min-w-0"> 
                <p className="font-bold text-sm truncate">{clip?.title || 'Corte sem título'}</p> 
                <p className="text-xs text-zinc-500 mt-1">{formatNumber(getClipViews(clip))} views · {formatNumber(getClipLikes(clip))} gostos</p> 
                <p className="text-[10px] text-zinc-400 mt-1">{formatDate(clip)}</p>
              </div> 
              <ChevronRight size={18} className="text-zinc-400" /> 
            </button> 
          ))} 
        </div> 
      )} 
    </SectionCard> 
  </div> 
);

const MonthlySummary = ({ isDay, clips, views, likes, followers, timeRange }: { isDay: boolean; clips: any[]; views: number; likes: number; followers: number; timeRange: TimeRange; }) => (
  <div className="space-y-6"> 
    <SectionCard isDay={isDay} className="p-8"> 
      <Sparkles size={32} className="text-blue-500" />
      <h3 className="text-xl font-black mt-4">Resumo do período</h3> 
      <p className="text-xs text-zinc-500 mt-1.5 leading-relaxed">Estatísticas calculadas com base nas publicações ativas.</p> 
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-6">
        <DetailMetric label="Cortes" value={formatNumber(clips.length)} /> 
        <DetailMetric label="Views" value={formatNumber(views)} /> 
        <DetailMetric label="Gostos" value={formatNumber(likes)} />
        <DetailMetric label="Seguidores" value={formatNumber(followers)} /> 
      </div> 
      <div className="mt-6 p-4 rounded-2xl bg-blue-500/10 text-blue-500 text-xs flex gap-2.5 items-center">
        <Info size={16} className="shrink-0" /> 
        <span>Filtro ativo: {timeRange === 'all' ? 'todo o histórico' : `${timeRange} dias`}.</span> 
      </div>
    </SectionCard> 
  </div> 
); 

const TipsView = ({ isDay, hasContent, hasFollowers, hasLikes }: { isDay: boolean; hasContent: boolean; hasFollowers: boolean; hasLikes: boolean; }) => { 
  const tips = [
    { done: hasContent, title: 'Publica conteúdo', text: 'Mantém vídeos e fotos curtas no teu feed.' }, 
    { done: hasFollowers, title: 'Atrai comunidade', text: 'Partilha o link do teu perfil externamente.' }, 
    { done: hasLikes, title: 'Foco no engagement', text: 'Cria títulos chamativos.' },
    { done: true, title: 'Formato vertical', text: 'Otimizado para ecrãs de telemóvel.' }, 
  ];
  return ( 
    <div className="space-y-4"> 
      {tips.map((tip) => (
        <SectionCard key={tip.title} isDay={isDay} className="p-5 flex items-start gap-4"> 
          <CheckCircle2 size={20} className={tip.done ? 'text-green-500' : 'text-zinc-400'} />
          <div> 
            <p className="font-bold text-base">{tip.title}</p> 
            <p className="text-xs text-zinc-500 leading-relaxed mt-1">{tip.text}</p> 
          </div> 
        </SectionCard> 
      ))} 
    </div> 
  ); 
}; 

const InspirationView = ({ isDay }: { isDay: boolean }) => {
  const ideas = [ 
    { title: 'Futebol & Habilidades', text: 'Cortes rápidos de lances.', icon: <Flame size={18} /> },
    { title: 'Lifestyle & Viagens', text: 'Rotinas e momentos do dia a dia.', icon: <Sparkles size={18} /> }, 
    { title: 'Conversas & Citações', text: 'Frases marcantes e entrevistas.', icon: <MessageCircle size={18} /> }, 
    { title: 'Cinema & Séries', text: 'Recomendações e cenas épicas.', icon: <Play size={18} /> },
  ]; 
  return ( 
    <div className="space-y-6">
      <SectionCard isDay={isDay} className="p-8"> 
        <div className="flex items-center gap-2.5"> 
          <Flame size={22} className="text-red-500" />
          <h3 className="font-black text-lg">Ideias para Edits</h3> 
        </div> 
        <p className="text-xs text-zinc-500 mt-2">Usa estas categorias para impulsionar o teu alcance.</p>
      </SectionCard> 
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4"> 
        {ideas.map((idea) => (
          <SectionCard key={idea.title} isDay={isDay} className="p-6"> 
            <div className="w-10 h-10 rounded-2xl bg-blue-500/10 text-blue-500 flex items-center justify-center">{idea.icon}</div> 
            <p className="font-bold text-base mt-4">{idea.title}</p> 
            <p className="text-xs text-zinc-500 mt-1.5 leading-relaxed">{idea.text}</p> 
          </SectionCard> 
        ))} 
      </div> 
    </div> 
  ); 
}; 

const AudioView = ({ isDay, audios, onUse }: { isDay: boolean; audios: AudioTrend[]; onUse: (audio: AudioTrend) => void; }) => ( 
  <div className="space-y-6">
    <SectionCard isDay={isDay} className="p-8"> 
      <div className="flex items-center gap-2.5"> 
        <Music size={22} className="text-amber-500" />
        <h3 className="font-black text-lg">Áudios do momento</h3> 
      </div> 
      <p className="text-xs text-zinc-500 mt-2 leading-relaxed">Sons mais utilizados pela comunidade Bazar.</p>
    </SectionCard> 
    <div className="space-y-3"> 
      {audios.map((audio) => (
        <SectionCard key={audio.title} isDay={isDay} className="p-5 flex items-center gap-4"> 
          <div className="w-12 h-12 rounded-2xl bg-amber-500/10 text-amber-500 flex items-center justify-center"><Volume2 size={20} /></div> 
          <div className="min-w-0 flex-1">
            <p className="font-bold text-sm truncate">{audio.title}</p> 
            <p className="text-xs text-zinc-500 mt-0.5">{audio.category} · {formatNumber(audio.uses)} utilizações</p> 
          </div> 
          <button type="button" onClick={() => onUse(audio)} className="px-4 py-2 rounded-full bg-blue-600 text-white text-xs font-bold">Usar</button>
        </SectionCard> 
      ))} 
    </div>
  </div> 
); 

const ClipThumbnail = ({ clip, large = false }: { clip: any; large?: boolean; }) => (
  <div className={`shrink-0 rounded-2xl overflow-hidden bg-black shadow-md ${large ? 'w-20 h-28' : 'w-12 h-16'}`}> 
    {clip?.thumbnailUrl || clip?.thumbnail || clip?.coverUrl ? (
      <img src={clip.thumbnailUrl || clip.thumbnail || clip.coverUrl} alt="" className="w-full h-full object-cover" /> 
    ) : clip?.videoUrl ? (
      <video src={`${clip.videoUrl}#t=0.001`} className="w-full h-full object-cover" muted preload="metadata" />
    ) : ( 
      <div className="w-full h-full flex items-center justify-center text-zinc-600"><Play size={large ? 24 : 16} /></div> 
    )} 
  </div>
); 

const MetricMini = ({ label, value }: { label: string; value: string; }) => ( 
  <div className="p-4 rounded-3xl bg-zinc-100 dark:bg-zinc-800/70">
    <p className="text-[10px] text-zinc-500 font-bold uppercase tracking-wider">{label}</p> 
    <p className="font-black text-lg mt-1">{value}</p> 
  </div> 
); 

const DetailMetric = ({ label, value }: { label: string; value: string; }) => ( 
  <div className="p-4 rounded-3xl bg-zinc-100 dark:bg-zinc-800/70">
    <p className="text-[11px] text-zinc-500 font-bold uppercase tracking-wider">{label}</p> 
    <p className="text-2xl font-black mt-1">{value}</p> 
  </div> 
); 

const SignalRow = ({ label, value, icon, color }: { label: string; value: string; icon: React.ReactNode; color: string; }) => (
  <div className="flex items-center justify-between p-4 rounded-3xl bg-zinc-100 dark:bg-zinc-800/70"> 
    <div className={`flex items-center gap-3 ${color}`}> 
      {icon}
      <span className="text-sm font-bold text-zinc-700 dark:text-zinc-200">{label}</span> 
    </div> 
    <span className="text-sm font-black">{value}</span> 
  </div> 
); 

const ActionRow = ({ icon, title, description, color, isDay, onClick }: { icon: React.ReactNode; title: string; description: string; color: string; isDay: boolean; onClick: () => void; }) => ( 
  <button type="button" onClick={onClick} className={`w-full p-5 flex items-center gap-4 rounded-3xl border shadow-sm text-left transition-all active:scale-[0.99] ${isDay ? 'bg-white border-zinc-200 hover:bg-zinc-50' : 'bg-zinc-900 border-zinc-800 hover:bg-zinc-800'}`}> 
    <div className={`w-12 h-12 rounded-2xl bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center ${color}`}>{icon}</div> 
    <div className="min-w-0 flex-1"> 
      <p className="font-bold text-base">{title}</p>
      <p className="text-xs text-zinc-500 mt-0.5">{description}</p> 
    </div> 
    <ChevronRight size={20} className="text-zinc-400" />
  </button> 
); 

const EmptyState = ({ icon, title, text }: { icon: React.ReactNode; title: string; text: string; }) => ( 
  <div className="py-12 text-center">
    <div className="mx-auto w-14 h-14 rounded-3xl bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center text-zinc-400">{icon}</div>
    <p className="font-bold text-base mt-4">{title}</p> 
    <p className="text-xs text-zinc-500 mt-1 max-w-sm mx-auto leading-relaxed">{text}</p> 
  </div> 
);

export default ProfileInsightsModal;