import { useState, useEffect, useRef, useCallback } from 'react';
import { useLocation } from 'react-router-dom';

interface UseImmersiveHeaderOptions {
  /** Tempo em milissegundos antes de ocultar o cabeçalho (padrão: 2000ms) */
  hideDelayMs?: number;
  /** Mantém o cabeçalho visível enquanto um modal/menu estiver aberto */
  locked?: boolean;
}

/**
 * Controla o desaparecimento suave do cabeçalho após 2 segundos de imersão,
 * permitindo que o ecrã estique até ao topo (por trás da barra de estado/bateria)
 * sem texto invasivo, reaparecendo ao tocar/aproximar o topo ou puxar para cima.
 */
export function useImmersiveHeader({
  hideDelayMs = 2000,
  locked = false,
}: UseImmersiveHeaderOptions = {}) {
  const location = useLocation();
  const [isVisible, setIsVisible] = useState(true);
  const [isHovered, setIsHovered] = useState(false);

  const hideTimerRef = useRef<number | null>(null);
  const lastScrollYRef = useRef<number>(typeof window !== 'undefined' ? window.scrollY : 0);

  const clearHideTimer = useCallback(() => {
    if (hideTimerRef.current !== null) {
      window.clearTimeout(hideTimerRef.current);
      hideTimerRef.current = null;
    }
  }, []);

  const scheduleHide = useCallback(
    (delay = hideDelayMs) => {
      clearHideTimer();
      if (locked || isHovered) return;
      hideTimerRef.current = window.setTimeout(() => {
        setIsVisible(false);
        hideTimerRef.current = null;
      }, delay);
    },
    [clearHideTimer, hideDelayMs, isHovered, locked]
  );

  const reveal = useCallback(
    (delay = hideDelayMs) => {
      setIsVisible(true);
      scheduleHide(delay);
    },
    [hideDelayMs, scheduleHide]
  );

  // Reinicia visibilidade ao mudar de rota e inicia a contagem de 2s
  useEffect(() => {
    setIsVisible(true);
    scheduleHide(hideDelayMs);
    return clearHideTimer;
  }, [location.pathname, hideDelayMs, scheduleHide, clearHideTimer]);

  // Pausa o temporizador quando locked/hover está ativo e retoma ao libertar
  useEffect(() => {
    if (locked || isHovered) {
      clearHideTimer();
      setIsVisible(true);
      return;
    }
    if (isVisible) {
      scheduleHide(hideDelayMs);
    }
    return clearHideTimer;
  }, [locked, isHovered, isVisible, hideDelayMs, scheduleHide, clearHideTimer]);

  // Revela suavemente ao tocar no topo (telemóvel), aproximar o cursor do topo (PC) ou fazer scroll para cima
  useEffect(() => {
    const handlePointerDown = (e: PointerEvent) => {
      if (e.clientY <= 92) {
        reveal(Math.max(hideDelayMs, 2600));
      }
    };

    const handleMouseMove = (e: MouseEvent) => {
      if (e.clientY <= 72) {
        reveal(Math.max(hideDelayMs, 2400));
      }
    };

    const handleScroll = () => {
      const currentY = window.scrollY;
      const delta = currentY - lastScrollYRef.current;
      lastScrollYRef.current = currentY;

      if (delta < -18) {
        reveal(Math.max(hideDelayMs, 2400));
      } else if (delta > 24 && currentY > 60 && !locked && !isHovered) {
        clearHideTimer();
        setIsVisible(false);
      }
    };

    window.addEventListener('pointerdown', handlePointerDown, { passive: true });
    window.addEventListener('mousemove', handleMouseMove, { passive: true });
    window.addEventListener('scroll', handleScroll, { passive: true });

    return () => {
      window.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('scroll', handleScroll);
    };
  }, [reveal, clearHideTimer, hideDelayMs, locked, isHovered]);

  return {
    isVisible: locked || isVisible,
    reveal,
    bindHover: {
      onMouseEnter: () => setIsHovered(true),
      onMouseLeave: () => setIsHovered(false),
      onFocusCapture: () => setIsHovered(true),
      onBlurCapture: () => setIsHovered(false),
    },
  };
}
