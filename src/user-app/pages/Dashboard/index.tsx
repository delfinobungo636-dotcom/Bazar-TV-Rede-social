import React, { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../../modules/auth/auth.hooks';
import { Loader2 } from 'lucide-react';

export default function Dashboard() {
  const navigate = useNavigate();
  const { user } = useAuth();

  useEffect(() => {
    // Redireciona automaticamente para o Feed de Clips oficial da Bazar TV
    navigate('/clips', { replace: true });
  }, [navigate]);

  return (
    <div className="min-h-screen bg-black flex flex-col items-center justify-center text-white p-6">
      <div className="flex flex-col items-center gap-4">
        <h1 className="text-2xl font-black tracking-tighter text-red-600">
          BAZAR<span className="text-white">TV</span>
        </h1>
        <div className="flex items-center gap-2 text-zinc-400 text-xs">
          <Loader2 size={16} className="animate-spin text-red-500" />
          <span>A carregar o teu feed social...</span>
        </div>
      </div>
    </div>
  );
}