import React, { useId } from 'react';

export interface BazarSocialLogoProps {
  /** 'dark' para fundos escuros (texto BAZAR branco), 'light' para fundos claros (texto BAZAR escuro) */
  variant?: 'dark' | 'light';
  /** Tamanho pré-definido */
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'hero';
  /** Mostra apenas o monograma "S" dinâmico para favicons/ícones compactos */
  iconOnly?: boolean;
  className?: string;
}

const SIZE_MAP: Record<NonNullable<BazarSocialLogoProps['size']>, string> = {
  xs: 'h-6',
  sm: 'h-7',
  md: 'h-9',
  lg: 'h-12',
  hero: 'h-16 md:h-20',
};

/**
 * Logótipo oficial vetorial de **Bazar Social**.
 * Apresenta a palavra BAZAR com tipografia forte e limpa, acompanhada de um "S"
 * vermelho vibrante e dinâmico cuja cauda recua e contorna a palavra em swoosh fluido.
 * Nunca escreve "Social" por extenso dentro do símbolo.
 */
export const BazarSocialLogo: React.FC<BazarSocialLogoProps> = ({
  variant = 'dark',
  size = 'md',
  iconOnly = false,
  className = '',
}) => {
  const uid = useId().replace(/:/g, '');
  const gradS = `bazar-s-grad-${uid}`;
  const gradSwoosh = `bazar-swoosh-${uid}`;
  const glowId = `bazar-glow-${uid}`;

  const wordFill = variant === 'light' ? '#111113' : '#FFFFFF';
  const heightClass = SIZE_MAP[size];

  if (iconOnly) {
    return (
      <svg
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={`${heightClass} w-auto select-none shrink-0 ${className}`}
        role="img"
        aria-label="Bazar Social"
      >
        <defs>
          <linearGradient id={gradS} x1="10" y1="6" x2="54" y2="58" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FF3B30" />
            <stop offset="52%" stopColor="#E11D2E" />
            <stop offset="100%" stopColor="#991B1B" />
          </linearGradient>
          <filter id={glowId} x="-20%" y="-20%" width="140%" height="140%">
            <feDropShadow dx="0" dy="2" stdDeviation="2.5" floodColor="#EF4444" floodOpacity="0.45" />
          </filter>
        </defs>
        <rect width="64" height="64" rx="16" fill="#0B0B0D" />
        <path
          d="M46.5 16.5C41.8 11.4 33.4 10.6 25.5 13.6C18.5 16.2 15.2 21.6 17.5 26.8C19.6 31.5 26.1 32.7 32.5 34.1C39.2 35.6 43.2 37.8 42.1 42.3C40.9 47.2 33.5 49.4 25.8 47.4C21.2 46.2 17.4 43.8 14.5 41.2L10.8 47.4C15.1 51.3 21.8 54 29.2 54C41.4 54 50.4 47.7 51.4 38.8C52.3 30.8 45.7 27.6 36.8 25.7C30.4 24.3 26.8 23.1 27.4 20.1C28 17.2 33.4 16.2 38.8 17.9C41.8 18.8 44.3 20.2 46.1 21.7L49.5 15.8C48.6 15.9 47.5 16.1 46.5 16.5Z"
          fill={`url(#${gradS})`}
          filter={`url(#${glowId})`}
        />
        <path
          d="M11 49.5C22 55.8 39.5 55.6 52.5 46.5"
          stroke="#FF5A4F"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeOpacity="0.85"
        />
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 248 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`${heightClass} w-auto select-none shrink-0 ${className}`}
      role="img"
      aria-label="Bazar Social"
    >
      <defs>
        <linearGradient id={gradS} x1="176" y1="6" x2="238" y2="54" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FF3B30" />
          <stop offset="50%" stopColor="#E11D2E" />
          <stop offset="100%" stopColor="#B91C1C" />
        </linearGradient>
        <linearGradient id={gradSwoosh} x1="226" y1="45" x2="8" y2="54" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#EF4444" stopOpacity="1" />
          <stop offset="58%" stopColor="#FF453A" stopOpacity="0.92" />
          <stop offset="100%" stopColor="#EF4444" stopOpacity="0.18" />
        </linearGradient>
        <filter id={glowId} x="-15%" y="-20%" width="135%" height="145%">
          <feDropShadow dx="0" dy="1.5" stdDeviation="2.2" floodColor="#EF4444" floodOpacity="0.45" />
        </filter>
      </defs>

      {/* Arco superior subtil que nasce do topo do S e embala a palavra BAZAR */}
      <path
        d="M212 10.5C186 4.2 128 3.2 54 9.5C36 11 21 13.2 12 15.2"
        stroke={`url(#${gradSwoosh})`}
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeOpacity="0.45"
      />

      {/* Tipografia geométrica forte e limpa: BAZAR */}
      <text
        x="10"
        y="42"
        fill={wordFill}
        fontFamily="'Plus Jakarta Sans', 'Outfit', 'Montserrat', system-ui, -apple-system, sans-serif"
        fontWeight="900"
        fontSize="37"
        letterSpacing="1.6"
      >
        BAZAR
      </text>

      {/* "S" vermelho vibrante e desportivo + cauda dinâmica tipo raio/swoosh que recua e contorna BAZAR */}
      <g filter={`url(#${glowId})`}>
        <path
          d="M234.5 14.5C228.8 9.2 218.2 7.2 206.5 9.6C195.8 11.8 189.2 17.6 190.4 24.4C191.5 30.8 198.8 33.4 208.5 35.4C217.5 37.3 221.2 39.2 220.1 42.9C218.8 47.1 210.4 49.6 197.5 49.4C162.8 48.9 101.2 48.2 16.5 55.6C14.2 55.8 12.1 54.4 13.2 52.8C14.6 50.8 18.4 49.4 25.5 48.5C94.5 41.2 158.2 42.6 194.2 42.9C201.4 43 206.1 41.7 206.4 39.8C206.8 37.8 202.9 36.4 195.8 34.8C185.4 32.5 178.4 28.1 178.2 21.3C177.9 12.1 188.6 5.2 204.2 3.8C217.6 2.6 229.8 5.2 238.4 10.6L234.5 14.5Z"
          fill={`url(#${gradS})`}
        />
        {/* Acento luminoso interno no corte diagonal do S */}
        <path
          d="M198.5 15.2C206.4 12.4 217.2 12.2 225.4 15.1"
          stroke="#FFD6D6"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeOpacity="0.65"
        />
        {/* Feixe de retorno dinâmico sob BAZAR */}
        <path
          d="M229.5 34.8C234.2 39.8 231.4 48.6 218.2 52.8C194.5 60.4 114.2 59.8 24.8 57.4"
          stroke={`url(#${gradSwoosh})`}
          strokeWidth="3.2"
          strokeLinecap="round"
        />
      </g>
    </svg>
  );
};

export default BazarSocialLogo;
