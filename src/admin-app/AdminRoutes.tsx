import React from "react";
import { Routes, Route, Navigate } from "react-router-dom";

// Layout
import AdminLayout from "./layout/AdminLayout";

// Páginas de Administração
import Dashboard from "./pages/Dashboard";
import Users from "./pages/Users"; // Moderação de Comunidade
import Content from "./pages/Content"; // Moderação de Cortes/Destaques
import LiveChannels from "./pages/LiveChannels";
import Payments from "./pages/Payments";
import Subscriptions from "./pages/Subscriptions";
import StudioAI from "./pages/StudioAI";
import Telemetry from "./pages/Telemetry";
import Settings from "./pages/Settings";
import BazarAdminAssistant from "./BazarAdminAssistant";

const AdminRoutes = () => {
  return (
    <Routes>
      <Route element={<AdminLayout />}>
        {/* Redireciona a raiz do admin diretamente para o Dashboard */}
        <Route index element={<Navigate to="dashboard" replace />} />
        
        <Route path="dashboard" element={<Dashboard />} />
        <Route path="telemetry" element={<Telemetry />} />
        
        <Route path="content" element={<Content />} />
        <Route path="channels" element={<LiveChannels />} />
        <Route path="studio-ai" element={<StudioAI />} />
        
        <Route path="users" element={<Users />} />
        <Route path="subscriptions" element={<Subscriptions />} />
        <Route path="payments" element={<Payments />} />
        <Route path="settings" element={<Settings />} />
        
        <Route path="assistant" element={<BazarAdminAssistant />} />
      </Route>
      
      {/* Redirecionamento de segurança para qualquer rota não existente no admin */}
      <Route path="*" element={<Navigate to="/admin/dashboard" replace />} />
    </Routes>
  );
};

export default AdminRoutes;