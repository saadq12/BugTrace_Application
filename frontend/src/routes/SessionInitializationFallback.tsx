import { useAuthStore } from "../stores/authStore";
import BugLoader from "../components/common/BugLoader";

export default function SessionInitializationFallback() {
  const initialize = useAuthStore((state) => state.initialize);
  const isInitializing = useAuthStore((state) => state.isInitializing);
  const error = useAuthStore((state) => state.initializationError);

  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 p-6 text-center">
      <p role="alert">
        {error || "Unable to verify your session. Please retry."}
      </p>
      <button
        type="button"
        disabled={isInitializing}
        aria-busy={isInitializing}
        onClick={() => void initialize()}
      >
        {isInitializing && <BugLoader variant="button" />}
        {isInitializing ? "Retrying..." : "Retry"}
      </button>
    </main>
  );
}
