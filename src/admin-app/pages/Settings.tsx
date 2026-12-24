import React, { useState, useEffect } from 'react';
import { 
  Settings, Save, Phone, Mail, Globe, ShieldAlert, Loader2, 
  CheckCircle, AlertCircle, Share2, Users, 
  Key, Image as ImageIcon, Sun, Moon, DollarSign as DollarIcon
} from 'lucide-react';
import { db } from '../../shared/services/firebase';
import { doc, onSnapshot, setDoc, serverTimestamp } from 'firebase/firestore';

// --- INTERFACES PRINCIPAIS (Rede Social) ---
interface SocialMonetizationConfig {
  verifiedBadgeKz: number;
  promotedPostDailyKz: number;
  creatorSubscriptionKz: number;
  boostMultiplier: number;
}

interface PlatformConfig {
  platformName: string;
  supportEmail: string;
  supportWhatsapp: string;
  maintenanceMode: boolean;
  allowExternalSharing: boolean;
  maxDailyPostsPerUser: number;
  maxVideoUploadMb: number;
  autoApproveVerified: boolean;
  monetization: SocialMonetizationConfig;
}

// --- INTERFACES DOS COMPONENTES VISUAIS ---
interface TabButtonProps {
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
  isLight: boolean;
}

interface InputFieldProps {
  label: string;
  value: string;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  placeholder: string;
  icon?: React.ReactNode;
  mono?: boolean;
  isLight: boolean;
}

interface PriceFieldProps {
  label: string;
  value: number;
  onChange: (val: string) => void;
  color: string;
  isLight: boolean;
}

interface ToggleCardProps {
  icon: React.ReactNode;
  title: string;
  description: string;
  checked: boolean;
  onChange: (val: boolean) => void;
  color: 'red' | 'green' | 'blue';
  isLight: boolean;
}

