import React, { useState } from 'react';
import { Outlet } from 'react-router-dom';
import AdminSidebar from './AdminSidebar';
import BazarAdminAssistant from '../BazarAdminAssistant';
import { Menu, X } from 'lucide-react';

const AdminLayout = () => {
  const [isSidebarOpen, setIsSidebarOpen] = useState<boolean>(false);

  return (
    <div className="flex min-h-screen bg-[#050505] font-sans selection:bg-blue-500/30 relative overflow-hidden">
      
      {/* Botão Mobile Flutuante - Estilo App Nativo */}
      <button 
        onClick={() => setIsSidebarOpen(!isSidebarOpen)} 
        className="fixed top-4 right-4 z-[60] p-2.5 bg-zinc-900 border border-zinc-700 rounded-xl md:hidden text-white shadow-xl transition-transform active:scale-90 flex items-center justify-center backdrop-blur-md"
        aria-label="Alternar Menu"
      >
        {isSidebarOpen ? <X size={22} /> : <Menu size={22} />}
      </button>

      {/* Overlay Escuro para Mobile quando a Sidebar está aberta */}
      {isSidebarOpen && (
        <div 
          className="fixed inset-0 bg-black/60 backdrop-blur-sm z-30 md:hidden transition-opacity duration-300"
          onClick={() => setIsSidebarOpen(false)}
        />
      )}

      {/* Sidebar Integrada com a Lógica de Dia/Noite e Layout Esticado */}
      <AdminSidebar isOpen={isSidebarOpen} setIsOpen={setIsSidebarOpen} />

      {/* Área Principal - Onde renderizam as Páginas */}
      <main className="flex-1 md:ml-72 transition-all duration-500 relative min-h-screen flex flex-col w-full h-full overflow-y-auto">
        <div className="flex-1 w-full h-full relative">
          <Outlet />
        </div>
      </main>

      {/* Assistente IA Global do Admin */}
      <div className="fixed bottom-6 right-6 z-[100] drop-shadow-2xl">
        <BazarAdminAssistant />
      </div>

    </div>
  );
};

export default AdminLayout;