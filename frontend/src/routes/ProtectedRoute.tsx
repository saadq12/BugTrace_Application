
import { Navigate, Outlet } from "react-router";
import { useAuthStore } from "../stores/authStore";
import SessionInitializationFallback from "./SessionInitializationFallback";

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
    return <div className="p-10 text-center">Loading...</div>;
  }

  if (initializationError) {
    return <SessionInitializationFallback />;
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  return <Outlet />;
}
