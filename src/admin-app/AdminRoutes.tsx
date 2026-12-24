import React from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import { useAuthContext } from "../shared/context/AuthContext";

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
  const { user, isAdmin, loading } = useAuthContext();

  if (loading) {
    return (
      <div className="min-h-[100dvh] bg-[#050505] flex items-center justify-center">
        <div className="animate-spin rounded-full h-10 w-10 border-t-2 border-b-2 border-red-600" />
      </div>
    );
  }

  // Bloqueio estrito: utilizadores comuns vão para /clips e visitantes vão para a Landing Page
  if (!user) return <Navigate to="/" replace />;
  if (!isAdmin) return <Navigate to="/clips" replace />;

  return (
    <Routes>
      <Route element={<AdminLayout />}>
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

      <Route path="*" element={<Navigate to="/admin/dashboard" replace />} />
    </Routes>
  );
};

export default AdminRoutes;