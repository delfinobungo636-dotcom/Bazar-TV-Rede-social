// config/index.tsx — Ecossistema Bazar Social
export const APP_CONFIG = {
  name: 'Bazar Social',
  description: 'O ecossistema social de cortes, stories, lives e comunidade de Angola',
  region: 'AO',
  version: '6.5.0-social',
  contact: {
    whatsapp: 'https://wa.me/244928420341',
    email: 'geral@bazarsocial.ao',
    support: 'suporte@bazarsocial.ao',
  },
  socialHandles: {
    instagram: '@bazarsocial.ao',
    facebook: 'Bazar Social',
  },
  features: {
    clipsEnabled: true,
    livesEnabled: true,
    aiStudioEnabled: true,
    catalogStreaming: false, // Desativado (foco puro em social/clips/lives)
  },
} as const;

export default APP_CONFIG;