const AdminSettings = () => {
  const [saving, setSaving] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(true);
  const [message, setMessage] = useState<{ type: string; text: string }>({ type: '', text: '' });
  const [activeTab, setActiveTab] = useState<'geral' | 'monetizacao' | 'midia' | 'moderacao'>('geral');
  
  // Luz do "prédio antigo": controlo de iluminação por bloco/painel individual
  const [localLight, setLocalLight] = useState<boolean>(false);

  // O estado Cérebro da Rede Social
  const [config, setConfig] = useState<PlatformConfig>({
    platformName: 'Bazar Social',
    supportEmail: 'suporte@bazarsocial.ao',
    supportWhatsapp: '244928420341',
    maintenanceMode: false,
    allowExternalSharing: true,
    maxDailyPostsPerUser: 15,
    maxVideoUploadMb: 250,
    autoApproveVerified: false,
    monetization: { 
      verifiedBadgeKz: 2500, 
      promotedPostDailyKz: 1500, 
      creatorSubscriptionKz: 4000, 
      boostMultiplier: 3 
    }
  });

  // 1. LER EM TEMPO REAL DO FIREBASE
  useEffect(() => {
    const docRef = doc(db, 'settings', 'social_platform');
    
    const unsubscribe = onSnapshot(docRef, (docSnap) => {
      if (docSnap.exists()) {
        const data = docSnap.data();
        setConfig(prev => ({
          ...prev,
          ...data,
          monetization: data.monetization || prev.monetization
        }));
      }
      setLoading(false);
    }, (error) => {
      console.error("Erro ao ler configurações da rede social:", error);
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  // 2. GUARDAR ALTERAÇÕES NA BASE DE DADOS
  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMessage({ type: '', text: '' });

    try {
      await setDoc(doc(db, 'settings', 'social_platform'), {
        ...config,
        updatedAt: serverTimestamp()
      }, { merge: true });

      setMessage({ type: 'success', text: 'Parâmetros da Rede Social atualizados com sucesso! 🚀' });
      setTimeout(() => setMessage({ type: '', text: '' }), 4000);
    } catch (error) {
      console.error(error);
      setMessage({ type: 'error', text: 'Erro ao injetar configurações na base de dados.' });
    } finally {
      setSaving(false);
    }
  };

  const handlePriceChange = (plan: keyof SocialMonetizationConfig, value: string) => {
    setConfig(prev => ({
      ...prev,
      monetization: { ...prev.monetization, [plan]: Number(value) }
    }));
  };

  const l = localLight;

  if (loading) {
    return (
      <div className={`min-h-screen ${l ? 'bg-amber-50 text-amber-950' : 'bg-[#030303] text-zinc-200'} flex flex-col items-center justify-center w-full transition-colors duration-300`}>
        <div className="w-16 h-16 border-4 border-blue-500/20 border-t-blue-500 rounded-full animate-spin mb-4" />
        <p className="font-mono text-xs animate-pulse tracking-widest opacity-70">A acender subsistema social (Kernel v6.0)...</p>
      </div>
    );
  }

  return (
    <div className={`p-4 md:p-8 min-h-screen w-full font-sans transition-colors duration-300 ${
      l ? 'bg-[#f4f1ea] text-stone-900 selection:bg-blue-600/20' : 'bg-[#030303] text-zinc-200 selection:bg-blue-500/30'
    }`}>
      <div className="max-w-6xl mx-auto">
        
        {/* CABEÇALHO */}
        <header className={`flex flex-col md:flex-row justify-between items-start md:items-end gap-6 mb-10 pb-8 border-b transition-colors ${
          l ? 'border-stone-300' : 'border-zinc-900'
        }`}>
          <div className="flex items-center gap-4">
            <div className={`w-12 h-12 rounded-xl flex items-center justify-center border transition-all ${
              l ? 'bg-blue-700 text-white border-blue-600 shadow-md' : 'bg-blue-600 text-white border-blue-500/50 shadow-[0_0_25px_rgba(37,99,235,0.2)]'
            }`}>
              <Users size={24} />
            </div>
            <div>
              <h1 className={`text-3xl font-black italic tracking-tighter ${l ? 'text-stone-900' : 'text-white'}`}>
                SOCIAL <span className="text-blue-500">CONFIG</span>
              </h1>
              <p className={`text-[10px] font-mono font-bold uppercase tracking-widest mt-1 ${l ? 'text-stone-500' : 'text-zinc-500'}`}>
                Painel da Comunidade & Feed v6.0
              </p>
            </div>
          </div>

          {/* INTERRUPTOR PRÉDIO ANTIGO (Luz individual do painel) */}
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setLocalLight(!l)}
              className={`px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-wider flex items-center gap-2 border transition-all ${
                l 
                  ? 'bg-amber-200/60 border-amber-400 text-amber-900 shadow-inner' 
                  : 'bg-zinc-900 border-zinc-700 text-amber-400 hover:border-zinc-500'
              }`}
              title="Acender/Apagar lâmpada do painel"
            >
              {l ? <Sun size={15} className="text-amber-600" /> : <Moon size={15} />}
              {l ? 'Luz Dia' : 'Luz Noite'}
            </button>
          
            {/* MENSAGENS FLUTUANTES */}
            {message.text && (
              <div className={`px-4 py-3 rounded-xl flex items-center gap-3 font-bold text-xs uppercase tracking-widest animate-in fade-in slide-in-from-top-4 ${
                message.type === 'success' 
                  ? 'bg-green-500/10 border border-green-500/30 text-green-500' 
                  : 'bg-red-500/10 border border-red-500/30 text-red-500'
              }`}>
                {message.type === 'success' ? <CheckCircle size={16} /> : <AlertCircle size={16} />}
                {message.text}
              </div>
            )}
          </div>
        </header>

        <form onSubmit={handleSave} className="grid grid-cols-1 xl:grid-cols-12 gap-8">
          
          {/* MENU LATERAL DE TABS */}
          <div className="xl:col-span-3 space-y-2">
            <TabButton active={activeTab === 'geral'} onClick={() => setActiveTab('geral')} icon={<Globe size={16}/>} label="Identidade Social" isLight={l} />
            <TabButton active={activeTab === 'monetizacao'} onClick={() => setActiveTab('monetizacao')} icon={<DollarIcon size={16}/>} label="Selos & Monetização" isLight={l} />
            <TabButton active={activeTab === 'midia'} onClick={() => setActiveTab('midia')} icon={<ImageIcon size={16}/>} label="Limites de Mídia/Vídeo" isLight={l} />
            <TabButton active={activeTab === 'moderacao'} onClick={() => setActiveTab('moderacao')} icon={<ShieldAlert size={16}/>} label="Moderação & Acessos" isLight={l} />
            
            <div className={`mt-12 pt-8 border-t ${l ? 'border-stone-300' : 'border-zinc-900'}`}>
              <button 
                type="submit" 
                disabled={saving}
                className="w-full bg-blue-600 hover:bg-blue-500 text-white font-black py-4 rounded-xl shadow-[0_0_20px_rgba(37,99,235,0.3)] transition-all flex items-center justify-center gap-3 uppercase tracking-widest text-xs disabled:opacity-50 disabled:grayscale"
              >
                {saving ? <Loader2 className="animate-spin" size={18} /> : <Save size={18} />}
                {saving ? 'A INJETAR DADOS...' : 'APLICAR MUDANÇAS'}
              </button>
              <p className={`text-[9px] text-center mt-4 font-mono ${l ? 'text-stone-500' : 'text-zinc-600'}`}>
                Propagação em tempo real nos feeds (0.8s).
              </p>
            </div>
          </div>

          {/* ÁREA CENTRAL DE CONTEÚDO */}
          <div className={`xl:col-span-9 p-8 rounded-[2.5rem] shadow-2xl relative overflow-hidden border transition-colors ${
            l ? 'bg-white/90 border-stone-300 shadow-stone-200/50' : 'bg-zinc-900/20 border-zinc-800'
          }`}>
            
            {/* TAB: GERAL */}
            {activeTab === 'geral' && (
              <div className="space-y-8 animate-in fade-in duration-500">
                <div className="flex items-center gap-3 mb-6">
                  <Globe className="text-blue-500" size={24} />
                  <h2 className={`text-xl font-black tracking-tight uppercase ${l ? 'text-stone-900' : 'text-white'}`}>Identidade da Comunidade</h2>
                </div>

                <div className="grid grid-cols-1 gap-6">
                  <InputField 
                    label="Nome da Rede / Comunidade" 
                    value={config.platformName} 
                    onChange={e => setConfig({...config, platformName: e.target.value})} 
                    placeholder="Ex: Bazar Social"
                    isLight={l}
                  />
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <InputField 
                      label="Email de Suporte da Comunidade" 
                      value={config.supportEmail} 
                      onChange={e => setConfig({...config, supportEmail: e.target.value})} 
                      placeholder="ajuda@bazarsocial.ao" 
                      icon={<Mail size={16} className={l ? 'text-stone-500' : 'text-zinc-500'}/>}
                      isLight={l}
                    />
                    <InputField 
                      label="WhatsApp de Denúncias/Moderação" 
                      value={config.supportWhatsapp} 
                      onChange={e => setConfig({...config, supportWhatsapp: e.target.value})} 
                      placeholder="244920000000" 
                      icon={<Phone size={16} className={l ? 'text-stone-500' : 'text-zinc-500'}/>}
                      mono
                      isLight={l}
                    />
                  </div>
                </div>
              </div>
            )}

            {/* TAB: MONETIZAÇÃO */}
            {activeTab === 'monetizacao' && (
              <div className="space-y-8 animate-in fade-in duration-500">
                <div className="flex items-center gap-3 mb-6">
                  <DollarIcon className="text-green-500" size={24} />
                  <h2 className={`text-xl font-black tracking-tight uppercase ${l ? 'text-stone-900' : 'text-white'}`}>Selos & Economia Kz</h2>
                </div>
                <p className={`text-xs mb-8 border-l-2 border-green-500 pl-3 ${l ? 'text-stone-600' : 'text-zinc-500'}`}>
                  Precificação instantânea para verificação de contas (selo azul), impulsionamento de posts e apoio a criadores.
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                  <PriceField label="Selo Azul (Verificação Única)" value={config.monetization.verifiedBadgeKz} onChange={v => handlePriceChange('verifiedBadgeKz', v)} color="border-blue-500/30" isLight={l} />
                  <PriceField label="Impulsionar Post / Dia (Boost)" value={config.monetization.promotedPostDailyKz} onChange={v => handlePriceChange('promotedPostDailyKz', v)} color="border-emerald-500/30" isLight={l} />
                  <PriceField label="Assinatura Criador / Mês" value={config.monetization.creatorSubscriptionKz} onChange={v => handlePriceChange('creatorSubscriptionKz', v)} color="border-purple-500/30" isLight={l} />
                  <div className={`p-5 rounded-2xl border border-orange-500/30 flex flex-col justify-between ${l ? 'bg-orange-50/50' : 'bg-black/50'}`}>
                    <label className={`text-[10px] uppercase font-black tracking-widest block mb-2 ${l ? 'text-stone-700' : 'text-zinc-400'}`}>Multiplicador de Alcance Boost</label>
                    <input 
                      type="number" 
                      value={config.monetization.boostMultiplier}
                      onChange={e => setConfig({...config, monetization: { ...config.monetization, boostMultiplier: Number(e.target.value) }})}
                      className={`bg-transparent w-full outline-none text-2xl font-black font-mono ${l ? 'text-stone-900' : 'text-white'}`}
                    />
                  </div>
                </div>
              </div>
            )}

            {/* TAB: MIDIA / VÍDEOS CURTOS */}
            {activeTab === 'midia' && (
              <div className="space-y-8 animate-in fade-in duration-500">
                <div className="flex items-center gap-3 mb-6">
                  <ImageIcon className="text-purple-500" size={24} />
                  <h2 className={`text-xl font-black tracking-tight uppercase ${l ? 'text-stone-900' : 'text-white'}`}>Limites do Feed / Reels</h2>
                </div>

                <div className="grid grid-cols-1 gap-6">
                  <div className={`p-6 rounded-2xl border ${l ? 'bg-stone-100 border-stone-300' : 'bg-zinc-900/50 border-zinc-800'}`}>
                    <h3 className={`font-bold text-xs uppercase tracking-widest mb-4 ${l ? 'text-stone-800' : 'text-white'}`}>Tamanho Máximo de Vídeo/Reel (MB)</h3>
                    <div className="flex gap-4">
                      {[100, 250, 500].map((size) => (
                        <button
                          key={size}
                          type="button"
                          onClick={() => setConfig({...config, maxVideoUploadMb: size})}
                          className={`flex-1 py-4 rounded-xl font-bold font-mono text-sm border transition-all ${
                            config.maxVideoUploadMb === size 
                              ? 'bg-purple-600/20 border-purple-500 text-purple-500 shadow-sm' 
                              : l ? 'bg-white border-stone-300 text-stone-600' : 'bg-black border-zinc-800 text-zinc-500'
                          }`}
                        >
                          {size} MB
                        </button>
                      ))}
                    </div>
                  </div>

                  <ToggleCard 
                    icon={<Share2 size={20} className={config.allowExternalSharing ? 'text-green-500' : 'text-zinc-500'} />}
                    title="Permitir Partilha Externa (Links/WhatsApp)"
                    description="Permite que os utilizadores partilhem reels e posts fora da plataforma com metadados ricos."
                    checked={config.allowExternalSharing}
                    onChange={(val) => setConfig({...config, allowExternalSharing: val})}
                    color="green"
                    isLight={l}
                  />
                </div>
              </div>
            )}

            {/* TAB: MODERAÇÃO E ACESSOS */}
            {activeTab === 'moderacao' && (
              <div className="space-y-8 animate-in fade-in duration-500">
                <div className="flex items-center gap-3 mb-6">
                  <ShieldAlert className="text-red-500" size={24} />
                  <h2 className={`text-xl font-black tracking-tight uppercase ${l ? 'text-stone-900' : 'text-white'}`}>Moderação & Spam Guard</h2>
                </div>

                <div className="space-y-6">
                  <ToggleCard 
                    icon={<Key size={20} className={config.autoApproveVerified ? 'text-green-500' : 'text-zinc-500'} />}
                    title="Auto-aprovar Publicações de Contas Verificadas"
                    description="Contas com selo azul saltam a fila de moderação IA de posts diários."
                    checked={config.autoApproveVerified}
                    onChange={(val) => setConfig({...config, autoApproveVerified: val})}
                    color="blue"
                    isLight={l}
                  />

                  <ToggleCard 
                    icon={<Settings size={20} className={config.maintenanceMode ? 'text-red-500' : 'text-zinc-500'} />}
                    title="Kill Switch (Manutenção da Rede Social)"
                    description="Congela o feed de todos os clientes e exibe aviso de atualização comunitária."
                    checked={config.maintenanceMode}
                    onChange={(val) => setConfig({...config, maintenanceMode: val})}
                    color="red"
                    isLight={l}
                  />

                  <div className={`p-6 rounded-2xl border ${l ? 'bg-red-50/50 border-red-200' : 'bg-red-900/10 border-red-900/30'}`}>
                    <div className="flex justify-between items-center">
                      <div>
                        <h3 className="font-bold text-red-500 text-sm uppercase tracking-widest">Teto Diário de Posts por Utilizador</h3>
                        <p className={`text-xs mt-1 max-w-md ${l ? 'text-stone-600' : 'text-zinc-500'}`}>Anti-flood e proteção contra bots de spam na timeline.</p>
                      </div>
                      <select 
                        value={config.maxDailyPostsPerUser}
                        onChange={e => setConfig({...config, maxDailyPostsPerUser: Number(e.target.value)})}
                        className={`border p-3 rounded-xl outline-none font-mono font-bold ${
                          l ? 'bg-white border-stone-300 text-stone-900' : 'bg-black border-red-900/50 text-white'
                        }`}
                      >
                        <option value={5}>Conservador (5/dia)</option>
                        <option value={15}>Padrão (15/dia)</option>
                        <option value={50}>Criador Ativo (50/dia)</option>
                        <option value={999}>Ilimitado</option>
                      </select>
                    </div>
                  </div>
                </div>
              </div>
            )}
            
          </div>
        </form>
      </div>
    </div>
  );
};

// --- COMPONENTES ATÓMICOS REUTILIZÁVEIS E TIPADOS (Luz Prédio Antigo) ---

const TabButton: React.FC<TabButtonProps> = ({ active, onClick, icon, label, isLight }) => (
  <button 
    type="button"
    onClick={onClick}
    className={`w-full flex items-center gap-3 p-4 rounded-2xl font-bold uppercase tracking-widest text-[10px] transition-all border ${
      active 
        ? isLight 
          ? 'bg-blue-100 border-blue-400 text-blue-900 translate-x-2'
          : 'bg-blue-600/10 border-blue-500/30 text-blue-400 translate-x-2' 
        : isLight
          ? 'bg-transparent border-transparent text-stone-500 hover:text-stone-900 hover:bg-stone-200/50 hover:translate-x-1'
          : 'bg-transparent border-transparent text-zinc-500 hover:text-zinc-300 hover:bg-zinc-900/50 hover:translate-x-1'
    }`}
  >
    {icon} {label}
  </button>
);

const InputField: React.FC<InputFieldProps> = ({ label, value, onChange, placeholder, icon, mono, isLight }) => (
  <div>
    <label className={`text-[10px] uppercase font-black tracking-widest mb-2 block ${isLight ? 'text-stone-600' : 'text-zinc-500'}`}>{label}</label>
    <div className={`flex items-center gap-3 border rounded-2xl p-4 transition-colors shadow-inner ${
      isLight ? 'bg-stone-50 border-stone-300 focus-within:border-blue-600' : 'bg-black border-zinc-800 focus-within:border-blue-500'
    }`}>
      {icon}
      <input 
        type="text" 
        value={value}
        onChange={onChange}
        className={`bg-transparent w-full outline-none text-sm ${isLight ? 'text-stone-900 placeholder-stone-400' : 'text-white placeholder-zinc-600'} ${mono ? 'font-mono' : ''}`}
        placeholder={placeholder}
      />
    </div>
  </div>
);

const PriceField: React.FC<PriceFieldProps> = ({ label, value, onChange, color, isLight }) => (
  <div className={`p-5 rounded-2xl border transition-colors ${color} ${
    isLight ? 'bg-stone-100/70 focus-within:bg-stone-200' : 'bg-black/50 focus-within:bg-zinc-900'
  }`}>
    <label className={`text-[10px] uppercase font-black tracking-widest mb-3 block ${isLight ? 'text-stone-700' : 'text-zinc-400'}`}>{label}</label>
    <div className="flex items-center gap-2">
      <span className={`font-bold ${isLight ? 'text-stone-500' : 'text-zinc-600'}`}>Kz</span>
      <input 
        type="number" 
        value={value}
        onChange={e => onChange(e.target.value)}
        className={`bg-transparent w-full outline-none text-2xl font-black font-mono ${isLight ? 'text-stone-900' : 'text-white'}`}
      />
    </div>
  </div>
);

const ToggleCard: React.FC<ToggleCardProps> = ({ icon, title, description, checked, onChange, color, isLight }) => {
  const isRed = color === 'red';
  const isBlue = color === 'blue';
  return (
    <div className={`p-6 rounded-2xl border transition-all flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6 ${
      checked 
        ? isRed 
          ? isLight ? 'bg-red-100 border-red-300 text-red-900' : 'bg-red-500/10 border-red-500/30'
          : isBlue
            ? isLight ? 'bg-blue-100 border-blue-300 text-blue-900' : 'bg-blue-500/10 border-blue-500/30'
            : isLight ? 'bg-green-100 border-green-300 text-green-900' : 'bg-green-500/10 border-green-500/30'
        : isLight ? 'bg-stone-100/70 border-stone-300' : 'bg-zinc-900/50 border-zinc-800'
    }`}>
      <div className="flex gap-4">
        <div className={`mt-1 shrink-0 ${checked ? (isRed ? 'text-red-500' : isBlue ? 'text-blue-500' : 'text-green-500') : 'text-zinc-500'}`}>
          {icon}
        </div>
        <div>
          <h3 className={`font-bold text-sm uppercase tracking-widest ${checked ? (isRed ? 'text-red-600' : isBlue ? 'text-blue-600' : 'text-green-600') : (isLight ? 'text-stone-900' : 'text-white')}`}>{title}</h3>
          <p className={`text-xs mt-2 max-w-lg leading-relaxed ${isLight ? 'text-stone-600' : 'text-zinc-500'}`}>{description}</p>
        </div>
      </div>
      
      <label className="relative inline-flex items-center cursor-pointer shrink-0">
        <input 
          type="checkbox" 
          className="sr-only peer" 
          checked={checked}
          onChange={e => onChange(e.target.checked)}
        />
        <div className={`w-14 h-7 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-6 after:w-6 after:transition-all ${
          isRed ? 'peer-checked:bg-red-500 bg-zinc-800' : isBlue ? 'peer-checked:bg-blue-500 bg-zinc-800' : 'peer-checked:bg-green-500 bg-zinc-800'
        }`}></div>
      </label>
    </div>
  );
};

export default AdminSettings;