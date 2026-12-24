import React from "react";
import { Routes, Route, Navigate, useNavigate } from "react-router-dom";
import { auth } from "../shared/services/firebase";
import { useAuth } from "../modules/auth/auth.hooks";
import { usePresenceTracker } from "../shared/hook/usePresenceTracker";

// Layout & Segurança
import UserLayout from "./components/layout/UserLayout";

// User pages
import UserDashboard from "./pages/Dashboard";
import Profile from "./pages/Profile";

// Scroll Vertical (Clips / Rede Social)
import ClipsFeed from "./pages/ClipsFeed/ClipsFeed";

// Search & Notifications
import SearchPage from "./pages/SearchPage";
import NotificationsPage from "./pages/NotificationPage";

// Group Pages (Grupos da Comunidade)
import GroupsPage from "./pages/GroupePages/GroupsPage";

// Admin
import AdminRoutes from "../admin-app/AdminRoutes";

const UserRoutes = () => {
  // 🟢 RASTREADOR DE PRESENÇA EM TEMPO REAL
  // Atualiza o pathName no Firestore a cada mudança de página
  usePresenceTracker();

  const { user, userData } = useAuth();
  const navigate = useNavigate();

  const isAdmin = userData?.role === "admin" || user?.email === "geral@bazartv-ao.com";
  const currentStatus = userData?.status as string | undefined;
  const hasPendingPayment = currentStatus === "waiting_payment" || currentStatus === "pending";

  return (
    <Routes>
      <Route path="/admin/*" element={isAdmin ? <AdminRoutes /> : <Navigate to="/" replace />} />

      <Route element={<UserLayout />}>

        {hasPendingPayment && !isAdmin ? (
          <>
            <Route index element={<ClipsFeed />} />
            <Route path="clips" element={<ClipsFeed />} />
            
            <Route path="profile" element={<Profile onBack={() => window.history.back()} onLogout={() => auth.signOut()} onUpdateUser={() => { }} />} />
            <Route path="profile/:userId" element={<Profile onBack={() => window.history.back()} onLogout={() => auth.signOut()} onUpdateUser={() => { }} />} />
            
            <Route path="*" element={<Navigate to="/clips" replace />} />
          </>
        ) : (
          <>
            <Route path="clips" element={<ClipsFeed />} />
            <Route index element={isAdmin ? <Navigate to="/admin" replace /> : <ClipsFeed />} />
            <Route path="dashboard" element={<UserDashboard />} />
            
            {/* ROTAS DA REDE SOCIAL */}
            <Route path="search" element={<SearchPage />} />
            <Route path="notifications" element={<NotificationsPage />} />
            <Route path="groups" element={<GroupsPage isOpen={true} onClose={() => navigate('/clips')} />} />
            <Route path="groups/:groupId" element={<GroupsPage isOpen={true} onClose={() => navigate('/groups')} />} />

            <Route path="profile" element={<Profile onBack={() => window.history.back()} onLogout={() => auth.signOut()} onUpdateUser={() => { }} />} />
            <Route path="profile/:userId" element={<Profile onBack={() => window.history.back()} onLogout={() => auth.signOut()} onUpdateUser={() => { }} />} />

            <Route path="*" element={<Navigate to="/clips" replace />} />
          </>
        )}

      </Route>
    </Routes>
  );
};

export default UserRoutes;