import { useEffect } from "react";
import { Routes, Route, Navigate } from "react-router";

import LoginPage from "./pages/LoginPage";
import RegisterPage from "./pages/RegisterPage";
import DashboardPage from "./pages/DashboardPage";
import WorkspaceSelectionPage from "./pages/WorkspaceSelectionPage";
import OnboardingPage from "./pages/OnboardingPage";
import ProjectsPage from "./pages/ProjectsPage";
import AllBugsPage from "./pages/AllBugsPage";
import ProjectDetailPage from "./pages/ProjectDetailPage";
import ProjectBugsPage from "./pages/ProjectBugsPage";
import BugDetailPage from "./pages/BugDetailPage";
import WorkspaceManagementPage from "./pages/WorkspaceManagementPage";
import NotificationsPage from "./pages/NotificationsPage";
import LandingPage from "./pages/LandingPage";
import ProtectedRoute from "./routes/ProtectedRoute";
import PublicRoute from "./routes/PublicRoute";
import AppLayout from "./components/layout/AppLayout";
import { useAuthStore } from "./stores/authStore";
import { SESSION_EXPIRED_EVENT } from "./lib/sessionEvents";

export default function App() {
  const initialize = useAuthStore((state) => state.initialize);

  useEffect(() => {
    const handleSessionExpired = () => {
      useAuthStore.getState().clearSession();
    };

    window.addEventListener(SESSION_EXPIRED_EVENT, handleSessionExpired);
    void initialize();

    return () => {
      window.removeEventListener(SESSION_EXPIRED_EVENT, handleSessionExpired);
    };
  }, [initialize]);

  return (
    <Routes>
      <Route element={<PublicRoute />}>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
      </Route>

      <Route element={<ProtectedRoute />}>
        <Route element={<AppLayout />}>
          <Route path="/workspaces" element={<WorkspaceSelectionPage />} />
          <Route path="/onboarding" element={<OnboardingPage />} />
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/projects" element={<ProjectsPage />} />
          <Route path="/bugs" element={<AllBugsPage />} />
          <Route path="/projects/:projectId" element={<ProjectDetailPage />} />
          <Route
            path="/projects/:projectId/bugs"
            element={<ProjectBugsPage />}
          />
          <Route
            path="/projects/:projectId/bugs/new"
            element={<ProjectBugsPage />}
          />
          <Route
            path="/projects/:projectId/bugs/:bugId"
            element={<BugDetailPage />}
          />
          <Route
            path="/workspace-settings"
            element={<WorkspaceManagementPage />}
          />
          <Route path="/notifications" element={<NotificationsPage />} />
        </Route>
      </Route>

      <Route path="/" element={<LandingPage />} />

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
