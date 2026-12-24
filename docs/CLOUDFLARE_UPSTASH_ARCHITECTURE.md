# Bazar TV Social — Arquitetura Cloudflare + Upstash Redis + NoSQL Particionado

## 1. Mapa de Pastas de Coleções NoSQL (Firestore)

Separado por domínio para evitar documentos "quentes" (hot documents), arrays gigantes e excesso de disparos de leitura/escrita:

```text
firestore/
├── clips/{clipId}                              # Metadados enxutos (< 1KB), sem arrays ilimitados
├── clip_metrics/{clipId}                       # Resumo agregado de métricas
│   └── shards/{0..9}                           # 10 shards distribuídos (escala >10x escritas/s)
├── clip_interactions/{clipId}
│   ├── likes/{uid}                             # Ledger individual de gostos
│   ├── saves/{uid}                             # Ledger individual de guardados
│   └── views/{actorId}                         # Deduplicação de visualizações
├── clip_comments/{clipId}/items/{commentId}    # Comentários isolados do doc do clip
├── feed_buckets/{provinceSlug}/clips/{clipId}  # Buckets pré-ordenados (global, luanda, cabinda, benguela...)
├── creator_profiles/{uid}                      # Perfil público leve de criador
├── creator_stats/{uid}                         # Contadores isolados do criador
├── user_vault/{uid}
│   ├── saved/{clipId}                          # Cofre privado de guardados
│   ├── published/{clipId}                      # Índice de publicações do autor
│   └── following/{targetUid}                   # Grafo de quem o utilizador segue
└── monetization_ledger/{uid}/events/{eventId}  # Livro-razão append-only em Kwanza (AOA)
```

## 2. Chaves no Upstash Redis (Cloudflare Edge)

Definidas em `cloudflare/redis.ts` e servidas por `cloudflare/worker.ts`:

- `feed:hot:global` — Sorted Set com ranking gravitacional global (`ZREVRANGE`)
- `feed:hot:province:{slug}` — Sorted Set por província de Angola (`luanda`, `cabinda`, `benguela`, `huambo`, `huila`, etc.)
- `clip:doc:{clipId}` — Payload JSON enxuto (< 1KB) com TTL
- `clip:stats:{clipId}` — Hash com contadores em *write-behind* (`HINCRBY`)
- `clip:dirty` — Set de clips com deltas pendentes para consolidação em lote
- `presence:online:global` / `presence:online:province:{slug}` — Sorted Set efémero com TTL (zero escritas no Firestore para heartbeats!)

## 3. Comandos de Deploy (Cloudflare + Upstash)

### Passo A — Criar base Redis no Upstash
1. Crie uma base Redis em https://console.upstash.com (região mais próxima da Europa/África: `eu-west-1` ou `eu-central-1`).
2. Copie `UPSTASH_REDIS_REST_URL` e `UPSTASH_REDIS_REST_TOKEN`.

### Passo B — Publicar o Worker na Cloudflare
```bash
npx wrangler login
npx wrangler secret put UPSTASH_REDIS_REST_URL
npx wrangler secret put UPSTASH_REDIS_REST_TOKEN
npx wrangler deploy
```

### Passo C — Ligar o Frontend (Cloudflare Pages)
1. Configure a variável de ambiente de build no Cloudflare Pages:
   `VITE_EDGE_API_URL=https://bazar-tv-edge.<teu-subdominio>.workers.dev`
2. Build command: `npm run build` | Output directory: `dist`
3. As rotas SPA (`public/_redirects`) e cache imutável (`public/_headers`) já estão configurados.
4. Publique as regras e índices do Firestore:
   ```bash
   firebase deploy --only firestore:rules,firestore:indexes
   ```
