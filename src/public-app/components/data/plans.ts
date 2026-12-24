export const plans = [
  {
    id: 'membro',
    name: 'Membro Bazar',
    price: 'Grátis',
    period: 'Para Sempre',
    quality: 'Acesso Total',
    resolution: 'Alta Qualidade',
    devices: 'Telemóvel & Web',
    screens: 1,
    features: [
      'Assistir a Cortes infinitos',
      'Gostar, Comentar e Partilhar',
      'Seguir os teus criadores favoritos'
    ],
    highlight: false,
  },
  {
    id: 'criador',
    name: 'Criador de Conteúdo',
    price: 'Grátis',
    period: 'Para Sempre',
    quality: 'Estúdio Bazar',
    resolution: 'Upload de Cortes e Stories',
    devices: 'Ferramentas de Crescimento',
    screens: 1,
    features: [
      'Publicar Cortes e Stories (24h)',
      'Criar a tua própria Comunidade',
      'Acesso para fazer Lives'
    ],
    highlight: true, // Este será o cartão destacado no meio da Landing Page
  },
  {
    id: 'marca',
    name: 'Marca Parceira',
    price: 'Patrocínio',
    period: 'Contrato',
    quality: 'Destaque Premium',
    resolution: 'Publicidade e Ads',
    devices: 'Dashboard Analytics',
    screens: 'Ilimitado',
    features: [
      'Anúncios e Visibilidade',
      'Selo de Verificação',
      'Suporte Dedicado B2B'
    ],
    highlight: false,
  }
];