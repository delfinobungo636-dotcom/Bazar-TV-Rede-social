import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Facebook, Instagram, Twitter, Youtube } from 'lucide-react';

const useTimeBasedTheme = (): boolean => {
  const [isDayTime, setIsDayTime] = useState<boolean>(true);
  useEffect(() => {
    const checkTime = () => {
      const hour = new Date().getHours();
      setIsDayTime(hour >= 6 && hour < 19);
    };
    checkTime();
    const interval = setInterval(checkTime, 60000);
    return () => clearInterval(interval);
  }, []);
  return isDayTime;
};

const Footer = () => {
  const navigate = useNavigate();
  const isDay = useTimeBasedTheme();

  // Função auxiliar para navegar e puxar o ecrã para o topo
  const handleNavigation = (path: string) => {
    navigate(path);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Preto puro OLED glassmorphism (bg-black/90 com blur e borda subtil) vs claro limpo
  const footerBg = isDay 
    ? 'bg-stone-100/90 text-stone-800 border-stone-200' 
    : 'bg-black/90 text-zinc-300 border-white/10 backdrop-blur-xl shadow-[0_-20px_50px_rgba(0,0,0,0.95)]';

  const headingText = isDay ? 'text-stone-900' : 'text-white';
  const mutedText = isDay ? 'text-stone-500' : 'text-zinc-400';
  const borderTop = isDay ? 'border-stone-200' : 'border-white/10';
  const iconBg = isDay 
    ? 'bg-stone-200/70 text-stone-700 hover:bg-red-600 hover:text-white' 
    : 'bg-white/10 text-white hover:bg-red-600 border border-white/10';

  return (
    <footer className={`relative z-10 border-t py-12 px-6 md:px-20 mt-20 w-full transition-colors duration-500 ${footerBg}`}>
      <div className="max-w-7xl mx-auto grid grid-cols-1 md:grid-cols-4 gap-8 mb-8">
        
        <div>
          <h3 className="text-xl font-bold mb-4 text-red-600">BAZAR TV</h3>
          <p className={`${mutedText} text-sm`}>A primeira rede social de cortes, destaques e lives de Angola. Feita para criadores e fãs.</p>
        </div>
        
        <div>
          <h4 className={`font-bold ${headingText} mb-4`}>Links Rápidos</h4>
          <ul className={`space-y-2 ${mutedText} text-sm`}>
            <li><button onClick={() => handleNavigation('/conta')} className="hover:text-red-500 transition-colors cursor-pointer block">Conta</button></li>
            <li><button onClick={() => handleNavigation('/ajuda')} className="hover:text-red-500 transition-colors cursor-pointer block">Ajuda / Suporte</button></li>
            <li><button onClick={() => handleNavigation('/termos-de-uso')} className="hover:text-red-500 transition-colors cursor-pointer block">Termos de Uso</button></li>
            <li><button onClick={() => handleNavigation('/privacidade')} className="hover:text-red-500 transition-colors cursor-pointer block">Privacidade</button></li>
          </ul>
        </div>
        
        <div>
          <h4 className={`font-bold ${headingText} mb-4`}>Descobrir</h4>
          <ul className={`space-y-2 ${mutedText} text-sm`}>
            <li><button onClick={() => handleNavigation('/clips')} className="hover:text-red-500 transition-colors cursor-pointer block">Feed de Cortes</button></li>
            <li><button onClick={() => handleNavigation('/criadores')} className="hover:text-red-500 transition-colors cursor-pointer block">Criadores em Alta</button></li>
            <li><button onClick={() => handleNavigation('/lives')} className="hover:text-red-500 transition-colors cursor-pointer block">Lives</button></li>
            <li><button onClick={() => handleNavigation('/grupos')} className="hover:text-red-500 transition-colors cursor-pointer block">Grupos & Comunidades</button></li>
          </ul>
        </div>
        
        <div>
          <h4 className={`font-bold ${headingText} mb-4`}>Redes Sociais</h4>
          <div className="flex gap-4">
             <a href="https://www.facebook.com/share/1QL9UHLbYZ/?mibextid=wwXIfr" target="_blank" rel="noopener noreferrer" className={`p-2 rounded-full transition ${iconBg}`}>
               <Facebook size={20}/>
             </a>
             <a href="https://www.instagram.com/bazar_tv_?igsh=NHduYm1vYmJwNnpk" target="_blank" rel="noopener noreferrer" className={`p-2 rounded-full transition ${iconBg}`}>
               <Instagram size={20}/>
             </a>
             <a href="#" className={`p-2 rounded-full transition ${iconBg}`}>
               <Twitter size={20}/>
             </a>
             <a href="#" className={`p-2 rounded-full transition ${iconBg}`}>
               <Youtube size={20}/>
             </a>
          </div>
        </div>

      </div>
      
      <div className={`text-center ${mutedText} text-xs border-t ${borderTop} pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 max-w-7xl mx-auto`}>
        <span>© 2026 Bazar TV Angola. Todos os direitos reservados.</span>
        <span className="text-[10px] opacity-70">Cabinda • Luanda</span>
      </div>
    </footer>
  );
};

export default Footer;