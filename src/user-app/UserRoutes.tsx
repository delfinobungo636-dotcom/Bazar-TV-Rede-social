import React, { Suspense, lazy } from "react";
import { Routes, Route, Navigate, useNavigate } from "react-router-dom";
import { auth } from "../shared/services/firebase";
import { useAuthContext } from "../shared/context/AuthContext";
import { usePresenceTracker } from "../shared/hook/usePresenceTracker";
import { usePageTelemetry } from "../admin-app/hooks/usePageTelemetry";
import BazarSocialLogo from "../shared/components/BazarSocialLogo";

// Layout & Segurança
import UserLayout from "./components/layout/UserLayout";

// User pages (carregamento imediato para experiência social instantânea)
import UserDashboard from "./pages/Dashboard";
import Profile from "./pages/Profile";
import ClipsFeed from "./pages/ClipsFeed/ClipsFeed";
import FriendsPage from "./pages/ClipsFeed/FriendsPage";
import SearchPage from "./pages/SearchPage";
import NotificationsPage from "./pages/NotificationPage";
import GroupsPage from "./pages/GroupePages/GroupsPage";

// Code-splitting: separa o bundle pesado do Admin para o user-app abrir instantaneamente
const AdminRoutes = lazy(() => import("../admin-app/AdminRoutes"));

const AdminLoadingFallback = () => (
  <div className="min-h-[100dvh] bg-[#050505] flex flex-col items-center justify-center gap-4 text-white">
    <BazarSocialLogo variant="dark" size="md" />
    <div className="animate-spin rounded-full h-7 w-7 border-t-2 border-b-2 border-red-600" />
    <p className="text-xs text-zinc-400">A carregar estúdio administrativo...</p>
  </div>
);

const UserRoutes = () => {
  // Telemetria e presença unificadas em todas as rotas do User App
  usePresenceTracker();
  usePageTelemetry();

  const { userData, isAdmin } = useAuthContext();
  const navigate = useNavigate();

  const currentStatus = String(userData?.status ?? "");
  const hasPendingPayment =
    currentStatus === "waiting_payment" || currentStatus === "pending";

  const renderProfile = () => (
    <Profile
      onBack={() => window.history.back()}
      onLogout={() => auth.signOut()}
      onUpdateUser={() => {}}
    />
  );

  return (
    <Routes>
      {/* Área exclusiva de Administração (lazy-loaded e estritamente isolada) */}
      <Route
        path="/admin/*"
        element={
          isAdmin ? (
            <Suspense fallback={<AdminLoadingFallback />}>
              <AdminRoutes />
            </Suspense>
          ) : (
            <Navigate to="/clips" replace />
          )
        }
      />

      <Route element={<UserLayout />}>
        {hasPendingPayment && !isAdmin ? (
          <>
            <Route index element={<ClipsFeed />} />
            <Route path="clips" element={<ClipsFeed />} />
            <Route path="notifications" element={<NotificationsPage />} />
            <Route path="profile" element={renderProfile()} />
            <Route path="profile/:userId" element={renderProfile()} />
            <Route path="*" element={<Navigate to="/clips" replace />} />
          </>
        ) : (
          <>
            <Route
              index
              element={
                isAdmin ? <Navigate to="/admin/dashboard" replace /> : <ClipsFeed />
              }
            />
            <Route path="clips" element={<ClipsFeed />} />
            <Route path="dashboard" element={<UserDashboard />} />

            {/* Rotas da Rede Social */}
            <Route path="search" element={<SearchPage />} />
            <Route path="notifications" element={<NotificationsPage />} />
            <Route
              path="friends"
              element={
                <FriendsPage isOpen={true} onClose={() => navigate("/clips")} />
              }
            />
            <Route
              path="groups"
              element={
                <GroupsPage isOpen={true} onClose={() => navigate("/clips")} />
              }
            />
            <Route
              path="grupos"
              element={
                <GroupsPage isOpen={true} onClose={() => navigate("/clips")} />
              }
            />
            <Route
              path="groups/:groupId"
              element={
                <GroupsPage isOpen={true} onClose={() => navigate("/groups")} />
              }
            />

            <Route path="profile" element={renderProfile()} />
            <Route path="profile/:userId" element={renderProfile()} />

            <Route path="*" element={<Navigate to="/clips" replace />} />
          </>
        )}
      </Route>
    </Routes>
  );
};

export default UserRoutes;