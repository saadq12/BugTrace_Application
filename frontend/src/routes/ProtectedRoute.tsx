
import { Navigate, Outlet } from "react-router";
import { useAuthStore } from "../stores/authStore";
import SessionInitializationFallback from "./SessionInitializationFallback";
import BugLoader from "../components/common/BugLoader";

export default function ProtectedRoute() {
  const isAuthenticated = useAuthStore(
    (state) => state.isAuthenticated
  );

  const isInitializing = useAuthStore(
    (state) => state.isInitializing
  );
  const initializationError = useAuthStore(
    (state) => state.initializationError
  );

  if (isInitializing) {
    return <BugLoader variant="fullscreen" label="Checking your session..." />;
  }

  if (initializationError) {
    return <SessionInitializationFallback />;
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  return <Outlet />;
}
