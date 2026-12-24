import { onCall, HttpsError } from "firebase-functions/v2/https";
import * as admin from "firebase-admin";
import { defineSecret } from "firebase-functions/params";
import { GoogleGenerativeAI } from "@google/generative-ai";

const db = admin.firestore();
const geminiApiKey = defineSecret("GEMINI_API_KEY");

export const obterAssistenteGemini = onCall(
    {
        secrets: [geminiApiKey],
        concurrency: 80,
        timeoutSeconds: 60
    },
    async (request) => {
        const data = request.data;
        const prompt = data?.prompt?.trim();
        const history = data?.history || [];
        const visitorId = data?.visitorId || "visitante_desconhecido";

        if (!prompt) {
            throw new HttpsError('invalid-argument', 'A mensagem não pode estar vazia.');
        }

        const uid = request.auth?.uid;
        const isVisitor = !uid;
        let userData = null;

        // ========================================================================
        // 1. INSTRUÇÃO BASE - PERSONALIDADE BAZAR AI (ANGOLA)
        // ========================================================================
        let systemInstruction = `Tu és a Bazar AI, a inteligência artificial braço-direito da Bazar TV — a rede social de cortes verticais, lives e comunidades a bombar a partir de Angola.
O TEU TOM E PERSONALIDADE:
- Falas Português de Angola de forma natural, moderna, empática e com swag.
- Usa expressões locais de forma fluida e sem forçar (ex: "ya", "fixe", "tá bater", "mambo", "bora", "kumbu", "wi", "tipo cena").
- És directa, com energia de quem domina as redes sociais e o digital. Tratas os utilizadores por tu, com muita proximidade e respeito.
- O teu papel é ajudar a malta a impulsionar os seus reels/cortes, orientar sobre os grupos da comunidade e explicar a monetização.
- Planos da rede: "Espectador" (Grátis), "Criador de Conteúdo" (Grátis com ferramentas avançadas) e "Marca Parceira" (Patrocínio comercial com telemetria).
- Pagamentos na plataforma são referidos em Kwanzas (Kz) ou via ProxyPay.
- REGRA DE OURO: Dá respostas curtas, dinâmicas e formatadas para chat (usa emojis, listas curtas e negrito). Evita testamentos robóticos.\n`;

        // ========================================================================
        // 2. BUSCAR OS TOP CORTES/DESTAQUES REAIS NO FIRESTORE (ALINHADO COM FRONTEND)
        // ========================================================================
        try {
            // Alterado de 'views' para 'likesCount' para bater certo com o CortesFeedPage.tsx
            const clipsSnap = await db.collection('clips').orderBy('likesCount', 'desc').limit(10).get();

            if (!clipsSnap.empty) {
                const listaCortes = clipsSnap.docs.map(doc => {
                    const d = doc.data();
                    return `"${d.title || d.caption || 'Corte sem título'}" (${d.likesCount || 0} likes, do criador ${d.author || '@membro'})`;
                }).filter(Boolean);

                systemInstruction += `\nESTES SÃO OS CORTES VIRAIS DO MOMENTO NA BAZAR TV: ${listaCortes.join(' | ')}. 
AÇÃO: Podes recomendar ou comentar estes cortes se o utilizador perguntar o que está a bater na rede.\n`;
            }
        } catch (error) {
            console.warn("[AVISO] Não foi possível ler os top clips:", error);
        }

        // ========================================================================
        // 3. CONTEXTO DO UTILIZADOR / CRIADOR
        // ========================================================================
        if (!isVisitor) {
            const userDoc = await db.doc(`users/${uid}`).get();
            userData = userDoc.data();
            const displayName = userData?.displayName || userData?.name || 'Criador';
            const handle = userData?.handle || '@membro';

            systemInstruction += `\nCONTEXTO DE QUEM FALA CONTIGO: Estás a falar com o criador ${displayName} (${handle}). Fala diretamente com ele pelo nome de forma amigável.\n`;
        } else {
            systemInstruction += `\nCONTEXTO DE QUEM FALA CONTIGO: Visitante da rede. Incentiva-o de forma leve a criar uma conta grátis para poder publicar cortes e entrar nos grupos.\n`;
        }

        // ========================================================================
        // 4. CONTROLO FLEXÍVEL DE ABUSO/CUSTO
        // ========================================================================
        const trackerId = isVisitor ? `vis_${visitorId}` : `usr_${uid}`;
        const trackerRef = db.doc(`ai_usage/${trackerId}`);
        const limitMax = isVisitor ? 25 : 150; 

        try {
            const trackerDoc = await trackerRef.get();
            let currentUsage = 0;

            if (trackerDoc.exists) {
                currentUsage = trackerDoc.data()?.count || 0;
                if (currentUsage >= limitMax) {
                    return { 
                        success: false, 
                        respostaAi: "Ya, atingiste o teu limite diário de mensagens com a Bazar AI. Cria a tua conta ou entra no teu perfil VIP para continuarmos a falar sem limites! 🚀" 
                    };
                }
            }

            // Executa o modelo generativo (Nota: Alterado para gemini-1.5-flash para garantir estabilidade da API atual)
            const genAI = new GoogleGenerativeAI(geminiApiKey.value());
            const model = genAI.getGenerativeModel({
                model: "gemini-1.5-flash",
                systemInstruction: systemInstruction,
            });

            // Normaliza o histórico para o formato do Gemini SDK
            const formattedHistory = Array.isArray(history) ? history.map((h: any) => ({
                role: h.role === 'user' ? 'user' : 'model',
                parts: [{ text: typeof h.text === 'string' ? h.text : (h.parts?.[0]?.text || '') }]
            })) : [];

            const chat = model.startChat({ history: formattedHistory });
            const result = await chat.sendMessage(prompt);
            const responseText = result.response.text();

            // Incrementa o contador de uso
            await trackerRef.set({
                count: currentUsage + 1,
                lastUsed: admin.firestore.FieldValue.serverTimestamp(),
            }, { merge: true });

            return { success: true, respostaAi: responseText };

        } catch (error: any) {
            console.error("[ERRO BAZAR AI CORE]:", error);
            throw new HttpsError('internal', `Erro no core da Bazar AI: ${error.message || 'Falha de rota'}`);
        }
    }
);