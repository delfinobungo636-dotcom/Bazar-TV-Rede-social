// ProfileSettingsModal.tsx - Bazar TV Pro
import React, { useEffect, useMemo, useState } from 'react';
import { Activity, Ban, Bell, ChevronLeft, ChevronRight, Clock, Globe, HelpCircle, History, Info, Lock, LogOut, MessageSquare, ShieldAlert, ShieldCheck, Smartphone, Sliders, Volume2, EyeOff } from 'lucide-react';
import { doc, updateDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../../../shared/services/firebase';
import { useModalBackHandler } from '../../../shared/hook/useModalBackHandler';

interface ProfileSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  isDay: boolean;
  myUid: string;
  userData: any;
  onShowToast: (msg: string) => void;
  onOpenChatbot?: () => void;
  onLogout?: () => void;
  onOpenActivity?: () => void;
  onOpenBlockedUsers?: () => void;
  onOpenDevices?: () => void;
  onOpenLanguage?: () => void;
  onUpdateUser?: (changes: Record<string, any>) => void;
}

type Section = 'main' | 'notifications' | 'privacy' | 'security' | 'blocked' | 'language' | 'support' | 'activity' | 'usage';
type SettingKey = 'pushNotificationsEnabled' | 'emailNotificationsEnabled' | 'privateAccount' | 'activityStatus' | 'twoFactorEnabled' | 'soundEnabled' | 'dataSaverEnabled';

const bool = (v: any, fallback: boolean) => typeof v === 'boolean' ? v : fallback;
const arr = (v: any) => Array.isArray(v) ? v : [];
const timeOf = (v: any): number | null => {
  if (!v) return null;
  if (typeof v?.toDate === 'function') { const d = v.toDate(); return d instanceof Date ? d.getTime() : null; }
  const d = new Date(v); return Number.isNaN(d.getTime()) ? null : d.getTime();
};
const dateText = (v: any) => { const t = timeOf(v); return t ? new Intl.DateTimeFormat('pt-PT',{day:'2-digit',month:'short',year:'numeric'}).format(new Date(t)) : 'Data não disponível'; };
const duration = (seconds: number) => { if (!Number.isFinite(seconds) || seconds <= 0) return '0 min'; const m = Math.floor(seconds/60); if (m < 60) return `${m} min`; const h = Math.floor(m/60); const r = m%60; return r ? `${h}h ${r}min` : `${h}h`; };

