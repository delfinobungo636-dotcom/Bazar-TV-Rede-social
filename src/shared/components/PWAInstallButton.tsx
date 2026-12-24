import React, { useState } from 'react';
import { ArrowDownToLine, Share, PlusSquare, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

const FIRST_VISIT_KEY = 'bazar_pwa_first_visit_done';

interface PWAInstallButtonProps {
  /** Exibir apenas na primeira visita de quem ainda não instalou a app */
  firstVisitOnly?: boolean;
  className?: string;
}

/**
 * Seta discreta de download para a Landing Page:
 * - Aparece apenas para visitantes que ainda não instalaram a app (e na primeira visita se firstVisitOnly=true).
 * - Em Android/Chrome/Edge dispara a transferência/instalação direta com 1 clique.
 * - Em iOS Safari (onde a Apple exige Partilhar -> Ecrã Principal) mostra instruções rápidas uma única vez.
 */
export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  firstVisitOnly = true,
  className = '',
}) => {
  const { isInstallable, isInstalled, isIOS, promptInstall } = usePWAInstall();
  const [dismissed, setDismissed] = useState<boolean>(() => {
    if (!firstVisitOnly || typeof window === 'undefined') return false;
    return localStorage.getItem(FIRST_VISIT_KEY) === '1';
  });
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  const markSeen = () => {
    if (typeof window !== 'undefined') {
      localStorage.setItem(FIRST_VISIT_KEY, '1');
    }
    setDismissed(true);
  };

  // Nunca aparece se já estiver instalado ou se o visitante já interagiu antes
  if (isInstalled || dismissed) return null;
  // Só aparece quando há suporte real a download direto (Chromium) ou guia iOS Safari
  if (!isInstallable && !isIOS) return null;

  const handleClick = async () => {
    if (isInstallable) {
      const accepted = await promptInstall();
      if (accepted) markSeen();
      return;
    }
    if (isIOS) {
      setShowIOSGuide(true);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className={`min-h-[40px] min-w-[40px] flex items-center justify-center rounded-full bg-white/10 hover:bg-white/20 text-white backdrop-blur-md border border-white/15 transition-all active:scale-95 ${className}`}
        title="Baixar Bazar Social"
        aria-label="Baixar Bazar Social"
      >
        <ArrowDownToLine size={18} />
      </button>

      {showIOSGuide && (
        <div
          className="fixed inset-0 z-[999] bg-black/80 backdrop-blur-md flex items-end sm:items-center justify-center p-4"
          onClick={() => {
            setShowIOSGuide(false);
            markSeen();
          }}
        >
          <div
            className="w-full max-w-sm bg-zinc-950 border border-white/15 rounded-3xl p-5 text-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2.5">
                <img
                  src="/apple-touch-icon.png"
                  alt="Bazar Social"
                  className="w-10 h-10 rounded-xl border border-white/10"
                />
                <div>
                  <h3 className="font-bold text-base tracking-tight">Baixar Bazar Social</h3>
                  <p className="text-xs text-zinc-400">Abrir em ecrã inteiro no iPhone</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowIOSGuide(false);
                  markSeen();
                }}
                className="p-2 rounded-full bg-white/10 hover:bg-white/20 text-zinc-300"
                aria-label="Fechar"
              >
                <X size={16} />
              </button>
            </div>

            <ol className="space-y-2.5 text-sm text-zinc-200 mt-4">
              <li className="flex items-center gap-3 bg-white/5 p-3 rounded-2xl">
                <span className="w-7 h-7 rounded-full bg-red-600/20 text-red-400 flex items-center justify-center shrink-0">
                  <Share size={15} />
                </span>
                <span>
                  Toque em <strong>Partilhar</strong> na barra inferior do Safari.
                </span>
              </li>
              <li className="flex items-center gap-3 bg-white/5 p-3 rounded-2xl">
                <span className="w-7 h-7 rounded-full bg-red-600/20 text-red-400 flex items-center justify-center shrink-0">
                  <PlusSquare size={15} />
                </span>
                <span>
                  Selecione <strong>Adicionar ao ecrã principal</strong>.
                </span>
              </li>
            </ol>

            <button
              type="button"
              onClick={() => {
                setShowIOSGuide(false);
                markSeen();
              }}
              className="mt-4 w-full py-2.5 rounded-full bg-red-600 hover:bg-red-700 font-bold text-sm text-white transition-colors"
            >
              Entendido
            </button>
          </div>
        </div>
      )}
    </>
  );
};

export default PWAInstallButton;
