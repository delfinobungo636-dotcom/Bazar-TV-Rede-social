// ============================================================================
// ProfileInsightsModal.tsx — Bazar TV Creator Studio & Insights (Real Data + Recharts)
// ============================================================================
import React, { useEffect, useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Cell,
} from 'recharts';
import {
  ArrowUpRight,
  Award,
  BarChart2,
  Bookmark,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Coins,
  Eye,
  FileText,
  Flame,
  Heart,
  Image as ImageIcon,
  ListFilter,
  MapPin,
  MessageCircle,
  Music,
  Play,
  RefreshCw,
  Search,
  Share2,
  Sparkles,
  TrendingUp,
  UserPlus,
  Users,
  Video,
} from 'lucide-react';
import { readAggregatedClipMetrics } from '../../../shared/services/scalableEngagementService';
import { useModalBackHandler } from '../../../shared/hook/useModalBackHandler';

type ClipMetricsSummary = Awaited<ReturnType<typeof readAggregatedClipMetrics>>;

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
  | 'main'
  | 'views_detail'
  | 'followers_detail'
  | 'content_detail'
  | 'monthly'
  | 'tips'
  | 'trending_audio';

type TimeRange = 7 | 15 | 30 | 90 | 'all';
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
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 ? n : 0;
};

const getClipViews = (clip: any, live?: ClipMetricsSummary): number => {
  const tracked = getNumber(clip?.viewedBy?.length) + getNumber(clip?.guestViewedBy?.length);
  const base = Math.max(tracked, getNumber(clip?.viewsCount));
  return Math.max(base, getNumber(live?.viewsCount));
};

const getClipLikes = (clip: any, live?: ClipMetricsSummary): number => {
  const base = Math.max(getNumber(clip?.likedBy?.length), getNumber(clip?.likesCount));
  return Math.max(base, getNumber(live?.likesCount));
};

const getClipComments = (clip: any, live?: ClipMetricsSummary): number => {
  const base = Math.max(getNumber(clip?.commentedBy?.length), getNumber(clip?.commentsCount));
  return Math.max(base, getNumber(live?.commentsCount));
};

const getClipSaves = (clip: any, live?: ClipMetricsSummary): number => {
  const base = Math.max(getNumber(clip?.savedBy?.length), getNumber(clip?.savesCount));
  return Math.max(base, getNumber(live?.savesCount));
};

const getClipShares = (clip: any, live?: ClipMetricsSummary): number => {
  const base = Math.max(getNumber(clip?.sharedBy?.length), getNumber(clip?.sharesCount));
  return Math.max(base, getNumber(live?.sharesCount));
};

const getClipFormat = (clip: any): 'video' | 'slides' | 'text' => {
  if (clip?.isTextPost || (!clip?.videoUrl && !(clip?.imageUrls?.length > 0))) return 'text';
  if (Array.isArray(clip?.imageUrls) && clip.imageUrls.length > 0 && !clip?.videoUrl) return 'slides';
  return 'video';
};

const getDate = (item: any): Date | null => {
  const raw = item?.publishedAt ?? item?.createdAt ?? item?.createdAtMs ?? item?.date ?? item?.timestamp ?? null;
  if (!raw) return null;
  if (typeof raw?.toDate === 'function') {
    const d = raw.toDate();
    return d instanceof Date && !Number.isNaN(d.getTime()) ? d : null;
  }
  const d = new Date(raw);
  return Number.isNaN(d.getTime()) ? null : d;
};

const isWithinRange = (item: any, range: TimeRange): boolean => {
  if (range === 'all') return true;
  const date = getDate(item);
  if (!date) return true;
  return date.getTime() >= Date.now() - range * 86_400_000;
};

const formatCompact = (value: number): string =>
  new Intl.NumberFormat('pt-PT', { notation: 'compact', maximumFractionDigits: 1 }).format(value);

const formatAOA = (value: number): string =>
  `${new Intl.NumberFormat('pt-PT', { maximumFractionDigits: 0 }).format(Math.round(value))} Kz`;

const formatDate = (value: any): string => {
  const d = getDate(value);
  if (!d) return 'Sem data';
  return new Intl.DateTimeFormat('pt-PT', { day: '2-digit', month: 'short', year: 'numeric' }).format(d);
};

const getUserName = (u: any): string =>
  u?.displayName || u?.name || u?.username || u?.userName || 'Membro';

const getUserAvatar = (u: any): string | null =>
  u?.photoURL || u?.profileImage || u?.avatarUrl || u?.avatar || null;

const clamp = (v: number, min: number, max: number) => Math.min(Math.max(v, min), max);

const SectionCard = ({
  children,
  isDay,
  className = '',
}: {
  children: React.ReactNode;
  isDay: boolean;
  className?: string;
}) => (
  <section
    className={`rounded-3xl border ${
      isDay ? 'bg-white border-zinc-200/90' : 'bg-[#111113] border-white/[0.08]'
    } ${className}`}
  >
    {children}
  </section>
);

const Avatar = ({ user, size = 'md' }: { user: any; size?: 'sm' | 'md' | 'lg' }) => {
  const sizes = { sm: 'w-9 h-9 text-xs', md: 'w-11 h-11 text-sm', lg: 'w-16 h-16 text-xl' };
  const avatar = getUserAvatar(user);
  return avatar ? (
    <img
      src={avatar}
      alt={getUserName(user)}
      referrerPolicy="no-referrer"
      className={`${sizes[size]} rounded-full object-cover bg-zinc-800 shrink-0`}
    />
  ) : (
    <div
      className={`${sizes[size]} rounded-full bg-red-600 text-white flex items-center justify-center font-black shrink-0`}
    >
      {getUserName(user).charAt(0).toUpperCase()}
    </div>
  );
};

