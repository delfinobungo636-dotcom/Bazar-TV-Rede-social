/**
 * Cliente HTTP ultraleve para Upstash Redis REST API (compatível com Cloudflare Workers).
 * Usa pipelining (/pipeline) para agrupar múltiplos comandos numa única chamada de rede (<10ms).
 */

export interface UpstashEnv {
  UPSTASH_REDIS_REST_URL: string;
  UPSTASH_REDIS_REST_TOKEN: string;
  ALLOWED_ORIGIN?: string;
  FEED_CACHE_TTL_SECONDS?: string;
  PRESENCE_TTL_SECONDS?: string;
}

export interface UpstashCommandResult<T = unknown> {
  result?: T;
  error?: string;
}

export class UpstashRedisClient {
  private readonly baseUrl: string;
  private readonly token: string;

  constructor(env: UpstashEnv) {
    this.baseUrl = (env.UPSTASH_REDIS_REST_URL || '').replace(/\/+$/, '');
    this.token = env.UPSTASH_REDIS_REST_TOKEN || '';
  }

  get isConfigured(): boolean {
    return Boolean(this.baseUrl && this.token);
  }

  async command<T = unknown>(args: Array<string | number>): Promise<T> {
    if (!this.isConfigured) {
      throw new Error('Upstash Redis credentials are not configured.');
    }

    const response = await fetch(this.baseUrl, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${this.token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(args),
    });

    if (!response.ok) {
      throw new Error(`Upstash HTTP ${response.status}`);
    }

    const payload = (await response.json()) as UpstashCommandResult<T>;
    if (payload.error) {
      throw new Error(`Upstash error: ${payload.error}`);
    }
    return payload.result as T;
  }

  async pipeline(commands: Array<Array<string | number>>): Promise<UpstashCommandResult[]> {
    if (!this.isConfigured) {
      throw new Error('Upstash Redis credentials are not configured.');
    }

    const response = await fetch(`${this.baseUrl}/pipeline`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${this.token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(commands),
    });

    if (!response.ok) {
      throw new Error(`Upstash pipeline HTTP ${response.status}`);
    }

    return (await response.json()) as UpstashCommandResult[];
  }
}

/**
 * Convenção de chaves Redis organizadas por domínio (evita colisões e facilita TTL/invalidação).
 */
export const REDIS_KEYS = {
  // Sorted Sets de ranking viral global e por província de Angola
  hotFeedGlobal: () => 'bazar:feed:hot:global',
  hotFeedProvince: (provinceSlug: string) => `bazar:feed:hot:prov:${provinceSlug}`,

  // Cache JSON imutável de metadados do clip (sem arrays pesados de likes/views)
  clipDoc: (clipId: string) => `bazar:clip:doc:${clipId}`,

  // Contadores de escrita em memória (write-behind buffer — elimina hot-spots no Firestore)
  clipStats: (clipId: string) => `bazar:clip:stats:${clipId}`,
  dirtyClipsSet: () => 'bazar:sync:dirty_clips',

  // Presença efémera em tempo real (0 escritas no Firestore para heartbeats!)
  presenceGlobal: () => 'bazar:presence:online',
  presenceProvince: (provinceSlug: string) => `bazar:presence:prov:${provinceSlug}`,

  // Rate limiting leve por IP/utilizador
  rateLimit: (scope: string, id: string) => `bazar:rl:${scope}:${id}`,
} as const;
