import React, { useState } from 'react';
import Navbar from '../components/layout/Navbar';
import Footer from '../components/layout/Footer';
import HeroSection from '../components/HeroSection';
import LoginModal from '../components/modals/LoginModal';
import RegisterModal from '../components/modals/RegisterModal';
import PlansModal from '../components/modals/PlansModal';

const Home = () => {
  const [showLogin, setShowLogin] = useState(false);
  const [showRegister, setShowRegister] = useState(false);
  const [showPlansModal, setShowPlansModal] = useState(false);

  const handlePlanSelected = (plan: any) => {
    console.log("Plano escolhido:", plan);
    setShowPlansModal(false);
    setShowRegister(true);
  };

  return (
    <div className="min-h-[100dvh] bg-[#141414] text-white font-sans overflow-x-clip flex flex-col justify-between selection:bg-red-600/30">
      
      {/* 1. Barra de Navegação Imersiva (some após 2s para ecrã cheio até ao topo) */}
      <Navbar 
        onOpenLogin={() => setShowLogin(true)} 
        onOpenPlans={() => setShowPlansModal(true)}
        locked={showLogin || showRegister || showPlansModal}
      />

      {/* 2. Hero Section (Preenche o topo com o visual de impacto) */}
      <main className="flex-1 w-full flex flex-col">
        <HeroSection onStart={() => setShowPlansModal(true)} />
        
        {/* Secção opcional de pré-visualização rápida da rede social (evita o vazio antes do footer) */}
        <section className="py-16 px-4 md:px-12 max-w-7xl mx-auto w-full text-center">
          <p className="text-xs font-mono uppercase tracking-[0.2em] text-red-500 mb-2">Ecossistema Social</p>
          <h2 className="text-2xl md:text-3xl font-black tracking-tight mb-4">Criadores, Lives e Cortes a Rolar 24/7</h2>
          <p className="text-sm text-zinc-400 max-w-lg mx-auto">
             Junta-te à comunidade, publica os teus melhores momentos verticais e interage em tempo real.
          </p>
        </section>
      </main>

      {/* 3. Rodapé colado no fundo com flex-col/justify-between */}
      <Footer />

      {/* --- MODAIS --- */}
      {showPlansModal && (
        <PlansModal 
          isOpen={showPlansModal}
          onClose={() => setShowPlansModal(false)}
          onSelectPlan={handlePlanSelected}
        />
      )}

      {showLogin && (
        <LoginModal 
          isOpen={showLogin} 
          onClose={() => setShowLogin(false)} 
          onSwitchToRegister={() => { setShowLogin(false); setShowRegister(true); }}
        />
      )}
      
      {showRegister && (
        <RegisterModal 
          isOpen={showRegister} 
          onClose={() => setShowRegister(false)}
          onSwitchToLogin={() => { setShowRegister(false); setShowLogin(true); }}
        />
      )}
    </div>
  );
};

export default Home;