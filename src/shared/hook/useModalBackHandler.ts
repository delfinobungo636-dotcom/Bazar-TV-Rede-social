import { useEffect, useRef } from 'react';

let modalStackSeq = 0;

/**
 * Sincroniza qualquer modal full-screen ou Story com a History API (popstate).
 * Quando o utilizador carrega no botão físico/gesto "Voltar" do telemóvel ou navegador,
 * fecha exatamente o modal ativo mantendo o utilizador no mesmo ecrã e posição de scroll.
 */
export function useModalBackHandler(
  isOpen: boolean,
  onClose: () => void,
  modalKey = 'bazar-modal'
): void {
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const pushedTokenRef = useRef<string | null>(null);
  const closedByPopstateRef = useRef(false);

  useEffect(() => {
    if (!isOpen || typeof window === 'undefined') return;

    const token = `${modalKey}:${++modalStackSeq}`;
    pushedTokenRef.current = token;
    closedByPopstateRef.current = false;

    const currentState =
      window.history.state && typeof window.history.state === 'object'
        ? window.history.state
        : {};

    try {
      window.history.pushState(
        { ...currentState, __bazarModalToken: token },
        '',
        window.location.href
      );
    } catch {
      // Alguns ambientes sandbox restringem pushState com href complexo
      try {
        window.history.pushState({ ...currentState, __bazarModalToken: token }, '');
      } catch {
        pushedTokenRef.current = null;
      }
    }

    const handlePopState = () => {
      if (pushedTokenRef.current === token) {
        closedByPopstateRef.current = true;
        pushedTokenRef.current = null;
        onCloseRef.current();
      }
    };

    window.addEventListener('popstate', handlePopState);

    return () => {
      window.removeEventListener('popstate', handlePopState);
      // Se o modal foi fechado pelo botão "X" / UI (e não pelo gesto voltar),
      // remove apenas a entrada de histórico que este modal empilhou.
      if (
        pushedTokenRef.current === token &&
        !closedByPopstateRef.current &&
        window.history.state?.__bazarModalToken === token
      ) {
        pushedTokenRef.current = null;
        try {
          window.history.back();
        } catch {
          // Ignora erro de navegação
        }
      } else {
        pushedTokenRef.current = null;
      }
    };
  }, [isOpen, modalKey]);
}

export default useModalBackHandler;
