import { useState, type FormEvent } from "react";
import { AlertCircle, Mail } from "lucide-react";
import { Link, useNavigate } from "react-router";
import axios from "axios";

import AuthShell from "../components/layout/AuthShell";
import PasswordField from "../components/ui/PasswordField";
import { loginUser } from "../services/authService";
import { useAuthStore } from "../stores/authStore";
import BugLoader from "../components/common/BugLoader";

export default function LoginPage() {
  const navigate = useNavigate();
  const initialize = useAuthStore((state) => state.initialize);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    setLoading(true);

    try {
      await loginUser({ email, password });
      await initialize();
      const { isAuthenticated, initializationError } = useAuthStore.getState();

      if (initializationError) {
        setError(initializationError);
        return;
      }
      if (!isAuthenticated) {
        setError("Unable to verify your account. Please log in again.");
        return;
      }
      navigate("/workspaces", { replace: true });
    } catch (loginError) {
      sessionStorage.removeItem("accessToken");
      setError(
        axios.isAxiosError(loginError)
          ? loginError.response?.data?.message || "Login failed"
          : "Something went wrong",
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell>
      <header className="mb-7">
        <p className="eyebrow">Welcome back</p>
        <h1 className="page-title mt-2">Sign in to BugTrace</h1>
        <p className="mt-2 text-sm text-secondary">Continue to your team’s workspaces.</p>
      </header>

      <form className="space-y-5" onSubmit={handleSubmit}>
        <div>
          <label htmlFor="email" className="field-label">Email address</label>
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-secondary" size={17} aria-hidden="true" />
            <input
              id="email"
              className="input-control pl-10"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="you@example.com"
            />
          </div>
        </div>

        <PasswordField
          id="password"
          label="Password"
          value={password}
          onChange={setPassword}
          autoComplete="current-password"
          placeholder="Enter your password"
        />

        {error && (
          <p className="form-error flex items-start gap-2" role="alert">
            <AlertCircle size={17} className="mt-0.5 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </p>
        )}

        <button type="submit" className="button-primary w-full" disabled={loading} aria-busy={loading}>
          {loading && <BugLoader variant="button" />}
          {loading ? "Signing in..." : "Sign in"}
        </button>
      </form>

      <p className="mt-6 text-center text-sm text-secondary">
        Don’t have an account?{" "}
        <Link to="/register" className="font-semibold text-primary underline-offset-4 hover:underline">
          Create account
        </Link>
      </p>
    </AuthShell>
  );
}
