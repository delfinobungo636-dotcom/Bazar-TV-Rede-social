// config/index.tsx — Atualizado para Ecossistema Social Bazar TV
export const APP_CONFIG = {
  name: 'Bazar TV',
  description: 'O ecossistema social de cortes, lives e comunidade de Angola',
  region: 'AO',
  version: '6.0.0-social',
  contact: {
    whatsapp: 'https://wa.me/244928420341',
    email: 'geral@bazartv-ao.com',
    support: 'suporte@bazartv-ao.com',
  },
  socialHandles: {
    instagram: '@bazartv.ao',
    facebook: 'Bazar TV',
  },
  features: {
    clipsEnabled: true,
    livesEnabled: true,
    aiStudioEnabled: true,
    catalogStreaming: false, // Desativado (foco puro em social/clips/lives)
  },
} as const;

export default APP_CONFIG;