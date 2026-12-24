// src/modules/content/content.types.ts
export type ContentCategory = 'clips' | 'movies' | 'series' | 'cartoons' | 'trending';

export interface Content {
    id: string;
  
    title: string;
    description: string;
  
    banner: string;        // imagem de destaque / thumbnail
    videoUrl?: string;     // opcional (vídeo vertical ou VOD)
  
    category: ContentCategory | string; // suporta categorias sociais e VOD
  
    // Metadados sociais (Bazar TV)
    authorId?: string;
    authorName?: string;
    viewsCount?: number;
    likesCount?: number;
  
    createdAt?: any;       // firestore Timestamp ou number simplificado
}