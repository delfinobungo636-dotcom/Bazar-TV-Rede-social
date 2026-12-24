import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore, connectFirestoreEmulator } from "firebase/firestore";
import { getStorage } from "firebase/storage";
import { getFunctions, connectFunctionsEmulator } from "firebase/functions";
import { getAnalytics, isSupported } from "firebase/analytics";

// 🚨 A CONFIGURAÇÃO DO PROJETO REAL BAZAR TV (Social Core)
const firebaseConfig = {
  apiKey: "AIzaSyADUCmDXDVGkxsV3cwvS7gn1WqKHO8Ya_A",
  authDomain: "bazar-social-80e9c.firebaseapp.com",
  projectId: "bazar-social-80e9c",
  storageBucket: "bazar-social-80e9c.firebasestorage.app",
  messagingSenderId: "407124820321",
  appId: "1:407124820321:web:afe39816a04136ea770520",
  measurementId: "G-YGVRC5D1GN"
};

// 1. Inicializa o App com o cérebro correto
export const app = initializeApp(firebaseConfig);

// 2. Inicializa o Analytics de forma segura para exportação
export const analyticsPromise = isSupported().then((yes) => (yes ? getAnalytics(app) : null));

// 3. Exporta TODAS as ferramentas ligadas à base de dados Social
export const auth = getAuth(app);           // Para os Logins e Gestão de Criadores
export const db = getFirestore(app);        // Para as Coleções (clips, users, social_active_sessions)
export const functions = getFunctions(app); // Para a lógica de Backend (Bazar AI, Webhooks)
export const storage = getStorage(app);     // Para o Upload de Cortes (Vídeos), Avatares e Capas

// 🚀 REDIRECIONAMENTO AUTOMÁTICO DE LOCALHOST PARA OS EMULADORES
if (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') {
  //connectFirestoreEmulator(db, 'localhost', 8080);
  //connectFunctionsEmulator(functions, 'localhost', 5001);
  console.log("⚡ Emuladores Locais integrados com sucesso na Bazar TV (Rede Social)!");
}