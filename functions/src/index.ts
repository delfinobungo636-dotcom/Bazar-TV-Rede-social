import { setGlobalOptions } from "firebase-functions/v2";
import * as admin from "firebase-admin";

// Inicialização segura e única do Admin SDK
if (admin.apps.length === 0) {
    admin.initializeApp();
}

// Configuração Global V2: Max de instâncias para controlo de custos
setGlobalOptions({ maxInstances: 10 });

// ============================================================================
// EXPORTAÇÃO DOS MÓDULOS DA REDE SOCIAL BAZAR TV
// ============================================================================

// 1. Motor de Notificações Push (Ouve a coleção social_notifications)
export { onSocialNotificationCreated } from "./pushNotifications";
// 2. Criação de Utilizador Segura (Atribui Role de Admin/User no registo)
export { syncUserProfile } from "./auth/users";

// 3. Assistente de Inteligência Artificial (Gemini)
export { obterAssistenteGemini } from "./ai/gemini";

// 4. Telemetria e Dashboard de Administração
export { obterEstatisticasBazar } from "./admin/stats";