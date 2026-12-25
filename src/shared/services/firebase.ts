import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore, connectFirestoreEmulator } from "firebase/firestore";
import { getStorage } from "firebase/storage";
import { getFunctions, connectFunctionsEmulator } from "firebase/functions";
import { getAnalytics, isSupported } from "firebase/analytics";

const env = import.meta.env;

// Configuração carregada via variáveis de ambiente (.env / .env.example)
export const firebaseConfig = {
  apiKey: env.VITE_FIREBASE_API_KEY || "",
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN || "",
  projectId: env.VITE_FIREBASE_PROJECT_ID || "",
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET || "",
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID || "",
  appId: env.VITE_FIREBASE_APP_ID || "",
  measurementId: env.VITE_FIREBASE_MEASUREMENT_ID || "",
};

if (!firebaseConfig.apiKey || !firebaseConfig.projectId) {
  console.warn(
    "[Bazar Social] Chaves Firebase em falta no ficheiro .env. Copia .env.example para .env e preenche VITE_FIREBASE_*."
  );
}

// 1. Inicializa o App Firebase
export const app = initializeApp(firebaseConfig);

// 2. Inicializa o Analytics de forma segura para exportação
export const analyticsPromise = isSupported().then((yes) => (yes ? getAnalytics(app) : null));

// 3. Exporta TODAS as ferramentas ligadas à base de dados Social
export const auth = getAuth(app);           // Para os Logins e Gestão de Criadores
export const db = getFirestore(app);        // Para as Coleções (clips, users, active_sessions)
export const functions = getFunctions(app); // Para a lógica de Backend (Bazar AI, Webhooks)
export const storage = getStorage(app);     // Para o Upload de Cortes (Vídeos), Avatares e Capas

// Emuladores locais (ativar apenas se VITE_USE_FIREBASE_EMULATORS="true")
if (
  env.VITE_USE_FIREBASE_EMULATORS === "true" &&
  (window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1")
) {
  connectFirestoreEmulator(db, "localhost", 8080);
  connectFunctionsEmulator(functions, "localhost", 5001);
  console.log("⚡ Emuladores Locais do Firebase ativos na Bazar Social!");
}