export const ProfileSettingsModal: React.FC<ProfileSettingsModalProps> = ({ isOpen,onClose,isDay,myUid,userData,onShowToast,onOpenChatbot,onLogout,onOpenActivity,onOpenBlockedUsers,onOpenDevices,onOpenLanguage,onUpdateUser }) => {
  const [section,setSection] = useState<Section>('main');
  const [push,setPush] = useState(bool(userData?.pushNotificationsEnabled,true));
  const [email,setEmail] = useState(bool(userData?.emailNotificationsEnabled,true));
  const [privateAcc,setPrivateAcc] = useState(bool(userData?.privateAccount,false));
  const [activityStatus,setActivityStatus] = useState(bool(userData?.activityStatus,true));
  const [twoFactor,setTwoFactor] = useState(bool(userData?.twoFactorEnabled,false));
  const [sound,setSound] = useState(bool(userData?.soundEnabled,true));
  const [dataSaver,setDataSaver] = useState(bool(userData?.dataSaverEnabled,false));
  const [saving,setSaving] = useState<SettingKey|null>(null);
  const [expanded,setExpanded] = useState(false);

  useEffect(() => {
    setPush(bool(userData?.pushNotificationsEnabled,true)); setEmail(bool(userData?.emailNotificationsEnabled,true));
    setPrivateAcc(bool(userData?.privateAccount,false)); setActivityStatus(bool(userData?.activityStatus,true));
    setTwoFactor(bool(userData?.twoFactorEnabled,false)); setSound(bool(userData?.soundEnabled,true)); setDataSaver(bool(userData?.dataSaverEnabled,false));
  },[userData?.pushNotificationsEnabled,userData?.emailNotificationsEnabled,userData?.privateAccount,userData?.activityStatus,userData?.twoFactorEnabled,userData?.soundEnabled,userData?.dataSaverEnabled]);
  useEffect(() => { if (!isOpen) setSection('main'); },[isOpen]);

  const history = useMemo(() => {
    const source = [...arr(userData?.recentActivity),...arr(userData?.activityHistory)];
    const map = new Map<string,any>();
    source.forEach((x,i) => map.set(String(x?.id || x?.activityId || `${x?.type||'activity'}-${x?.createdAt||x?.timestamp||i}`),x));
    return [...map.values()].sort((a,b)=>(timeOf(b?.createdAt||b?.timestamp||b?.date)||0)-(timeOf(a?.createdAt||a?.timestamp||a?.date)||0)).slice(0,expanded?30:8);
  },[userData?.recentActivity,userData?.activityHistory,expanded]);
  const blocked = useMemo(() => arr(userData?.blockedUsers || userData?.blockedUserIds || userData?.blockedAccounts),[userData?.blockedUsers,userData?.blockedUserIds,userData?.blockedAccounts]);
  const usage = Number(userData?.dailyUsageSeconds || userData?.usageSecondsToday || userData?.watchTimeToday || 0);
  const profileProgress = useMemo(() => {
    const checks=[!!(userData?.displayName||userData?.name),!!(userData?.photoURL||userData?.avatar||userData?.avatarUrl),!!userData?.bio,!!userData?.username];
    return Math.round(checks.filter(Boolean).length/checks.length*100);
  },[userData?.displayName,userData?.name,userData?.photoURL,userData?.avatar,userData?.avatarUrl,userData?.bio,userData?.username]);

  const updateSetting = async (key: SettingKey,value:boolean,rollback:()=>void) => {
    if(!myUid){ rollback(); onShowToast('Não foi possível identificar a tua conta.'); return; }
    setSaving(key);
    try { const changes = {[key]:value, updatedAt:serverTimestamp()}; await updateDoc(doc(db,'users',myUid),changes); onUpdateUser?.({[key]:value}); onShowToast('Definição guardada.'); }
    catch { rollback(); onShowToast('Não foi possível guardar. A alteração foi revertida.'); }
    finally { setSaving(null); }
  };
  const toggle = (key:SettingKey,current:boolean,setter:React.Dispatch<React.SetStateAction<boolean>>) => { const next=!current; setter(next); updateSetting(key,next,()=>setter(current)); };
  const goBack = () => section === 'main' ? onClose() : setSection('main');
  useModalBackHandler(isOpen, goBack, 'profile-settings');
  if(!isOpen) return null;
  const titles:Record<Section,string>={main:'Definições e atividade',notifications:'Notificações',privacy:'Privacidade da conta',security:'Segurança e login',blocked:'Contas bloqueadas',language:'Idioma e traduções',support:'Ajuda e suporte',activity:'A tua atividade',usage:'Gestão de tempo'};

  return <div className={`fixed inset-0 z-[600] flex flex-col animate-fade-in ${isDay?'bg-[#f5f5f5] text-black':'bg-[#141414] text-white'}`} role="dialog" aria-modal="true">
    <header className={`flex items-center justify-between p-4 border-b shadow-sm ${isDay?'bg-white border-zinc-200':'bg-zinc-900 border-zinc-800'}`} style={{paddingTop:'max(env(safe-area-inset-top), 16px)'}}>
      <div className="flex items-center gap-3 min-w-0"><button type="button" onClick={goBack} className="p-2 -ml-2 rounded-full hover:bg-zinc-200 dark:hover:bg-zinc-800" aria-label="Voltar"><ChevronLeft size={24}/></button><h2 className="text-lg font-bold truncate">{titles[section]}</h2></div>
      {section!=='main'&&<span className="text-[10px] font-bold text-zinc-500">Bazar Social</span>}
    </header>
    <main className="flex-1 overflow-y-auto p-4"><div className="max-w-2xl mx-auto w-full space-y-6 pb-8">
      {section==='main'&&<>
        <section className={card(isDay)+' p-5'}><div className="flex items-start gap-3"><div className="w-11 h-11 rounded-2xl bg-blue-500/10 text-blue-500 flex items-center justify-center"><Sliders size={21}/></div><div className="flex-1"><p className="font-black text-sm">Personaliza a tua experiência</p><p className="text-[11px] text-zinc-500 mt-1">Controla privacidade, notificações, segurança e a forma como interages com o Bazar Social.</p></div><span className="text-xs font-black text-blue-500">{profileProgress}%</span></div><div className="mt-4 h-2 rounded-full bg-zinc-200 dark:bg-zinc-800 overflow-hidden"><div className="h-full bg-blue-600 rounded-full" style={{width:`${profileProgress}%`}}/></div></section>
        <Group title="Como usas o Bazar Social">
          <Row isDay={isDay} icon={<Activity size={20}/>} color="text-blue-500" title="A tua atividade" description="Histórico de visualizações, gostos e interações" onClick={()=>onOpenActivity?onOpenActivity():setSection('activity')}/>
          <Row isDay={isDay} icon={<Bell size={20}/>} color="text-indigo-500" title="Notificações" description={push||email?'Alguns alertas estão ativos':'Todas as notificações estão desativadas'} onClick={()=>setSection('notifications')}/>
          <Row isDay={isDay} icon={<Clock size={20}/>} color="text-amber-500" title="Gestão de tempo" description={usage?`${duration(usage)} utilizados hoje`:'Acompanhar tempo de utilização'} onClick={()=>setSection('usage')}/>
        </Group>
        <Group title="Quem pode ver e interagir contigo">
          <Row isDay={isDay} icon={<Lock size={20}/>} color="text-green-500" title="Privacidade da conta" description={privateAcc?'Conta privada':'Conta pública'} trailing={<Pill text={privateAcc?'Privado':'Público'} active={privateAcc}/>} onClick={()=>setSection('privacy')}/>
          <Row isDay={isDay} icon={<Ban size={20}/>} color="text-red-500" title="Contas bloqueadas" description={blocked.length?`${blocked.length} conta(s) bloqueada(s)`:'Nenhuma conta bloqueada'} onClick={()=>onOpenBlockedUsers?onOpenBlockedUsers():setSection('blocked')}/>
        </Group>
        <Group title="A tua app e conteúdos multimédia">
          <Row isDay={isDay} icon={<Globe size={20}/>} color="text-blue-400" title="Idioma e traduções" description={userData?.language||'Português (Portugal)'} onClick={()=>onOpenLanguage?onOpenLanguage():setSection('language')}/>
          <Row isDay={isDay} icon={<Volume2 size={20}/>} color="text-orange-500" title="Som" description={sound?'Som ativado':'Som desativado'} trailing={<Toggle checked={sound} disabled={saving==='soundEnabled'} onClick={()=>toggle('soundEnabled',sound,setSound)}/>}/>
          <Row isDay={isDay} icon={<Smartphone size={20}/>} color="text-cyan-500" title="Poupar dados" description={dataSaver?'Qualidade otimizada para poupar dados':'Qualidade normal'} trailing={<Toggle checked={dataSaver} disabled={saving==='dataSaverEnabled'} onClick={()=>toggle('dataSaverEnabled',dataSaver,setDataSaver)}/>}/>
          <Row isDay={isDay} icon={<ShieldCheck size={20}/>} color="text-purple-500" title="Segurança e login" description={twoFactor?'Preferência ativada':'Proteção adicional disponível'} onClick={()=>setSection('security')}/>
        </Group>
        <Group title="Mais informações e apoio"><Row isDay={isDay} icon={<HelpCircle size={20}/>} color="text-teal-500" title="Ajuda e suporte técnico" description="Assistente e suporte do Bazar Social" onClick={()=>setSection('support')}/></Group>
        {onLogout&&<button type="button" onClick={onLogout} className="w-full py-3 rounded-2xl font-bold text-xs text-red-500 bg-red-500/10 hover:bg-red-500/20 flex items-center justify-center gap-2"><LogOut size={16}/>Terminar sessão na conta</button>}
      </>}

      {section==='notifications'&&<div className="space-y-3"><InfoCard isDay={isDay} icon={<Bell size={19}/>} title="Controla os teus alertas" text="As alterações são guardadas na tua conta e podem ser alteradas novamente."/><Setting isDay={isDay} title="Notificações Push" description="Alertas de gostos, seguidores e outras interações." checked={push} disabled={saving==='pushNotificationsEnabled'} onChange={()=>toggle('pushNotificationsEnabled',push,setPush)}/><Setting isDay={isDay} title="Notificações por E-mail" description="Comunicações e resumos relevantes por e-mail." checked={email} disabled={saving==='emailNotificationsEnabled'} onChange={()=>toggle('emailNotificationsEnabled',email,setEmail)}/><Setting isDay={isDay} title="Som" description="Sons associados à experiência da aplicação." checked={sound} disabled={saving==='soundEnabled'} onChange={()=>toggle('soundEnabled',sound,setSound)}/></div>}

      {section==='privacy'&&<div className="space-y-4"><InfoCard isDay={isDay} icon={<Lock size={19}/>} title="Controla a visibilidade" text="As definições abaixo determinam como o teu perfil aparece e como outros utilizadores podem interagir contigo."/><Setting isDay={isDay} title="Conta privada" description="Aplica a regra de privacidade global definida pela plataforma." checked={privateAcc} disabled={saving==='privateAccount'} onChange={()=>toggle('privateAccount',privateAcc,setPrivateAcc)}/><Setting isDay={isDay} title="Estado de atividade" description="Permite mostrar aos outros quando estás ativo, se a funcionalidade estiver disponível." checked={activityStatus} disabled={saving==='activityStatus'} onChange={()=>toggle('activityStatus',activityStatus,setActivityStatus)}/><InfoCard isDay={isDay} icon={<EyeOff size={18}/>} title="Privacidade por conteúdo" text="A privacidade global não substitui permissões específicas de cada publicação. Essa camada deve ser aplicada também no sistema de conteúdos."/></div>}

      {section==='security'&&<div className="space-y-4"><InfoCard isDay={isDay} icon={<ShieldCheck size={19}/>} title="Protege a tua conta" text="Mantém mecanismos de segurança separados das definições normais de conteúdo."/><Setting isDay={isDay} title="Preferência de autenticação em 2 etapas" description="Regista a preferência. A proteção real depende do Firebase Authentication." checked={twoFactor} disabled={saving==='twoFactorEnabled'} onChange={()=>toggle('twoFactorEnabled',twoFactor,setTwoFactor)}/><div className={card(isDay)+' p-4'}><div className="flex gap-3"><ShieldAlert size={19} className="text-green-500"/><div className="flex-1"><p className="font-bold text-sm">Sessão atual</p><p className="text-xs text-zinc-500 mt-1">Este navegador está a utilizar a sessão atual da tua conta.</p><span className="inline-flex mt-3 bg-green-500/10 text-green-500 font-bold text-[10px] px-3 py-1.5 rounded-full">Este dispositivo</span></div></div>{onOpenDevices&&<button type="button" onClick={onOpenDevices} className="w-full mt-4 py-2.5 rounded-xl bg-zinc-100 dark:bg-zinc-800 text-xs font-bold">Gerir dispositivos</button>}</div><InfoCard isDay={isDay} icon={<Info size={18}/>} title="Nota técnica" text="Guardar twoFactorEnabled no Firestore não implementa 2FA sozinho. O fluxo real precisa ser ligado ao Firebase Authentication."/></div>}

      {section==='blocked'&&<div className="space-y-4"><InfoCard isDay={isDay} icon={<Ban size={19}/>} title="Contas bloqueadas" text="Os utilizadores bloqueados devem ser lidos do modelo de dados e também respeitados pelas regras de acesso."/>{blocked.length===0?<Empty isDay={isDay} icon={<Ban size={28}/>} title="Nenhuma conta bloqueada" text="Não existem contas bloqueadas registadas nesta conta."/>:<div className={card(isDay)+' overflow-hidden'}>{blocked.map((x:any,i:number)=><div key={x?.uid||x?.id||i} className="p-4 flex items-center gap-3 border-b last:border-b-0 border-zinc-200 dark:border-zinc-800"><div className="w-9 h-9 rounded-full bg-red-500/10 text-red-500 flex items-center justify-center"><Ban size={16}/></div><div><p className="font-bold text-xs">{x?.displayName||x?.name||x?.username||x?.uid||String(x)}</p><p className="text-[10px] text-zinc-500">Conta restrita</p></div></div>)}</div>}</div>}

      {section==='language'&&<div className="space-y-3"><InfoCard isDay={isDay} icon={<Globe size={19}/>} title="Idioma da experiência" text="O idioma deve ser aplicado globalmente quando o sistema de internacionalização estiver ligado."/><Language isDay={isDay} name="Português (Portugal)" active={(userData?.language||'Português (Portugal)')==='Português (Portugal)'} onClick={()=>onShowToast('Português já está selecionado.')}/><Language isDay={isDay} name="English (US)" disabled onClick={()=>onShowToast('English estará disponível em breve.')}/><Language isDay={isDay} name="Français" disabled onClick={()=>onShowToast('Français estará disponível em breve.')}/></div>}

      {section==='activity'&&<div className="space-y-4"><InfoCard isDay={isDay} icon={<History size={19}/>} title="A tua atividade" text="Mostramos apenas eventos realmente guardados no perfil ou enviados por outro módulo."/>{history.length===0?<Empty isDay={isDay} icon={<Activity size={28}/>} title="Ainda não há histórico" text="Quando o sistema começar a guardar eventos, eles aparecerão aqui."/>:<div className={card(isDay)+' overflow-hidden'}>{history.map((x:any,i:number)=><ActivityRow key={x?.id||x?.activityId||i} item={x} />)}</div>}{history.length>=8&&<button type="button" onClick={()=>setExpanded(v=>!v)} className="w-full py-3 rounded-xl bg-zinc-100 dark:bg-zinc-800 text-xs font-bold">{expanded?'Mostrar menos':'Ver mais atividade'}</button>}{onOpenActivity&&<button type="button" onClick={onOpenActivity} className="w-full py-3 rounded-xl bg-blue-600 text-white text-xs font-bold">Abrir centro de atividade</button>}</div>}

      {section==='usage'&&<div className="space-y-4"><InfoCard isDay={isDay} icon={<Clock size={19}/>} title="Gestão de tempo" text="O tempo abaixo só é mostrado quando existe um contador real no userData."/><div className={card(isDay)+' p-6 text-center'}><p className="text-[10px] uppercase tracking-wider font-bold text-zinc-500">Utilização hoje</p><p className="text-4xl font-black mt-2">{duration(usage)}</p><p className="text-xs text-zinc-500 mt-2">{usage?'Tempo registado pelo sistema.':'Ainda não existe tempo registado.'}</p></div><InfoCard isDay={isDay} icon={<Info size={17}/>} title="Como implementar" text="Liga o contador a sessões, reprodução e saída da aplicação. Evita estimar tempo apenas pelo número de aberturas."/></div>}

      {section==='support'&&<div className="space-y-4"><div className={`${isDay?'bg-blue-50 border-blue-200':'bg-zinc-900 border-zinc-800'} p-6 rounded-3xl border text-center`}><div className="w-12 h-12 bg-blue-600 text-white rounded-2xl flex items-center justify-center mx-auto"><MessageSquare size={22}/></div><p className="font-black text-base mt-4">Suporte Bazar Social</p><p className="text-xs text-zinc-500 mt-2">Ajuda com conta, conteúdos, pagamentos ou funcionalidades.</p><button type="button" onClick={()=>{onClose();if(onOpenChatbot)onOpenChatbot();else onShowToast('O assistente ainda não está ligado.');}} className="w-full mt-5 bg-blue-600 text-white font-bold py-3 rounded-xl text-xs active:scale-95">Falar com o Assistente</button></div><InfoCard isDay={isDay} icon={<HelpCircle size={18}/>} title="Suporte Integrado" text="Fala com o assistente para ajuda com conta, conteúdos, pagamentos ou diagnóstico técnico."/></div>}
    </div></main>
  </div>;
};

