import React from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import { usePageTelemetry } from "../admin-app/hooks/usePageTelemetry";

// Rota Principal: Landing Page Social
import Home from "./pages/Home";

// Links Rápidos e Rodapé
import Conta from "./pages/conta";
import Ajuda from "./pages/ajuda";
import TermosDeUso from "./pages/TermosDeUso";
import Privacidade from "./pages/privacidade";

// Hubs Sociais Verticais
import LivesPage from "./pages/LivesPage";
import CortesFeedPage from "./pages/CortesFeedPage";
import GruposComunidade from "./pages/GruposComunidades";
import CriadoresEmAlta from "./pages/CriadoresEmAltaPage";

const PublicRoutes = () => {
  // Telemetria leve de visitantes na Landing Page e pré-visualizações públicas
  usePageTelemetry();

  return (
    <Routes>
      {/* Rota Principal: Landing Page */}
      <Route path="/" element={<Home />} />

      {/* Links Rápidos e Rodapé */}
      <Route path="/conta" element={<Conta />} />
      <Route path="/ajuda" element={<Ajuda />} />
      <Route path="/termos-de-uso" element={<TermosDeUso />} />
      <Route path="/privacidade" element={<Privacidade />} />

      {/* Rotas Sociais Públicas */}
      <Route path="/lives" element={<LivesPage />} />
      <Route path="/clips" element={<CortesFeedPage />} />
      <Route path="/grupos" element={<GruposComunidade />} />
      <Route path="/groups" element={<GruposComunidade />} />
      <Route path="/criadores" element={<CriadoresEmAlta />} />

      {/* Bloqueio explícito de rotas privadas/admin para visitantes */}
      <Route path="/admin/*" element={<Navigate to="/" replace />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
};

export default PublicRoutes;