export const ProfileInsightsModal: React.FC<ProfileInsightsModalProps> = ({
  isOpen,
  onClose,
  isDay,
  publishedClips,
  followersCount,
  totalLikesCount,
  followingCount = 0,
  followersList = [],
  onOpenProfile,
  onPlayClip,
  onUseAudio,
  onOpenAudio,
  onShareProfile,
}) => {
  const [activeSubView, setActiveSubView] = useState<InsightSubView>('main');
  const [timeRange, setTimeRange] = useState<TimeRange>(30);
  const [selectedClip, setSelectedClip] = useState<any | null>(null);
  const [selectedFollower, setSelectedFollower] = useState<any | null>(null);
  const [contentSort, setContentSort] = useState<ContentSort>('views');
  const [followerFilter, setFollowerFilter] = useState<FollowerFilter>('all');
  const [searchFollower, setSearchFollower] = useState('');
  const [notice, setNotice] = useState<string | null>(null);

  const [liveMetricsMap, setLiveMetricsMap] = useState<Record<string, ClipMetricsSummary>>({});
  const [syncingLive, setSyncingLive] = useState(false);

  const syncAggregatedMetrics = async () => {
    if (!publishedClips.length) return;
    setSyncingLive(true);
    try {
      const topIds = publishedClips
        .slice(0, 12)
        .map((c) => c?.id)
        .filter(Boolean);
      const results = await Promise.all(
        topIds.map((id) =>
          readAggregatedClipMetrics(id).catch(() => null)
        )
      );
      const next: Record<string, ClipMetricsSummary> = {};
      results.forEach((res) => {
        if (res) next[res.clipId] = res;
      });
      setLiveMetricsMap(next);
    } finally {
      setSyncingLive(false);
    }
  };

  useEffect(() => {
    if (!isOpen) return;
    void syncAggregatedMetrics();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, publishedClips.length]);

  const enrichedClips = useMemo(
    () =>
      publishedClips.map((clip) => {
        const live = liveMetricsMap[clip.id];
        return {
          ...clip,
          _views: getClipViews(clip, live),
          _likes: getClipLikes(clip, live),
          _comments: getClipComments(clip, live),
          _saves: getClipSaves(clip, live),
          _shares: getClipShares(clip, live),
          _format: getClipFormat(clip),
        };
      }),
    [publishedClips, liveMetricsMap]
  );

  const rangeClips = useMemo(
    () => enrichedClips.filter((clip) => isWithinRange(clip, timeRange)),
    [enrichedClips, timeRange]
  );

  const totals = useMemo(() => {
    const views = rangeClips.reduce((s, c) => s + c._views, 0);
    const uniqueViews = rangeClips.reduce((s, c) => {
      const unique = getNumber(c?.viewedBy?.length) + getNumber(c?.guestViewedBy?.length);
      return s + (unique > 0 ? unique : c._views);
    }, 0);
    const completions = rangeClips.reduce((s, c) => s + getNumber(c?.completionsCount), 0);
    const likes = Math.max(
      rangeClips.reduce((s, c) => s + c._likes, 0),
      timeRange === 'all' ? totalLikesCount : 0
    );
    const comments = rangeClips.reduce((s, c) => s + c._comments, 0);
    const saves = rangeClips.reduce((s, c) => s + c._saves, 0);
    const shares = rangeClips.reduce((s, c) => s + c._shares, 0);
    const totalInteractions = likes + comments + saves + shares;
    const engagementRate = views > 0 ? clamp((totalInteractions / views) * 100, 0, 100) : 0;
    const realRetentionRate =
      views > 0 && completions > 0 ? clamp((completions / views) * 100, 0, 100) : null;
    const avgViews = rangeClips.length > 0 ? Math.round(views / rangeClips.length) : 0;
    // Estimativa transparente em Kwanza (AOA): base por visualizações válidas + bónus por interações reais
    const estimatedAOA = views * 0.45 + totalInteractions * 0.85;
    return {
      views,
      uniqueViews,
      completions,
      realRetentionRate,
      likes,
      comments,
      saves,
      shares,
      totalInteractions,
      engagementRate,
      avgViews,
      estimatedAOA,
    };
  }, [rangeClips, timeRange, totalLikesCount]);

  // Série diária real (visualizações + gostos) para o AreaChart do Recharts
  const timeSeriesData = useMemo(() => {
    const daysCount = timeRange === 'all' ? 30 : timeRange;
    const dayMap = new Map<string, { views: number; likes: number; posts: number }>();

    for (let i = daysCount - 1; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const key = d.toISOString().split('T')[0];
      dayMap.set(key, { views: 0, likes: 0, posts: 0 });
    }

    rangeClips.forEach((clip) => {
      const created = getDate(clip);
      const createdKey = created ? created.toISOString().split('T')[0] : null;
      if (createdKey && dayMap.has(createdKey)) {
        const entry = dayMap.get(createdKey)!;
        entry.posts += 1;
        entry.likes += clip._likes;
      }

      if (clip.analytics?.viewsByDate && typeof clip.analytics.viewsByDate === 'object') {
        Object.entries(clip.analytics.viewsByDate).forEach(([dateStr, count]) => {
          if (dayMap.has(dateStr)) {
            dayMap.get(dateStr)!.views += getNumber(count);
          }
        });
      } else if (createdKey && dayMap.has(createdKey)) {
        dayMap.get(createdKey)!.views += clip._views;
      }
    });

    return Array.from(dayMap.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([iso, val]) => {
        const [, month, day] = iso.split('-');
        return {
          iso,
          dateLabel: `${day}/${month}`,
          views: val.views,
          likes: val.likes,
          posts: val.posts,
        };
      });
  }, [rangeClips, timeRange]);

  const periodDelta = useMemo(() => {
    if (timeSeriesData.length < 4) return null;
    const half = Math.floor(timeSeriesData.length / 2);
    const firstHalf = timeSeriesData.slice(0, half).reduce((s, d) => s + d.views, 0);
    const secondHalf = timeSeriesData.slice(half).reduce((s, d) => s + d.views, 0);
    if (firstHalf === 0 && secondHalf === 0) return 0;
    if (firstHalf === 0) return 100;
    return Math.round(((secondHalf - firstHalf) / firstHalf) * 100);
  }, [timeSeriesData]);

  // Desempenho real por formato (Vídeo vs Slides/Fotos vs Texto)
  const formatBreakdown = useMemo(() => {
    const groups = {
      video: { key: 'video', name: 'Vídeos', count: 0, views: 0, likes: 0, color: '#ef4444' },
      slides: { key: 'slides', name: 'Slides & Fotos', count: 0, views: 0, likes: 0, color: '#f97316' },
      text: { key: 'text', name: 'Texto', count: 0, views: 0, likes: 0, color: '#3b82f6' },
    };
    rangeClips.forEach((c) => {
      const fmt: 'video' | 'slides' | 'text' = c._format || 'video';
      const bucket = groups[fmt];
      bucket.count += 1;
      bucket.views += c._views;
      bucket.likes += c._likes;
    });
    return Object.values(groups).map((g) => ({
      ...g,
      avgViews: g.count > 0 ? Math.round(g.views / g.count) : 0,
    }));
  }, [rangeClips]);

  // Distribuição real por Província de Angola
  const provinceBreakdown = useMemo(() => {
    const map = new Map<string, { province: string; views: number; clips: number }>();
    rangeClips.forEach((c) => {
      const label = (c.province || 'Luanda').trim();
      const cur = map.get(label) || { province: label, views: 0, clips: 0 };
      cur.views += c._views;
      cur.clips += 1;
      map.set(label, cur);
    });
    const arr = Array.from(map.values()).sort((a, b) => b.views - a.views || b.clips - a.clips);
    const total = arr.reduce((s, x) => s + (x.views || x.clips), 0) || 1;
    return arr.slice(0, 6).map((item) => ({
      ...item,
      share: Math.round(((item.views || item.clips) / total) * 100),
    }));
  }, [rangeClips]);

  const sortedClips = useMemo(() => {
    const list = [...rangeClips];
    if (contentSort === 'likes') return list.sort((a, b) => b._likes - a._likes);
    if (contentSort === 'recent') {
      return list.sort((a, b) => (getDate(b)?.getTime() || 0) - (getDate(a)?.getTime() || 0));
    }
    return list.sort((a, b) => b._views - a._views);
  }, [rangeClips, contentSort]);

  const bestClip = useMemo(() => {
    if (!enrichedClips.length) return null;
    return [...enrichedClips].sort((a, b) => b._views - a._views)[0];
  }, [enrichedClips]);

  const rangeFollowers = useMemo(
    () => followersList.filter((f) => isWithinRange(f, timeRange)).length,
    [followersList, timeRange]
  );

  const filteredFollowers = useMemo(() => {
    const q = searchFollower.trim().toLowerCase();
    return followersList
      .filter((f) => {
        if (followerFilter === 'recent' && !isWithinRange(f, timeRange)) return false;
        if (!q) return true;
        return [f?.displayName, f?.name, f?.username, f?.userName]
          .filter(Boolean)
          .join(' ')
          .toLowerCase()
          .includes(q);
      })
      .slice(0, 100);
  }, [followersList, followerFilter, searchFollower, timeRange]);

  const audioTrends = useMemo(() => {
    const audioMap = new Map<string, AudioTrend>();
    enrichedClips.forEach((clip) => {
      const url = clip?.audioTrackUrl || clip?.audioUrl;
      if (!url) return;
      const title = clip?.audioTitle || clip?.audioName || clip?.title || 'Som Original Bazar';
      const cur = audioMap.get(url) || {
        title,
        uses: 0,
        category: clip?.audioArtist || 'Comunidade',
        url,
        artist: clip?.audioArtist || clip?.publisherName || 'Criador Bazar',
        coverUrl: clip?.imageUrls?.[0] || clip?.publisherAvatar,
      };
      cur.uses += 1;
      audioMap.set(url, cur);
    });
    return [...audioMap.values()].sort((a, b) => b.uses - a.uses).slice(0, 8);
  }, [enrichedClips]);

  const goTo = (view: InsightSubView) => {
    setSelectedClip(null);
    setSelectedFollower(null);
    setActiveSubView(view);
  };

  const goBack = () => {
    if (selectedClip) return setSelectedClip(null);
    if (selectedFollower) return setSelectedFollower(null);
    if (activeSubView !== 'main') return setActiveSubView('main');
    onClose();
  };

  useModalBackHandler(isOpen, goBack, 'profile-insights-studio');

  const showNotice = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice(null), 2600);
  };

  const handleShare = () => {
    if (onShareProfile) return onShareProfile();
    showNotice('Link do perfil pronto para partilha.');
  };

  if (!isOpen) return null;

  const muted = isDay ? 'text-zinc-500' : 'text-zinc-400';
  const gridStroke = isDay ? '#e4e4e7' : '#27272a';
  const axisColor = isDay ? '#71717a' : '#a1a1aa';

  const headerTitle = selectedClip
    ? 'Análise da publicação'
    : selectedFollower
    ? 'Seguidor'
    : {
        main: 'Bazar Studio Insights',
        views_detail: 'Alcance & Visualizações',
        followers_detail: 'Audiência & Seguidores',
        content_detail: 'Todos os Conteúdos',
        monthly: 'Resumo do Período',
        tips: 'Guia de Crescimento',
        trending_audio: 'Áudios Usados',
      }[activeSubView];

  return (
    <div
      className={`fixed inset-0 z-[600] h-[100dvh] flex flex-col overflow-hidden ${
        isDay ? 'bg-[#f6f7f9] text-zinc-950' : 'bg-[#09090b] text-white'
      }`}
      role="dialog"
      aria-modal="true"
      aria-label="Painel de Insights do Criador"
    >
      {/* HEADER */}
      <header
        className={`shrink-0 border-b ${
          isDay ? 'bg-white/95 border-zinc-200' : 'bg-[#0c0c0e]/95 border-white/[0.08]'
        } backdrop-blur-xl`}
        style={{ paddingTop: 'max(env(safe-area-inset-top), 12px)' }}
      >
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={goBack}
              aria-label="Voltar"
              className={`min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center transition ${
                isDay ? 'bg-zinc-100 hover:bg-zinc-200' : 'bg-white/[0.06] hover:bg-white/10'
              }`}
            >
              <ChevronLeft size={22} />
            </button>
            <div className="min-w-0">
              <h2 className="text-lg sm:text-xl font-black tracking-tight truncate">{headerTitle}</h2>
              <p className={`text-xs ${muted} truncate`}>
                Dados reais · {publishedClips.length} publicações · {formatCompact(followersCount)} seguidores
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void syncAggregatedMetrics()}
              disabled={syncingLive}
              title="Atualizar métricas"
              className={`min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center transition ${
                isDay ? 'bg-zinc-100 hover:bg-zinc-200' : 'bg-white/[0.06] hover:bg-white/10'
              }`}
            >
              <RefreshCw size={18} className={syncingLive ? 'animate-spin text-red-500' : ''} />
            </button>
            <button
              type="button"
              onClick={handleShare}
              aria-label="Partilhar perfil"
              className="min-w-[44px] min-h-[44px] rounded-full bg-red-600 hover:bg-red-700 text-white flex items-center justify-center transition active:scale-95"
            >
              <Share2 size={18} />
            </button>
          </div>
        </div>
      </header>

      {/* BODY */}
      <main
        className="flex-1 overflow-y-auto"
        style={{ paddingBottom: 'max(env(safe-area-inset-bottom), 28px)' }}
      >
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-5 sm:py-7 space-y-6">
          {selectedClip && (
            <ClipDetail
              clip={selectedClip}
              isDay={isDay}
              onPlay={() => {
                if (onPlayClip) onPlayClip(selectedClip);
                else showNotice('A abrir publicação...');
              }}
            />
          )}

          {selectedFollower && (
            <FollowerDetail
              follower={selectedFollower}
              isDay={isDay}
              onOpen={() => {
                if (onOpenProfile) onOpenProfile(selectedFollower);
                else showNotice('A abrir perfil...');
              }}
            />
          )}

          {!selectedClip && !selectedFollower && activeSubView === 'main' && (
            <>
              {/* BARRA DE PERÍODO */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="text-base font-black tracking-tight">Desempenho em Tempo Real</h3>
                  <p className={`text-xs ${muted}`}>
                    {timeRange === 'all'
                      ? 'Histórico completo do canal'
                      : `Últimos ${timeRange} dias · sincronizado com Firestore`}
                  </p>
                </div>

                <div
                  className={`inline-flex items-center p-1 rounded-2xl border self-start sm:self-auto ${
                    isDay ? 'bg-white border-zinc-200' : 'bg-[#111113] border-white/[0.08]'
                  }`}
                >
                  {([7, 15, 30, 90, 'all'] as TimeRange[]).map((days) => (
                    <button
                      type="button"
                      key={String(days)}
                      onClick={() => setTimeRange(days)}
                      className={`px-3 py-2 rounded-xl text-xs font-bold transition min-h-[36px] ${
                        timeRange === days
                          ? 'bg-red-600 text-white shadow-sm'
                          : `${muted} hover:text-current`
                      }`}
                    >
                      {days === 'all' ? 'Tudo' : `${days}d`}
                    </button>
                  ))}
                </div>
              </div>

              {/* KPI DECK DESLIZÁVEL NO MOBILE + GRELHA NO DESKTOP */}
              <div className="flex overflow-x-auto snap-x snap-mandatory gap-3 pb-1 -mx-4 px-4 sm:mx-0 sm:px-0 sm:grid sm:grid-cols-2 lg:grid-cols-4 sm:gap-4 no-scrollbar">
                <div className="min-w-[78vw] sm:min-w-0 snap-start">
                  <KpiTile
                    isDay={isDay}
                    label="Visualizações"
                    value={formatCompact(totals.views)}
                    sub={`${formatCompact(totals.uniqueViews)} únicas · ${formatCompact(totals.avgViews)}/post`}
                    icon={<Eye size={18} />}
                    accent="bg-red-500/12 text-red-500"
                    delta={periodDelta}
                    onClick={() => goTo('views_detail')}
                  />
                </div>
                <div className="min-w-[78vw] sm:min-w-0 snap-start">
                  <KpiTile
                    isDay={isDay}
                    label="Interações & Retenção"
                    value={formatCompact(totals.totalInteractions)}
                    sub={
                      totals.realRetentionRate !== null
                        ? `${totals.engagementRate.toFixed(1)}% engaj. · ${totals.realRetentionRate.toFixed(0)}% retenção`
                        : `${totals.engagementRate.toFixed(1)}% taxa de engajamento`
                    }
                    icon={<Heart size={18} />}
                    accent="bg-rose-500/12 text-rose-500"
                    onClick={() => goTo('content_detail')}
                  />
                </div>
                <div className="min-w-[78vw] sm:min-w-0 snap-start">
                  <KpiTile
                    isDay={isDay}
                    label="Seguidores"
                    value={formatCompact(followersCount)}
                    sub={`A seguir ${formatCompact(followingCount)}`}
                    icon={<Users size={18} />}
                    accent="bg-emerald-500/12 text-emerald-500"
                    onClick={() => goTo('followers_detail')}
                  />
                </div>
                <div className="min-w-[78vw] sm:min-w-0 snap-start">
                  <KpiTile
                    isDay={isDay}
                    label="Estimativa Kwanza"
                    value={formatAOA(totals.estimatedAOA)}
                    sub="Baseado em alcance real"
                    icon={<Coins size={18} />}
                    accent="bg-amber-500/12 text-amber-500"
                    onClick={() => goTo('monthly')}
                  />
                </div>
              </div>

              {/* GRÁFICO PRINCIPAL: CURVA DE VISUALIZAÇÕES & GOSTOS (RECHARTS) */}
              <SectionCard isDay={isDay} className="p-5 sm:p-6">
                <div className="flex flex-wrap items-start justify-between gap-4 mb-5">
                  <div>
                    <p className="text-base font-black tracking-tight">Alcance Diário & Engajamento</p>
                    <p className={`text-xs ${muted} mt-0.5`}>
                      Visualizações reais e gostos acumulados por dia
                    </p>
                  </div>
                  <div className="flex items-center gap-4 text-xs font-bold">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-full bg-red-500" />
                      Visualizações
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
                      Gostos
                    </span>
                  </div>
                </div>

                {totals.views === 0 && totals.likes === 0 ? (
                  <EmptyState
                    icon={<TrendingUp size={24} />}
                    title="Ainda sem atividade neste período"
                    text="Publica um vídeo, slide ou texto para acompanhar a curva diária aqui."
                  />
                ) : (
                  <div className="h-64 sm:h-72 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={timeSeriesData} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                        <defs>
                          <linearGradient id="bazarViewsGrad" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#ef4444" stopOpacity={0.38} />
                            <stop offset="95%" stopColor="#ef4444" stopOpacity={0.0} />
                          </linearGradient>
                          <linearGradient id="bazarLikesGrad" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.28} />
                            <stop offset="95%" stopColor="#f59e0b" stopOpacity={0.0} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                        <XAxis
                          dataKey="dateLabel"
                          tick={{ fill: axisColor, fontSize: 11 }}
                          axisLine={false}
                          tickLine={false}
                          minTickGap={24}
                        />
                        <YAxis
                          tick={{ fill: axisColor, fontSize: 11 }}
                          axisLine={false}
                          tickLine={false}
                          allowDecimals={false}
                        />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: isDay ? '#ffffff' : '#18181b',
                            border: `1px solid ${isDay ? '#e4e4e7' : '#27272a'}`,
                            borderRadius: '16px',
                            fontSize: '12px',
                            color: isDay ? '#09090b' : '#ffffff',
                          }}
                          formatter={(value: any, name: any) => [
                            formatCompact(Number(value) || 0),
                            name === 'views' ? 'Visualizações' : 'Gostos',
                          ]}
                          labelFormatter={(label) => `Dia ${label}`}
                        />
                        <Area
                          type="monotone"
                          dataKey="views"
                          stroke="#ef4444"
                          strokeWidth={2.5}
                          fill="url(#bazarViewsGrad)"
                          activeDot={{ r: 5, fill: '#ef4444', stroke: '#fff', strokeWidth: 2 }}
                        />
                        <Area
                          type="monotone"
                          dataKey="likes"
                          stroke="#f59e0b"
                          strokeWidth={2}
                          fill="url(#bazarLikesGrad)"
                          activeDot={{ r: 4, fill: '#f59e0b', stroke: '#fff', strokeWidth: 2 }}
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                )}

                <div
                  className={`mt-4 pt-4 border-t ${
                    isDay ? 'border-zinc-100' : 'border-white/[0.06]'
                  } grid grid-cols-3 gap-2 text-xs font-bold tabular-nums`}
                >
                  <div>
                    <span className={muted}>Pico diário: </span>
                    <span>
                      {formatCompact(Math.max(...timeSeriesData.map((d) => d.views), 0))}
                    </span>
                  </div>
                  <div className="text-center">
                    <span className={muted}>Posts: </span>
                    <span>{rangeClips.length}</span>
                  </div>
                  <div className="text-right">
                    <span className={muted}>Retenção média: </span>
                    <span className="text-red-500">{totals.engagementRate.toFixed(1)}%</span>
                  </div>
                </div>
              </SectionCard>

              {/* SEGUNDA LINHA: DESEMPENHO POR FORMATO + ALCANCE POR PROVÍNCIA */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
                {/* BAR CHART: FORMATOS */}
                <SectionCard isDay={isDay} className="p-5 sm:p-6">
                  <div className="flex items-center justify-between mb-4">
                    <div>
                      <p className="text-base font-black tracking-tight">Desempenho por Formato</p>
                      <p className={`text-xs ${muted}`}>
                        Média de visualizações em Vídeos, Slides e Texto
                      </p>
                    </div>
                    <BarChart2 size={18} className="text-red-500" />
                  </div>

                  <div className="h-52 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={formatBreakdown}
                        margin={{ top: 8, right: 8, left: -20, bottom: 0 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                        <XAxis
                          dataKey="name"
                          tick={{ fill: axisColor, fontSize: 11 }}
                          axisLine={false}
                          tickLine={false}
                        />
                        <YAxis
                          tick={{ fill: axisColor, fontSize: 11 }}
                          axisLine={false}
                          tickLine={false}
                          allowDecimals={false}
                        />
                        <Tooltip
                          cursor={{ fill: isDay ? 'rgba(0,0,0,0.04)' : 'rgba(255,255,255,0.04)' }}
                          contentStyle={{
                            backgroundColor: isDay ? '#ffffff' : '#18181b',
                            border: `1px solid ${isDay ? '#e4e4e7' : '#27272a'}`,
                            borderRadius: '14px',
                            fontSize: '12px',
                          }}
                          formatter={(val: any) => [`${formatCompact(Number(val) || 0)} views médias`, 'Alcance']}
                        />
                        <Bar dataKey="avgViews" radius={[10, 10, 0, 0]} maxBarSize={48}>
                          {formatBreakdown.map((entry) => (
                            <Cell key={entry.key} fill={entry.color} />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>

                  <div className="grid grid-cols-3 gap-2 mt-4">
                    {formatBreakdown.map((item) => (
                      <div
                        key={item.key}
                        className={`rounded-2xl p-3 ${
                          isDay ? 'bg-zinc-50' : 'bg-white/[0.04]'
                        }`}
                      >
                        <p className={`text-[11px] font-bold ${muted}`}>{item.name}</p>
                        <p className="text-base font-black tabular-nums mt-0.5">{item.count}</p>
                        <p className={`text-[11px] tabular-nums ${muted}`}>
                          {formatCompact(item.views)} views
                        </p>
                      </div>
                    ))}
                  </div>
                </SectionCard>

                {/* ALCANCE POR PROVÍNCIA (ANGOLA) + FUNIL DE INTERAÇÃO */}
                <div className="space-y-4 sm:space-y-6">
                  <SectionCard isDay={isDay} className="p-5 sm:p-6">
                    <div className="flex items-center justify-between mb-4">
                      <div>
                        <p className="text-base font-black tracking-tight">Alcance por Província</p>
                        <p className={`text-xs ${muted}`}>
                          Onde as tuas publicações geram mais tráfego em Angola
                        </p>
                      </div>
                      <MapPin size={18} className="text-red-500" />
                    </div>

                    {provinceBreakdown.length === 0 ? (
                      <p className={`text-xs ${muted} py-4`}>
                        Publica conteúdos com localização para ver o mapa de alcance provincial.
                      </p>
                    ) : (
                      <div className="space-y-3">
                        {provinceBreakdown.map((row) => (
                          <div key={row.province}>
                            <div className="flex items-center justify-between text-xs font-bold mb-1">
                              <span>{row.province}</span>
                              <span className="tabular-nums">
                                {formatCompact(row.views)} views · {row.share}%
                              </span>
                            </div>
                            <div
                              className={`h-2 rounded-full overflow-hidden ${
                                isDay ? 'bg-zinc-100' : 'bg-white/[0.07]'
                              }`}
                            >
                              <div
                                className="h-full rounded-full bg-gradient-to-r from-red-600 to-orange-500"
                                style={{ width: `${Math.max(row.share, 6)}%` }}
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </SectionCard>

                  <SectionCard isDay={isDay} className="p-5 sm:p-6">
                    <p className="text-base font-black tracking-tight mb-3">Funil de Interações</p>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                      <FunnelChip
                        isDay={isDay}
                        icon={<Heart size={15} className="text-red-500" />}
                        label="Gostos"
                        value={formatCompact(totals.likes)}
                      />
                      <FunnelChip
                        isDay={isDay}
                        icon={<MessageCircle size={15} className="text-blue-500" />}
                        label="Comentários"
                        value={formatCompact(totals.comments)}
                      />
                      <FunnelChip
                        isDay={isDay}
                        icon={<Bookmark size={15} className="text-amber-500" />}
                        label="Guardados"
                        value={formatCompact(totals.saves)}
                      />
                      <FunnelChip
                        isDay={isDay}
                        icon={<Share2 size={15} className="text-emerald-500" />}
                        label="Partilhas"
                        value={formatCompact(totals.shares)}
                      />
                    </div>
                  </SectionCard>
                </div>
              </div>

              {/* MELHOR PUBLICAÇÃO + ATALHOS DE EXPLORAÇÃO */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
                <SectionCard isDay={isDay} className="p-5 sm:p-6">
                  <div className="flex items-center justify-between mb-4">
                    <div>
                      <p className="text-base font-black tracking-tight">Destaque do Canal</p>
                      <p className={`text-xs ${muted}`}>Publicação com maior alcance real</p>
                    </div>
                    <Flame size={19} className="text-orange-500" />
                  </div>
                  {bestClip ? (
                    <button
                      type="button"
                      onClick={() => setSelectedClip(bestClip)}
                      className={`w-full flex items-center gap-4 p-3.5 rounded-2xl border text-left transition ${
                        isDay
                          ? 'bg-zinc-50 border-zinc-200 hover:bg-zinc-100'
                          : 'bg-white/[0.03] border-white/[0.08] hover:bg-white/[0.07]'
                      }`}
                    >
                      <ClipThumbnail clip={bestClip} large />
                      <div className="min-w-0 flex-1">
                        <p className="font-black text-sm sm:text-base truncate">
                          {bestClip.title || 'Publicação sem título'}
                        </p>
                        <p className={`text-xs ${muted} mt-1 tabular-nums`}>
                          {formatCompact(bestClip._views)} views · {formatCompact(bestClip._likes)} gostos ·{' '}
                          {formatCompact(bestClip._comments)} comentários
                        </p>
                        <p className={`text-[11px] ${muted} mt-1`}>{formatDate(bestClip)}</p>
                      </div>
                      <ChevronRight size={18} className="text-zinc-400 shrink-0" />
                    </button>
                  ) : (
                    <EmptyState
                      icon={<Video size={24} />}
                      title="Ainda sem publicações"
                      text="Usa o botão + no feed para criar o teu primeiro vídeo, foto ou slide."
                    />
                  )}
                </SectionCard>

                <SectionCard isDay={isDay} className="p-5 sm:p-6">
                  <p className="text-base font-black tracking-tight mb-3">Explorar Relatórios</p>
                  <div className="space-y-2">
                    <ActionRow
                      icon={<Eye size={18} />}
                      title="Ranking por Visualizações"
                      description="Compara o alcance entre todas as publicações"
                      color="text-red-500"
                      isDay={isDay}
                      onClick={() => goTo('views_detail')}
                    />
                    <ActionRow
                      icon={<UserPlus size={18} />}
                      title="Audiência & Seguidores"
                      description="Pesquisa e abre perfis de quem te segue"
                      color="text-emerald-500"
                      isDay={isDay}
                      onClick={() => goTo('followers_detail')}
                    />
                    <ActionRow
                      icon={<Video size={18} />}
                      title="Biblioteca de Conteúdos"
                      description="Ordena por mais vistos, mais gostados ou recentes"
                      color="text-blue-500"
                      isDay={isDay}
                      onClick={() => goTo('content_detail')}
                    />
                    <ActionRow
                      icon={<Music size={18} />}
                      title="Áudios das Publicações"
                      description="Sons mais usados nos teus vídeos e slides"
                      color="text-amber-500"
                      isDay={isDay}
                      onClick={() => goTo('trending_audio')}
                    />
                    <ActionRow
                      icon={<Award size={18} />}
                      title="Recomendações do Criador"
                      description="Passos práticos com base nos teus dados"
                      color="text-purple-500"
                      isDay={isDay}
                      onClick={() => goTo('tips')}
                    />
                  </div>
                </SectionCard>
              </div>
            </>
          )}

          {!selectedClip && !selectedFollower && activeSubView === 'views_detail' && (
            <ViewsDetail
              isDay={isDay}
              clips={rangeClips}
              totalViews={totals.views}
              totalLikes={totals.likes}
              timeRange={timeRange}
              onSelectClip={setSelectedClip}
            />
          )}

          {!selectedClip && !selectedFollower && activeSubView === 'followers_detail' && (
            <FollowersDetail
              isDay={isDay}
              followersCount={followersCount}
              followers={filteredFollowers}
              search={searchFollower}
              setSearch={setSearchFollower}
              filter={followerFilter}
              setFilter={setFollowerFilter}
              timeRange={timeRange}
              onSelectFollower={setSelectedFollower}
            />
          )}

          {!selectedClip && !selectedFollower && activeSubView === 'content_detail' && (
            <ContentDetail
              isDay={isDay}
              clips={sortedClips}
              sort={contentSort}
              setSort={setContentSort}
              onSelect={setSelectedClip}
            />
          )}

          {!selectedClip && !selectedFollower && activeSubView === 'monthly' && (
            <MonthlySummary
              isDay={isDay}
              clips={rangeClips}
              views={totals.views}
              likes={totals.likes}
              comments={totals.comments}
              saves={totals.saves}
              estimatedAOA={totals.estimatedAOA}
              followers={rangeFollowers}
              timeRange={timeRange}
            />
          )}

          {!selectedClip && !selectedFollower && activeSubView === 'tips' && (
            <TipsView
              isDay={isDay}
              hasContent={enrichedClips.length > 0}
              hasSlides={enrichedClips.some((c) => c._format === 'slides')}
              hasFollowers={followersCount > 0}
              engagementRate={totals.engagementRate}
            />
          )}

          {!selectedClip && !selectedFollower && activeSubView === 'trending_audio' && (
            <AudioView
              isDay={isDay}
              audios={audioTrends}
              onUse={(audio) => {
                if (onOpenAudio) {
                  onOpenAudio({
                    title: audio.title,
                    artist: audio.artist,
                    url: audio.url,
                    coverUrl: audio.coverUrl,
                  });
                } else if (onUseAudio) {
                  onUseAudio(audio);
                } else {
                  showNotice(`Áudio "${audio.title}" selecionado.`);
                }
              }}
            />
          )}
        </div>
      </main>

      {notice && (
        <div
          className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[700] max-w-[90vw] px-5 py-3 rounded-2xl bg-zinc-950 text-white text-xs font-bold shadow-2xl border border-white/10"
          role="status"
        >
          {notice}
        </div>
      )}
    </div>
  );
};

// ============================================================================
// SUB-COMPONENTES
// ============================================================================

const KpiTile = ({
  isDay,
  label,
  value,
  sub,
  icon,
  accent,
  delta,
  onClick,
}: {
  isDay: boolean;
  label: string;
  value: string;
  sub: string;
  icon: React.ReactNode;
  accent: string;
  delta?: number | null;
  onClick?: () => void;
}) => (
  <button
    type="button"
    onClick={onClick}
    className={`text-left p-4 rounded-3xl border transition active:scale-[0.99] ${
      isDay
        ? 'bg-white border-zinc-200/90 hover:border-zinc-300'
        : 'bg-[#111113] border-white/[0.08] hover:border-white/20'
    }`}
  >
    <div className="flex items-center justify-between gap-2">
      <div className={`w-9 h-9 rounded-2xl flex items-center justify-center ${accent}`}>{icon}</div>
      {typeof delta === 'number' && delta !== 0 && (
        <span
          className={`text-[11px] font-black tabular-nums ${
            delta > 0 ? 'text-emerald-500' : 'text-red-500'
          }`}
        >
          {delta > 0 ? `+${delta}%` : `${delta}%`}
        </span>
      )}
    </div>
    <p className={`text-[11px] font-bold uppercase tracking-wider mt-3 ${isDay ? 'text-zinc-500' : 'text-zinc-400'}`}>
      {label}
    </p>
    <p className="text-xl sm:text-2xl font-black tabular-nums mt-0.5 truncate">{value}</p>
    <p className={`text-[11px] mt-1 truncate ${isDay ? 'text-zinc-500' : 'text-zinc-400'}`}>{sub}</p>
  </button>
);

const FunnelChip = ({
  isDay,
  icon,
  label,
  value,
}: {
  isDay: boolean;
  icon: React.ReactNode;
  label: string;
  value: string;
}) => (
  <div className={`rounded-2xl p-3 ${isDay ? 'bg-zinc-50' : 'bg-white/[0.04]'}`}>
    <div className="flex items-center gap-1.5">
      {icon}
      <span className={`text-[11px] font-bold ${isDay ? 'text-zinc-500' : 'text-zinc-400'}`}>{label}</span>
    </div>
    <p className="text-lg font-black tabular-nums mt-1">{value}</p>
  </div>
);

const ClipDetail = ({ clip, isDay, onPlay }: { clip: any; isDay: boolean; onPlay: () => void }) => {
  const views = clip._views ?? getClipViews(clip);
  const likes = clip._likes ?? getClipLikes(clip);
  const comments = clip._comments ?? getClipComments(clip);
  const saves = clip._saves ?? getClipSaves(clip);
  const shares = clip._shares ?? getClipShares(clip);
  const likeRate = views > 0 ? (likes / views) * 100 : 0;

  const chartData = [
    { name: 'Gostos', total: likes, color: '#ef4444' },
    { name: 'Comentários', total: comments, color: '#3b82f6' },
    { name: 'Guardados', total: saves, color: '#f59e0b' },
    { name: 'Partilhas', total: shares, color: '#10b981' },
  ];

  return (
    <div className="space-y-5">
      <SectionCard isDay={isDay} className="p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row gap-5">
          <ClipThumbnail clip={clip} large />
          <div className="min-w-0 flex-1">
            <p className="text-lg sm:text-xl font-black truncate">
              {clip?.title || 'Publicação sem título'}
            </p>
            <p className={`text-xs mt-1 ${isDay ? 'text-zinc-500' : 'text-zinc-400'}`}>
              {formatDate(clip)} · {clip?.province || 'Angola'}
            </p>
            <button
              type="button"
              onClick={onPlay}
              className="mt-4 inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] rounded-2xl bg-red-600 text-white text-xs font-black hover:bg-red-700 transition"
            >
              <Play size={15} fill="currentColor" /> Abrir publicação
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-6">
          <DetailMetric isDay={isDay} label="Visualizações" value={formatCompact(views)} />
          <DetailMetric isDay={isDay} label="Gostos" value={formatCompact(likes)} />
          <DetailMetric isDay={isDay} label="Taxa de gostos" value={`${likeRate.toFixed(1)}%`} />
          <DetailMetric isDay={isDay} label="Receita est." value={formatAOA(views * 0.45 + likes * 0.85)} />
        </div>
      </SectionCard>

      <SectionCard isDay={isDay} className="p-5 sm:p-6">
        <p className="text-base font-black mb-4">Distribuição de Interações</p>
        <div className="h-52 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={isDay ? '#e4e4e7' : '#27272a'} vertical={false} />
              <XAxis dataKey="name" tick={{ fill: isDay ? '#71717a' : '#a1a1aa', fontSize: 11 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fill: isDay ? '#71717a' : '#a1a1aa', fontSize: 11 }} axisLine={false} tickLine={false} allowDecimals={false} />
              <Tooltip
                contentStyle={{
                  backgroundColor: isDay ? '#ffffff' : '#18181b',
                  border: `1px solid ${isDay ? '#e4e4e7' : '#27272a'}`,
                  borderRadius: '14px',
                  fontSize: '12px',
                }}
              />
              <Bar dataKey="total" radius={[10, 10, 0, 0]} maxBarSize={52}>
                {chartData.map((c) => (
                  <Cell key={c.name} fill={c.color} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </SectionCard>
    </div>
  );
};

const ViewsDetail = ({
  isDay,
  clips,
  totalViews,
  totalLikes,
  timeRange,
  onSelectClip,
}: {
  isDay: boolean;
  clips: any[];
  totalViews: number;
  totalLikes: number;
  timeRange: TimeRange;
  onSelectClip: (clip: any) => void;
}) => {
  const ordered = useMemo(() => [...clips].sort((a, b) => b._views - a._views), [clips]);
  const maxViews = useMemo(() => Math.max(...ordered.map((c) => c._views), 1), [ordered]);

  return (
    <div className="space-y-5">
      <SectionCard isDay={isDay} className="p-5 sm:p-6">
        <p className="text-xs font-bold uppercase tracking-wider text-zinc-500">Visualizações no período</p>
        <p className="text-4xl font-black tabular-nums mt-1">{formatCompact(totalViews)}</p>
        <p className="text-xs text-zinc-500 mt-1">
          {timeRange === 'all' ? 'Todos os registos' : `Últimos ${timeRange} dias`}
        </p>
        <div className="grid grid-cols-2 gap-3 mt-5">
          <DetailMetric isDay={isDay} label="Gostos" value={formatCompact(totalLikes)} />
          <DetailMetric
            isDay={isDay}
            label="Média por post"
            value={formatCompact(clips.length ? Math.round(totalViews / clips.length) : 0)}
          />
        </div>
      </SectionCard>

      <SectionCard isDay={isDay} className="p-5 sm:p-6">
        <div className="flex items-center justify-between mb-4">
          <p className="font-black text-base">Ranking por Alcance</p>
          <ListFilter size={18} className="text-zinc-500" />
        </div>
        {ordered.length === 0 ? (
          <EmptyState icon={<Eye size={24} />} title="Sem visualizações" text="Publica conteúdo para ver o ranking." />
        ) : (
          <div className="space-y-3.5">
            {ordered.map((clip, i) => {
              const pct = (clip._views / maxViews) * 100;
              return (
                <button
                  type="button"
                  key={clip.id || i}
                  onClick={() => onSelectClip(clip)}
                  className="w-full text-left flex items-center gap-3.5 py-1.5"
                >
                  <span className="w-6 text-xs font-black text-zinc-400 tabular-nums">#{i + 1}</span>
                  <ClipThumbnail clip={clip} />
                  <div className="flex-1 min-w-0">
                    <div className="flex justify-between gap-2">
                      <p className="text-sm font-bold truncate">{clip.title || 'Sem título'}</p>
                      <span className="text-xs font-black text-red-500 tabular-nums">
                        {formatCompact(clip._views)}
                      </span>
                    </div>
                    <div className={`h-2 mt-2 rounded-full overflow-hidden ${isDay ? 'bg-zinc-100' : 'bg-white/[0.08]'}`}>
                      <div className="h-full bg-red-600 rounded-full" style={{ width: `${Math.max(pct, 4)}%` }} />
                    </div>
                  </div>
                  <ChevronRight size={17} className="text-zinc-400 shrink-0" />
                </button>
              );
            })}
          </div>
        )}
      </SectionCard>
    </div>
  );
};

const FollowersDetail = ({
  isDay,
  followersCount,
  followers,
  search,
  setSearch,
  filter,
  setFilter,
  timeRange,
  onSelectFollower,
}: {
  isDay: boolean;
  followersCount: number;
  followers: any[];
  search: string;
  setSearch: (v: string) => void;
  filter: FollowerFilter;
  setFilter: (v: FollowerFilter) => void;
  timeRange: TimeRange;
  onSelectFollower: (f: any) => void;
}) => (
  <div className="space-y-5">
    <SectionCard isDay={isDay} className="p-5 sm:p-6">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-zinc-500">Audiência total</p>
          <p className="text-4xl font-black tabular-nums mt-1">{formatCompact(followersCount)}</p>
        </div>
        <div className="w-12 h-12 rounded-2xl bg-emerald-500/12 text-emerald-500 flex items-center justify-center">
          <Users size={24} />
        </div>
      </div>

      <div className="mt-5 relative">
        <Search size={17} className="absolute left-4 top-1/2 -translate-y-1/2 text-zinc-400" />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Pesquisar seguidor por nome ou @username..."
          className={`w-full pl-11 pr-4 py-3 rounded-2xl border text-sm outline-none ${
            isDay ? 'bg-zinc-50 border-zinc-200' : 'bg-white/[0.04] border-white/10'
          }`}
        />
      </div>

      <div className="flex gap-2 mt-3.5">
        <button
          type="button"
          onClick={() => setFilter('all')}
          className={`px-4 py-2 rounded-xl text-xs font-bold ${
            filter === 'all' ? 'bg-red-600 text-white' : isDay ? 'bg-zinc-100 text-zinc-600' : 'bg-white/[0.06] text-zinc-300'
          }`}
        >
          Todos
        </button>
        <button
          type="button"
          onClick={() => setFilter('recent')}
          className={`px-4 py-2 rounded-xl text-xs font-bold ${
            filter === 'recent' ? 'bg-red-600 text-white' : isDay ? 'bg-zinc-100 text-zinc-600' : 'bg-white/[0.06] text-zinc-300'
          }`}
        >
          {timeRange === 'all' ? 'Recentes' : `Últimos ${timeRange}d`}
        </button>
      </div>
    </SectionCard>

    <SectionCard isDay={isDay} className="p-5 sm:p-6">
      <div className="flex items-center justify-between mb-3">
        <p className="font-black text-base">Seguidores</p>
        <span className="text-xs text-zinc-500 tabular-nums">{followers.length} visíveis</span>
      </div>
      {followers.length === 0 ? (
        <EmptyState icon={<Users size={24} />} title="Nenhum seguidor encontrado" text="Ajusta o filtro ou a pesquisa." />
      ) : (
        <div className="space-y-1.5">
          {followers.map((f, idx) => (
            <button
              type="button"
              key={f?.id || f?.uid || idx}
              onClick={() => onSelectFollower(f)}
              className={`w-full flex items-center gap-3.5 p-3 rounded-2xl text-left transition ${
                isDay ? 'hover:bg-zinc-50' : 'hover:bg-white/[0.05]'
              }`}
            >
              <Avatar user={f} />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-bold truncate">{getUserName(f)}</p>
                <p className="text-xs text-zinc-500 truncate">
                  {f?.username ? `@${f.username}` : 'Membro Bazar Social'}
                </p>
              </div>
              <span className="text-[11px] text-zinc-400 shrink-0">{formatDate(f)}</span>
              <ChevronRight size={16} className="text-zinc-400 shrink-0" />
            </button>
          ))}
        </div>
      )}
    </SectionCard>
  </div>
);

const FollowerDetail = ({ follower, isDay, onOpen }: { follower: any; isDay: boolean; onOpen: () => void }) => (
  <SectionCard isDay={isDay} className="p-8 text-center">
    <div className="flex justify-center">
      <Avatar user={follower} size="lg" />
    </div>
    <h3 className="text-2xl font-black mt-4">{getUserName(follower)}</h3>
    {follower?.username && <p className="text-sm text-zinc-500 mt-1">@{follower.username}</p>}
    <p className="text-xs text-zinc-500 mt-2">Segue o canal desde {formatDate(follower)}.</p>
    <button
      type="button"
      onClick={onOpen}
      className="mt-6 inline-flex items-center gap-2 px-6 py-3 min-h-[44px] rounded-2xl bg-red-600 text-white text-xs font-black hover:bg-red-700"
    >
      Abrir perfil <ArrowUpRight size={15} />
    </button>
  </SectionCard>
);

const ContentDetail = ({
  isDay,
  clips,
  sort,
  setSort,
  onSelect,
}: {
  isDay: boolean;
  clips: any[];
  sort: ContentSort;
  setSort: (s: ContentSort) => void;
  onSelect: (clip: any) => void;
}) => (
  <SectionCard isDay={isDay} className="p-5 sm:p-6 space-y-5">
    <div className="flex items-center justify-between">
      <div>
        <p className="font-black text-base">Os teus conteúdos</p>
        <p className="text-xs text-zinc-500">Toca numa publicação para abrir a análise detalhada.</p>
      </div>
      <span className="text-sm font-black text-red-500 tabular-nums">{clips.length}</span>
    </div>

    <div className="flex flex-wrap gap-2">
      {(
        [
          ['views', 'Mais vistos'],
          ['likes', 'Mais gostados'],
          ['recent', 'Mais recentes'],
        ] as [ContentSort, string][]
      ).map(([k, label]) => (
        <button
          type="button"
          key={k}
          onClick={() => setSort(k)}
          className={`px-4 py-2 rounded-xl text-xs font-bold ${
            sort === k ? 'bg-red-600 text-white' : isDay ? 'bg-zinc-100 text-zinc-600' : 'bg-white/[0.06] text-zinc-300'
          }`}
        >
          {label}
        </button>
      ))}
    </div>

    {clips.length === 0 ? (
      <EmptyState icon={<Video size={24} />} title="Sem publicações" text="Cria o teu primeiro corte no botão +." />
    ) : (
      <div className="space-y-2.5">
        {clips.map((clip, i) => (
          <button
            type="button"
            key={clip.id || i}
            onClick={() => onSelect(clip)}
            className={`w-full flex items-center gap-3.5 p-3 rounded-2xl border text-left transition ${
              isDay ? 'bg-zinc-50 border-zinc-200 hover:bg-zinc-100' : 'bg-white/[0.03] border-white/[0.06] hover:bg-white/[0.06]'
            }`}
          >
            <ClipThumbnail clip={clip} />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold truncate">{clip.title || 'Publicação sem título'}</p>
              <p className="text-xs text-zinc-500 mt-0.5 tabular-nums">
                {formatCompact(clip._views)} views · {formatCompact(clip._likes)} gostos ·{' '}
                {clip._format === 'slides' ? 'Slides' : clip._format === 'text' ? 'Texto' : 'Vídeo'}
              </p>
            </div>
            <ChevronRight size={17} className="text-zinc-400 shrink-0" />
          </button>
        ))}
      </div>
    )}
  </SectionCard>
);

const MonthlySummary = ({
  isDay,
  clips,
  views,
  likes,
  comments,
  saves,
  estimatedAOA,
  followers,
  timeRange,
}: {
  isDay: boolean;
  clips: any[];
  views: number;
  likes: number;
  comments: number;
  saves: number;
  estimatedAOA: number;
  followers: number;
  timeRange: TimeRange;
}) => (
  <SectionCard isDay={isDay} className="p-5 sm:p-6 space-y-5">
    <div className="flex items-center justify-between">
      <div>
        <p className="font-black text-lg">Resumo & Monetização</p>
        <p className="text-xs text-zinc-500">
          {timeRange === 'all' ? 'Acumulado geral' : `Últimos ${timeRange} dias`}
        </p>
      </div>
      <Calendar size={20} className="text-red-500" />
    </div>

    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
      <DetailMetric isDay={isDay} label="Publicações" value={String(clips.length)} />
      <DetailMetric isDay={isDay} label="Visualizações" value={formatCompact(views)} />
      <DetailMetric isDay={isDay} label="Gostos" value={formatCompact(likes)} />
      <DetailMetric isDay={isDay} label="Comentários" value={formatCompact(comments)} />
      <DetailMetric isDay={isDay} label="Guardados" value={formatCompact(saves)} />
      <DetailMetric isDay={isDay} label="Novos seguidores" value={formatCompact(followers)} />
    </div>

    <div className={`p-4 rounded-2xl border ${isDay ? 'bg-amber-50 border-amber-200' : 'bg-amber-500/10 border-amber-500/20'}`}>
      <div className="flex items-center gap-2 text-amber-500 font-black text-xs uppercase tracking-wider">
        <Coins size={15} /> Estimativa de Monetização (AOA)
      </div>
      <p className="text-2xl font-black tabular-nums mt-1.5">{formatAOA(estimatedAOA)}</p>
      <p className={`text-xs mt-1 ${isDay ? 'text-zinc-600' : 'text-zinc-300'}`}>
        Valor indicativo calculado com base no teu alcance e interações reais na rede Bazar Social.
      </p>
    </div>
  </SectionCard>
);

const TipsView = ({
  isDay,
  hasContent,
  hasSlides,
  hasFollowers,
  engagementRate,
}: {
  isDay: boolean;
  hasContent: boolean;
  hasSlides: boolean;
  hasFollowers: boolean;
  engagementRate: number;
}) => {
  const tips = [
    {
      title: hasContent ? 'Mantém consistência semanal' : 'Publica o teu primeiro vídeo vertical',
      text: hasContent
        ? 'Criadores que publicam pelo menos 3 vezes por semana retêm até 2x mais audiência nas províncias.'
        : 'Abre a câmara em ecrã inteiro no botão + e partilha um momento curto com a tua província.',
    },
    {
      title: hasSlides ? 'Continua a combinar Vídeos e Slides' : 'Experimenta carrosséis de fotos com música',
      text: 'Slides com 3 a 6 fotos e som de fundo aumentam o tempo de leitura e os guardados no perfil.',
    },
    {
      title: engagementRate >= 5 ? 'O teu engagement está forte' : 'Incentiva respostas nos primeiros 3 segundos',
      text:
        engagementRate >= 5
          ? 'Responde aos comentários logo na primeira hora para empurrar o corte para mais pessoas no feed.'
          : 'Usa perguntas diretas na legenda e marca a província certa para aumentar comentários e partilhas.',
    },
    {
      title: hasFollowers ? 'Publica Stories de 24h todos os dias' : 'Conecta-te em Grupos & Amigos',
      text: 'Participar em comunidades temáticas da Bazar Social traz seguidores reais com interesses parecidos.',
    },
  ];

  return (
    <div className="space-y-3">
      {tips.map((tip) => (
        <SectionCard key={tip.title} isDay={isDay} className="p-5 flex items-start gap-3.5">
          <div className="w-10 h-10 rounded-2xl bg-red-500/12 text-red-500 flex items-center justify-center shrink-0">
            <Sparkles size={18} />
          </div>
          <div>
            <p className="font-black text-sm">{tip.title}</p>
            <p className={`text-xs mt-1 leading-relaxed ${isDay ? 'text-zinc-600' : 'text-zinc-400'}`}>
              {tip.text}
            </p>
          </div>
        </SectionCard>
      ))}
    </div>
  );
};

const AudioView = ({
  isDay,
  audios,
  onUse,
}: {
  isDay: boolean;
  audios: AudioTrend[];
  onUse: (audio: AudioTrend) => void;
}) => (
  <SectionCard isDay={isDay} className="p-5 sm:p-6">
    <p className="font-black text-base mb-4">Áudios usados nas tuas publicações</p>
    {audios.length === 0 ? (
      <EmptyState
        icon={<Music size={24} />}
        title="Sem áudios registados"
        text="Adiciona música aos teus vídeos ou slides para ver quais geram mais alcance."
      />
    ) : (
      <div className="space-y-2.5">
        {audios.map((audio) => (
          <div
            key={audio.url || audio.title}
            className={`flex items-center gap-3.5 p-3 rounded-2xl border ${
              isDay ? 'bg-zinc-50 border-zinc-200' : 'bg-white/[0.03] border-white/[0.07]'
            }`}
          >
            <div className="w-11 h-11 rounded-2xl bg-amber-500/15 text-amber-500 flex items-center justify-center shrink-0">
              <Music size={18} />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold truncate">{audio.title}</p>
              <p className="text-xs text-zinc-500 truncate">
                {audio.artist} · {audio.uses} {audio.uses === 1 ? 'uso' : 'usos'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onUse(audio)}
              className="px-3.5 py-2 rounded-xl bg-red-600 text-white text-xs font-black shrink-0"
            >
              Usar
            </button>
          </div>
        ))}
      </div>
    )}
  </SectionCard>
);

const DetailMetric = ({ isDay, label, value }: { isDay: boolean; label: string; value: string }) => (
  <div className={`rounded-2xl p-3.5 ${isDay ? 'bg-zinc-50' : 'bg-white/[0.04]'}`}>
    <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-500">{label}</p>
    <p className="text-xl font-black tabular-nums mt-1">{value}</p>
  </div>
);

const ActionRow = ({
  icon,
  title,
  description,
  color,
  isDay,
  onClick,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  color: string;
  isDay: boolean;
  onClick: () => void;
}) => (
  <button
    type="button"
    onClick={onClick}
    className={`w-full flex items-center gap-3.5 p-3 rounded-2xl text-left transition min-h-[56px] ${
      isDay ? 'hover:bg-zinc-50' : 'hover:bg-white/[0.05]'
    }`}
  >
    <div className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${isDay ? 'bg-zinc-100' : 'bg-white/[0.06]'} ${color}`}>
      {icon}
    </div>
    <div className="min-w-0 flex-1">
      <p className="text-sm font-bold truncate">{title}</p>
      <p className={`text-xs truncate ${isDay ? 'text-zinc-500' : 'text-zinc-400'}`}>{description}</p>
    </div>
    <ChevronRight size={17} className="text-zinc-400 shrink-0" />
  </button>
);

const ClipThumbnail = ({ clip, large = false }: { clip: any; large?: boolean }) => {
  const thumb = clip?.coverUrl || clip?.imageUrls?.[0];
  const cls = large ? 'w-20 h-28 rounded-2xl' : 'w-12 h-16 rounded-xl';
  if (thumb) {
    return (
      <img
        src={thumb}
        alt=""
        referrerPolicy="no-referrer"
        className={`${cls} object-cover bg-zinc-900 shrink-0`}
      />
    );
  }
  const format = getClipFormat(clip);
  return (
    <div
      className={`${cls} shrink-0 flex items-center justify-center text-white/70 ${
        clip?.bgColor || 'bg-zinc-900'
      }`}
    >
      {format === 'slides' ? (
        <ImageIcon size={large ? 22 : 16} />
      ) : format === 'text' ? (
        <FileText size={large ? 22 : 16} />
      ) : (
        <Video size={large ? 22 : 16} />
      )}
    </div>
  );
};

const EmptyState = ({
  icon,
  title,
  text,
}: {
  icon: React.ReactNode;
  title: string;
  text: string;
}) => (
  <div className="py-10 px-4 text-center flex flex-col items-center justify-center">
    <div className="w-12 h-12 rounded-2xl bg-red-500/12 text-red-500 flex items-center justify-center mb-3">
      {icon}
    </div>
    <p className="font-black text-sm">{title}</p>
    <p className="text-xs text-zinc-500 mt-1 max-w-xs">{text}</p>
  </div>
);

export default ProfileInsightsModal;