const card=(day:boolean)=>`rounded-2xl border shadow-sm ${day?'bg-white border-zinc-200':'bg-zinc-900 border-zinc-800'}`;
const Group=({title,children}:{title:string;children:React.ReactNode})=><section className="space-y-1"><p className="text-[11px] font-bold text-zinc-500 uppercase tracking-wider pl-1 mb-2">{title}</p>{children}</section>;
const Row=({isDay,icon,color,title,description,trailing,onClick}:{isDay:boolean;icon:React.ReactNode;color:string;title:string;description:string;trailing?:React.ReactNode;onClick?:()=>void})=>{const c=`p-4 w-full flex items-center gap-3 rounded-2xl border shadow-sm text-left ${isDay?'bg-white border-zinc-200 hover:bg-zinc-50':'bg-zinc-900 border-zinc-800 hover:bg-zinc-800'}`;const body=<><div className={`w-10 h-10 rounded-xl bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center shrink-0 ${color}`}>{icon}</div><div className="min-w-0 flex-1"><p className="font-bold text-sm truncate">{title}</p><p className="text-[11px] text-zinc-500 mt-0.5">{description}</p></div>{trailing||<ChevronRight size={18} className="text-zinc-400 shrink-0"/>}</>;return onClick?<button type="button" onClick={onClick} className={c}>{body}</button>:<div className={c}>{body}</div>};
const Toggle=({checked,disabled,onClick}:{checked:boolean;disabled?:boolean;onClick:()=>void})=><button type="button" role="switch" aria-checked={checked} disabled={disabled} onClick={onClick} className={`relative w-11 h-6 rounded-full shrink-0 ${checked?'bg-blue-600':'bg-zinc-300 dark:bg-zinc-700'} ${disabled?'opacity-50 cursor-wait':'cursor-pointer'}`}><span className={`absolute top-1 w-4 h-4 bg-white rounded-full shadow transition-all ${checked?'left-6':'left-1'}`}/></button>;
const Setting=({isDay,title,description,checked,disabled,onChange}:{isDay:boolean;title:string;description:string;checked:boolean;disabled:boolean;onChange:()=>void})=><div className={card(isDay)+' p-4 flex items-center gap-4'}><div className="flex-1"><p className="font-bold text-sm">{title}</p><p className="text-xs text-zinc-500 mt-1">{description}</p></div><Toggle checked={checked} disabled={disabled} onClick={onChange}/></div>;
const Pill=({text,active}:{text:string;active:boolean})=><span className={`text-[10px] font-bold px-2.5 py-1 rounded-full ${active?'bg-green-500/10 text-green-500':'bg-blue-500/10 text-blue-500'}`}>{text}</span>;
const InfoCard=({isDay,icon,title,text}:{isDay:boolean;icon:React.ReactNode;title:string;text:string})=><div className={card(isDay)+' p-4'}><div className="flex gap-3"><div className="text-blue-500 shrink-0">{icon}</div><div><p className="font-bold text-sm">{title}</p><p className="text-xs text-zinc-500 mt-1 leading-relaxed">{text}</p></div></div></div>;
const Language=({isDay,name,active=false,disabled=false,onClick}:{isDay:boolean;name:string;active?:boolean;disabled?:boolean;onClick:()=>void})=><button type="button" disabled={disabled} onClick={onClick} className={`w-full p-4 rounded-2xl border flex items-center justify-between text-left ${disabled?'opacity-50 cursor-not-allowed':'hover:bg-zinc-50 dark:hover:bg-zinc-800'} ${isDay?'bg-white border-zinc-200':'bg-zinc-900 border-zinc-800'}`}><span className="font-bold text-sm">{name}</span>{active?<span className="text-[10px] bg-blue-600 text-white font-bold px-2.5 py-1 rounded-full">Ativo</span>:<span className="text-[10px] text-zinc-400 font-bold">{disabled?'Brevemente':'Selecionar'}</span>}</button>;
const ActivityRow=({item}:{item:any})=>{const type=String(item?.type||item?.action||'atividade').toLowerCase();const labels:Record<string,string>={view:'Visualização',viewed:'Visualização',like:'Gostaste de um conteúdo',liked:'Gostaste de um conteúdo',comment:'Comentário',shared:'Conteúdo partilhado',follow:'Novo seguimento',unfollow:'Deixaste de seguir',login:'Login',profile:'Perfil atualizado',activity:'Atividade'};return <div className="p-4 flex items-center gap-3 border-b last:border-b-0 border-zinc-200 dark:border-zinc-800"><div className="w-9 h-9 rounded-xl bg-blue-500/10 text-blue-500 flex items-center justify-center"><Activity size={16}/></div><div className="flex-1 min-w-0"><p className="text-xs font-bold truncate">{labels[type]||item?.title||'Atividade'}</p><p className="text-[10px] text-zinc-500 truncate">{item?.contentTitle||item?.description||item?.contentId||'Evento registado no perfil'}</p></div><p className="text-[9px] text-zinc-400">{dateText(item?.createdAt||item?.timestamp||item?.date)}</p></div>};
const Empty=({isDay,icon,title,text}:{isDay:boolean;icon:React.ReactNode;title:string;text:string})=><div className={card(isDay)+' p-8 text-center'}><div className="w-12 h-12 rounded-2xl bg-zinc-100 dark:bg-zinc-800 text-zinc-400 flex items-center justify-center mx-auto">{icon}</div><p className="font-bold text-sm mt-3">{title}</p><p className="text-xs text-zinc-500 mt-1 max-w-sm mx-auto">{text}</p></div>;

export default ProfileSettingsModal;
