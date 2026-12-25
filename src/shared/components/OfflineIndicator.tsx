import React from 'react';
import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed top-3 left-1/2 -translate-x-1/2 z-[1200] flex items-center gap-2 px-4 py-2 rounded-full bg-zinc-950/95 border border-red-500/40 text-white text-xs font-semibold shadow-2xl backdrop-blur-md"
      style={{ marginTop: 'env(safe-area-inset-top, 0px)' }}
    >
      <WifiOff size={14} className="text-red-500 shrink-0" />
      <span>Sem ligação à internet — modo offline ativo</span>
    </div>
  );
};

export default OfflineIndicator;
