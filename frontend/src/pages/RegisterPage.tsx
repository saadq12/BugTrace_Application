import { useState, type FormEvent } from "react";
import { AlertCircle, Mail, UserRound } from "lucide-react";
import { Link, useNavigate } from "react-router";
import axios from "axios";

import AuthShell from "../components/layout/AuthShell";
import PasswordField from "../components/ui/PasswordField";
import { registerUser } from "../services/authService";
import BugLoader from "../components/common/BugLoader";

export default function RegisterPage() {
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setLoading(true);
    try {
      await registerUser({ name, email, password });
      navigate("/login", {
        replace: true,
        state: { message: "Registration successful. Please log in." },
      });
    } catch (registrationError) {
      setError(
        axios.isAxiosError(registrationError)
          ? registrationError.response?.data?.message || "Registration failed"
          : "Something went wrong",
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell>
      <header className="mb-6">
        <p className="eyebrow">Get started</p>
        <h1 className="page-title mt-2">Create an account</h1>
        <p className="mt-2 text-sm text-secondary">Set up your BugTrace account to collaborate with your team.</p>
      </header>

      <form className="space-y-4" onSubmit={handleSubmit}>
        <div>
          <label htmlFor="name" className="field-label">Full name</label>
          <div className="relative">
            <UserRound className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-secondary" size={17} aria-hidden="true" />
            <input
              id="name"
              className="input-control pl-10"
              type="text"
              required
              autoComplete="name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Your name"
            />
          </div>
        </div>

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
          autoComplete="new-password"
          placeholder="Create a password"
        />
        <PasswordField
          id="confirmPassword"
          label="Confirm password"
          value={confirmPassword}
          onChange={setConfirmPassword}
          autoComplete="new-password"
          placeholder="Enter your password again"
        />

        {error && (
          <p className="form-error flex items-start gap-2" role="alert">
            <AlertCircle size={17} className="mt-0.5 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </p>
        )}

        <button type="submit" className="button-primary w-full" disabled={loading} aria-busy={loading}>
          {loading && <BugLoader variant="button" />}
          {loading ? "Creating account..." : "Create account"}
        </button>
      </form>

      <p className="mt-6 text-center text-sm text-secondary">
        Already have an account?{" "}
        <Link to="/login" className="font-semibold text-primary underline-offset-4 hover:underline">
          Sign in
        </Link>
      </p>
    </AuthShell>
  );
}
