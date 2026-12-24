// ==========================================
// mediaPlayback.ts — Serviço de Gestão de Reprodução e Buffer
// ==========================================

export type PlaybackPriority = 'active' | 'nearby' | 'distant';

export interface PlaybackPolicy {
  preload: 'auto' | 'metadata' | 'none';
  shouldPlay: boolean;
  muted: boolean;
}

export function getPlaybackPolicy(
  priority: PlaybackPriority,
  isActive: boolean,
  soundEnabled: boolean
): PlaybackPolicy {
  if (priority === 'distant') {
    return {
      preload: 'none',
      shouldPlay: false,
      muted: true,
    };
  }

  if (priority === 'nearby') {
    return {
      preload: 'metadata',
      shouldPlay: false,
      muted: true,
    };
  }

  return {
    // Começar com metadata reduz o carregamento inicial agressivo
    // O browser busca o resto suavemente, focando no vídeo 'active'
    preload: 'metadata',
    shouldPlay: isActive,
    muted: !soundEnabled,
  };
}

export function safelyPauseMedia(
  element: HTMLMediaElement | null | undefined
): void {
  if (!element) return;

  try {
    element.pause();
  } catch (error) {
    console.warn('Não foi possível pausar o media:', error);
  }
}

export async function safelyPlayMedia(
  element: HTMLMediaElement | null | undefined
): Promise<boolean> {
  if (!element) return false;

  try {
    await element.play();
    return true;
  } catch {
    // O browser pode bloquear reprodução automática (Autoplay Policy)
    // O utilizador poderá iniciar o vídeo com um toque no ecrã.
    return false;
  }
}

export function formatMediaDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';

  const totalSeconds = Math.floor(seconds);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const remainingSeconds = totalSeconds % 60;

  const pad = (value: number) => String(value).padStart(2, '0');

  if (hours > 0) {
    return `${hours}:${pad(minutes)}:${pad(remainingSeconds)}`;
  }

  return `${minutes}:${pad(remainingSeconds)}`;
}

export function isSupportedVideoUrl(url?: string): boolean {
  if (!url) return false;

  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}