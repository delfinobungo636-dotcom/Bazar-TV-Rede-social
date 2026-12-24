import React, { useState } from 'react';
import { Bot, Sparkles, Video, Save, Image as ImageIcon, Gauge, CheckCircle, Loader2, Star, Sun, Moon, Hash, Flame } from 'lucide-react';
import { db } from '../../../shared/services/firebase';
import { collection, addDoc, doc, setDoc, serverTimestamp } from 'firebase/firestore';
import { GoogleGenerativeAI } from "@google/generative-ai";

const GEMINI_API_KEY = import.meta.env.VITE_GEMINI_API_KEY || "";

const StudioAI = () => {
  // --- TEMA (DIA/NOITE) ---
  const [localLight, setLocalLight] = useState<boolean>(() => {
    const h = new Date().getHours();
    return h >= 6 && h < 18;
  });
  const l = localLight;

  const [loading, setLoading] = useState(false);
  const [aiGenerating, setAiGenerating] = useState(false);
  const [sendToHero, setSendToHero] = useState(false);
  
  const [clipData, setClipData] = useState({
    title: '',
    category: 'Entretenimento',
    description: '',
    thumbnailUrl: '',
    videoUrl: '',
    duration: '', 
    aiScore: 0,
    hashtags: '#BazarTV #Cabinda #Cortes'
  });

  const handleAIGenerate = async () => {
    if (!clipData.title) return alert("Escreva primeiro o tema ou título do corte!");
    if (!GEMINI_API_KEY) {
      return alert("Configure VITE_GEMINI_API_KEY no ficheiro .env para usar o gerador de legendas IA.");
    }
    
    setAiGenerating(true);
    
    try {
      const genAI = new GoogleGenerativeAI(GEMINI_API_KEY);
      const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });
      const prompt = `
        Aja como um gestor de tráfego pago, criador de conteúdo e especialista em Reels/TikTok virais em Angola.
        Crie uma legenda cativante, com ganchos fortes e call-to-action para o corte de vídeo intitulado "${clipData.title}" na categoria "${clipData.category}". 
        Inclua hashtags no final. 
        Depois da legenda, salte uma linha e escreva APENas um número entre 70 e 99 que represente o potencial viral (Viral Score) deste corte.
      `;

      const result = await model.generateContent(prompt);
      const response = result.response;
      const text = response.text();

      const lines = text.trim().split('\n').filter(line => line.trim() !== '');
      const scoreString = lines.pop()?.replace(/[^0-9]/g, '') || "88"; 
      const generatedDesc = lines.join('\n').trim(); 

      setClipData(prev => ({
        ...prev,
        description: generatedDesc,
        aiScore: parseInt(scoreString, 10)
      }));

    } catch (error: any) {
      console.error("Erro DETALHADO no Gemini:", error);
      alert(`Falha ao contactar a IA: ${error?.message || "Erro desconhecido."}`);
    } finally {
      setAiGenerating(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      // 1. Guarda no catálogo de cortes (clips)
      await addDoc(collection(db, 'clips'), {
        ...clipData,
        views: 0,
        likesCount: 0,
        type: 'clip',
        createdAt: serverTimestamp(),
        isTrending: clipData.aiScore > 90 
      });

      // 2. Destacar no Hero / Destaque Global se selecionado
      if (sendToHero) {
        await setDoc(doc(db, 'settings', 'hero_social'), {
          title: clipData.title,
          subtitle: clipData.description,
          buttonText: 'Ver Corte 🔥',
          mediaUrl: clipData.thumbnailUrl,
          updatedAt: serverTimestamp()
        }, { merge: true });
      }

      alert(sendToHero ? 'Corte publicado e destacado no topo da rede social! 🌟' : 'Magia feita! Corte adicionado ao feed da Bazar TV. 🎬');
      
      setClipData({ title: '', category: 'Entretenimento', description: '', thumbnailUrl: '', videoUrl: '', duration: '', aiScore: 0, hashtags: '#BazarTV #Cabinda' });
      setSendToHero(false);
      
    } catch (error) {
      console.error(error);
      alert('Erro ao guardar na Base de Dados (Firebase).');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={`min-h-screen p-4 md:p-8 font-sans transition-colors duration-500 ${
      l ? 'bg-[#f4f1ea] text-stone-900 selection:bg-purple-600/20' : 'bg-[#0f172a] text-white selection:bg-purple-500/30'
    }`}>
      <div className="max-w-6xl mx-auto">
        
        {/* HEADER */}
        <div className={`flex flex-col sm:flex-row justify-between items-start sm:items-end gap-6 mb-8 border-b pb-6 transition-colors ${
          l ? 'border-stone-300' : 'border-gray-800'
        }`}>
          <div>
            <h1 className="text-3xl sm:text-4xl font-black flex items-center gap-3 bg-gradient-to-r from-purple-400 to-pink-600 bg-clip-text text-transparent">
              <Bot size={40} className="text-purple-500 shrink-0" /> STUDIO AI // SOCIAL
            </h1>
            <p className={`mt-2 text-sm sm:text-lg ${l ? 'text-stone-600' : 'text-gray-400'}`}>
              Otimize ganchos, legendas virais e scoring de tráfego com o Google Gemini.
            </p>
          </div>

          <button
            type="button"
            onClick={() => setLocalLight(!l)}
            className={`px-4 py-3 rounded-2xl text-xs font-bold uppercase tracking-wider flex items-center gap-2 border transition-all shadow-sm ${
              l ? 'bg-amber-200/60 border-amber-400 text-amber-900 hover:bg-amber-200' : 'bg-gray-800 border-gray-700 text-amber-400 hover:border-gray-500'
            }`}
          >
            {l ? <Sun size={15} className="text-amber-600" /> : <Moon size={15} />}
            <span>{l ? 'Modo Dia' : 'Modo Noite'}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          
          {/* FORMULÁRIO */}
          <div className="lg:col-span-2">
            <form onSubmit={handleSave} className={`p-6 sm:p-8 rounded-[2.5rem] border shadow-2xl relative overflow-hidden transition-colors ${
              l ? 'bg-white border-stone-200 shadow-sm' : 'bg-[#1e293b] border-gray-700'
            }`}>
              <div className="absolute top-0 right-0 w-64 h-64 bg-purple-600/10 rounded-full blur-3xl -z-0 pointer-events-none" />

              <h2 className={`text-xl sm:text-2xl font-bold mb-8 flex items-center gap-2 relative z-10 ${l ? 'text-stone-900' : 'text-white'}`}>
                <Flame size={24} className="text-purple-500"/> Ficha do Corte / Post
              </h2>

              <div className="space-y-6 relative z-10">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <label className={`text-[10px] uppercase font-black tracking-widest mb-2 block ${l ? 'text-stone-500' : 'text-gray-400'}`}>Tema / Título do Corte</label>
                    <input 
                      type="text" required placeholder="Ex: Bastidores em Cabinda" 
                      className={`w-full border p-4 rounded-xl outline-none transition-all text-sm font-bold shadow-inner ${
                        l ? 'bg-stone-50 border-stone-300 text-stone-900 focus:border-purple-500' : 'bg-black border-gray-700 text-white focus:border-purple-500'
                      }`} 
                      value={clipData.title} onChange={e => setClipData({...clipData, title: e.target.value})} 
                    />
                  </div>
                  <div>
                    <label className={`text-[10px] uppercase font-black tracking-widest mb-2 block ${l ? 'text-stone-500' : 'text-gray-400'}`}>Categoria / Nicho</label>
                    <select 
                      className={`w-full border p-4 rounded-xl outline-none transition-all text-sm font-bold shadow-inner ${
                        l ? 'bg-stone-50 border-stone-300 text-stone-800 focus:border-purple-500' : 'bg-black border-gray-700 text-white focus:border-purple-500'
                      }`} 
                      value={clipData.category} onChange={e => setClipData({...clipData, category: e.target.value})}
                    >
                      <option value="Entretenimento">Entretenimento / Viral</option>
                      <option value="Musica">Música / Sessões</option>
                      <option value="Empreendedorismo">Negócios & Empreendedorismo</option>
                      <option value="Lifestyle">Lifestyle & Vlogs</option>
                      <option value="Desporto">Desporto / Futebol</option>
                    </select>
                  </div>
                </div>

                {/* CAIXA DE IA */}
                <div className={`p-6 rounded-2xl border shadow-inner transition-colors ${
                  l ? 'bg-purple-50 border-purple-200' : 'bg-gradient-to-br from-purple-900/40 to-blue-900/20 border-purple-500/30'
                }`}>
                  <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-4 gap-4">
                    <label className={`text-xs uppercase font-black tracking-widest flex items-center gap-2 ${l ? 'text-purple-700' : 'text-purple-300'}`}>
                      <Sparkles size={16}/> Legenda & Gancho Viral (IA)
                    </label>
                    <button 
                      type="button" onClick={handleAIGenerate} disabled={aiGenerating} 
                      className="w-full sm:w-auto bg-purple-600 hover:bg-purple-500 text-white px-5 py-2.5 rounded-full flex items-center justify-center gap-2 transition-all disabled:opacity-50 text-xs font-black uppercase tracking-wider shadow-lg shadow-purple-900/40 cursor-pointer"
                    >
                      {aiGenerating ? <Loader2 size={16} className="animate-spin" /> : <Bot size={16} />}
                      {aiGenerating ? 'Gerando...' : 'Gerar com Gemini'}
                    </button>
                  </div>
                  <textarea 
                    rows={5} required 
                    className={`w-full border p-4 rounded-xl outline-none transition-colors resize-y leading-relaxed text-sm font-medium ${
                      l ? 'bg-white border-purple-200 text-stone-800' : 'bg-black/60 border-purple-500/20 text-gray-100'
                    }`} 
                    placeholder="Clique em gerar para o Gemini criar legenda otimizada para o feed..." 
                    value={clipData.description} onChange={e => setClipData({...clipData, description: e.target.value})} 
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <label className={`text-[10px] uppercase font-black tracking-widest mb-2 block ${l ? 'text-stone-500' : 'text-gray-400'}`}>Capa Vertical (Thumbnail URL)</label>
                    <div className={`flex items-center gap-3 border rounded-xl p-3 transition-colors ${
                      l ? 'bg-stone-50 border-stone-300 focus-within:border-purple-500' : 'bg-black border-gray-700 focus-within:border-purple-500'
                    }`}>
                      <ImageIcon size={18} className={l ? 'text-stone-400' : 'text-gray-500'}/>
                      <input 
                        type="url" required 
                        className={`bg-transparent w-full outline-none text-xs font-mono ${l ? 'text-stone-900 placeholder:text-stone-400' : 'text-white placeholder:text-gray-600'}`} 
                        placeholder="https://..." value={clipData.thumbnailUrl} onChange={e => setClipData({...clipData, thumbnailUrl: e.target.value})} 
                      />
                    </div>
                  </div>
                  <div>
                    <label className={`text-[10px] uppercase font-black tracking-widest mb-2 block ${l ? 'text-stone-500' : 'text-gray-400'}`}>Ficheiro Vídeo (MP4 / CDN URL)</label>
                    <div className={`flex items-center gap-3 border rounded-xl p-3 transition-colors ${
                      l ? 'bg-stone-50 border-stone-300 focus-within:border-purple-500' : 'bg-black border-gray-700 focus-within:border-purple-500'
                    }`}>
                      <Video size={18} className={l ? 'text-stone-400' : 'text-gray-500'}/>
                      <input 
                        type="url" required 
                        className={`bg-transparent w-full outline-none text-xs font-mono ${l ? 'text-stone-900 placeholder:text-stone-400' : 'text-white placeholder:text-gray-600'}`} 
                        placeholder="https://cdn.bazar.tv/..." value={clipData.videoUrl} onChange={e => setClipData({...clipData, videoUrl: e.target.value})} 
                      />
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-6 pt-2">
                  <div>
                    <label className={`text-[10px] uppercase font-black tracking-widest mb-2 block ${l ? 'text-stone-500' : 'text-gray-400'}`}>Duração</label>
                    <input 
                      type="text" placeholder="00:45" 
                      className={`w-full border p-3 rounded-xl outline-none font-mono text-xs ${l ? 'bg-stone-50 border-stone-300 text-stone-900' : 'bg-black border-gray-700 text-white'}`} 
                      value={clipData.duration} onChange={e => setClipData({...clipData, duration: e.target.value})}
                    />
                  </div>
                  <div>
                    <label className={`text-[10px] uppercase font-black tracking-widest mb-2 block ${l ? 'text-stone-500' : 'text-gray-400'}`}>Hashtags Principais</label>
                    <input 
                      type="text" placeholder="#BazarTV #Cabinda" 
                      className={`w-full border p-3 rounded-xl outline-none text-xs font-mono ${l ? 'bg-stone-50 border-stone-300 text-stone-900' : 'bg-black border-gray-700 text-white'}`} 
                      value={clipData.hashtags} onChange={e => setClipData({...clipData, hashtags: e.target.value})}
                    />
                  </div>
                </div>

                <div className={`p-4 rounded-xl border transition-all cursor-pointer ${
                  sendToHero 
                    ? (l ? 'bg-blue-50 border-blue-400' : 'bg-blue-500/10 border-blue-500/50') 
                    : (l ? 'bg-stone-50 border-stone-200 hover:border-stone-300' : 'bg-black/50 border-gray-700 hover:border-gray-600')
                }`} onClick={() => setSendToHero(!sendToHero)}>
                  <label className="flex items-center gap-3 cursor-pointer">
                    <input 
                      type="checkbox" 
                      className="w-5 h-5 accent-blue-500 rounded cursor-pointer pointer-events-none"
                      checked={sendToHero}
                      onChange={() => {}}
                    />
                    <div>
                      <span className={`font-bold flex items-center gap-2 text-sm ${
                        sendToHero ? (l ? 'text-blue-700' : 'text-blue-400') : (l ? 'text-stone-700' : 'text-gray-300')
                      }`}>
                        <Star size={16} className={sendToHero ? "fill-blue-400 text-blue-400" : ""} /> 
                        Fixar no Topo da Rede Social (Hero)
                      </span>
                      <p className={`text-[11px] mt-0.5 ${l ? 'text-stone-500' : 'text-gray-500'}`}>
                        Exibe este destaque em destaque na página inicial da app/feed.
                      </p>
                    </div>
                  </label>
                </div>

                <button 
                  type="submit" disabled={loading} 
                  className="w-full bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-500 hover:to-pink-500 text-white font-black text-sm uppercase tracking-widest py-4 rounded-2xl shadow-xl shadow-purple-900/40 transition-all flex items-center justify-center gap-3 hover:scale-[1.01] mt-6 cursor-pointer"
                >
                  {loading ? <><Loader2 className="animate-spin w-5 h-5" /> A Publicar...</> : <><Save size={20} /> {sendToHero ? 'Publicar & Fixar ⭐' : 'Publicar Corte'}</>}
                </button>

              </div>
            </form>
          </div>

          {/* PAINEL LATERAL (SCORE & PREVIEW VERTICAL) */}
          <div className="lg:col-span-1 space-y-8">
            <div className={`p-8 rounded-[2.5rem] border flex flex-col items-center justify-center text-center relative overflow-hidden shadow-xl h-[325px] transition-colors ${
              l ? 'bg-white border-stone-200' : 'bg-[#1e293b] border-gray-700'
            }`}>
              <div className="absolute inset-0 bg-gradient-to-b from-purple-500/10 to-transparent opacity-50" />
              <Gauge size={56} className={`mb-4 transition-all duration-700 relative z-10 ${clipData.aiScore > 0 ? (l ? 'text-green-600 scale-110' : 'text-green-400 scale-110') : 'text-gray-600'}`} />
              <h3 className={`font-bold uppercase text-xs tracking-widest mb-1 relative z-10 ${l ? 'text-stone-500' : 'text-gray-400'}`}>Viral Score (Gemini)</h3>
              <p className={`text-6xl font-black transition-all duration-1000 relative z-10 ${clipData.aiScore > 0 ? (l ? 'text-stone-900' : 'text-white') : 'text-gray-700'}`}>
                {clipData.aiScore}%
              </p>
              {clipData.aiScore > 90 && (
                <span className="mt-4 bg-green-500/20 text-green-500 text-xs font-bold px-4 py-1.5 rounded-full border border-green-500/50 flex items-center gap-1.5 animate-fadeIn relative z-10">
                  <CheckCircle size={14}/> Top Viral Potential
                </span>
              )}
            </div>

            {/* PREVIEW VERTICAL (REELS/TIKTOK STYLE) */}
            <div className={`p-5 rounded-[2.5rem] border text-center shadow-xl transition-colors ${
              l ? 'bg-white border-stone-200' : 'bg-[#1e293b] border-gray-700'
            }`}>
              <p className={`text-[10px] uppercase font-bold mb-4 tracking-widest flex items-center justify-center gap-2 ${l ? 'text-stone-500' : 'text-gray-400'}`}>
                <ImageIcon size={14}/> Preview Vertical (9:16)
              </p>
              {clipData.thumbnailUrl ? (
                <img src={clipData.thumbnailUrl} alt="Preview" className={`w-full h-[360px] object-cover rounded-2xl shadow-inner border ${l ? 'border-stone-200' : 'border-gray-800'}`} />
              ) : (
                <div className={`w-full h-[360px] rounded-2xl flex flex-col items-center justify-center border-2 border-dashed ${
                  l ? 'bg-stone-50 border-stone-300 text-stone-400' : 'bg-black border-gray-700 text-gray-500'
                }`}>
                  <ImageIcon size={40} className="mb-2 opacity-50"/>
                  <span className="text-xs px-6">Insira o link da capa vertical</span>
                </div>
              )}
            </div>
          </div>

        </div>
      </div>
    </div>
  );
};

export default StudioAI;