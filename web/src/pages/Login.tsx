import { AlertTriangle, Eye, EyeOff } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";

import { useAuth } from "../hooks/useAuth";
import { errorText } from "../lib/errors";

const SIGNAL_PATH = [
  ["01", "Capture trigger", "Command from console or app"],
  ["02", "STM32F103", "Alarm logic + LEDs · offline safe"],
  ["03", "ESP32-CAM", "Frame capture · UART bridge"],
  ["04", "Sentinel backend", "Face verify · history · alerts"],
];

export default function Login() {
  const { isAuthenticated, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from ?? "/";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (isAuthenticated) return <Navigate to="/" replace />;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await login(email.trim(), password);
      navigate(from, { replace: true });
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-bg px-4 py-8 sm:px-6 lg:flex lg:items-center">
      <div className="mx-auto grid w-full max-w-5xl gap-10 lg:grid-cols-[1.1fr_420px] lg:gap-14">
        <div>
          <div className="flex items-center gap-3">
            <svg viewBox="0 0 32 32" className="h-9 w-9" aria-hidden="true">
              <rect width="32" height="32" rx="7" fill="#0F1B2D" />
              <path
                d="M16 5.5l8 3.2v6.6c0 5.2-3.4 9.1-8 11.2-4.6-2.1-8-6-8-11.2V8.7l8-3.2z"
                fill="none"
                stroke="#19C3B1"
                strokeWidth="1.8"
                strokeLinejoin="round"
              />
              <path
                d="M12.4 16.2l2.5 2.5 4.7-5"
                fill="none"
                stroke="#19C3B1"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <div>
              <p className="text-sm font-semibold tracking-tight">Sentinel</p>
              <p className="mono text-subtle">AI face-verified security</p>
            </div>
          </div>

          <h1 className="mt-10 text-[2rem] font-bold leading-[2.25rem] tracking-tight">
            Security console
          </h1>
          <p className="mt-3 max-w-[58ch] text-sm leading-relaxed text-muted">
            Review motion events, verify who was seen, enroll residents, and control the
            STM32/ESP32-CAM unit. Unknown faces raise the local alarm and appear here within
            seconds.
          </p>

          <div className="mt-8 overflow-hidden rounded-md border border-line bg-surface">
            <div className="flex items-center justify-between border-b border-line px-4 py-2.5">
              <span className="label">Signal path</span>
              <span className="mono text-subtle">UART · 115200 8N1</span>
            </div>
            <ul>
              {SIGNAL_PATH.map(([index, name, detail]) => (
                <li
                  key={index}
                  className="flex items-baseline gap-3 border-b border-line px-4 py-3 last:border-0"
                >
                  <span className="mono w-6 shrink-0 text-subtle">{index}</span>
                  <div className="min-w-0">
                    <p className="text-sm font-medium">{name}</p>
                    <p className="mono text-subtle">{detail}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>

          <p className="mt-6 text-xs text-subtle">
            Motion stays on the STM32. Capture runs on the ESP32-CAM. Face matching runs on the
            backend.
          </p>
        </div>

        <section className="self-start rounded-md border border-line bg-surface p-6 sm:p-8">
          <h2 className="text-lg font-semibold">Sign in</h2>
          <p className="mt-1 text-sm text-muted">
            Use the owner account created when the backend first starts.
          </p>

          <form className="mt-6 space-y-4" onSubmit={submit}>
            <div>
              <label htmlFor="email" className="label mb-1.5 block">
                Email
              </label>
              <input
                id="email"
                type="email"
                name="email"
                required
                autoComplete="username"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                className="field"
                placeholder="owner@example.com"
              />
            </div>

            <div>
              <label htmlFor="password" className="label mb-1.5 block">
                Password
              </label>
              <div className="relative">
                <input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  name="password"
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  className="field pr-11"
                  placeholder="••••••••"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((value) => !value)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-subtle hover:text-text"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>

            {error ? (
              <p
                role="alert"
                className="flex items-start gap-2 rounded-md border border-alarm/30 bg-alarm/10 px-3 py-2 text-sm text-alarm"
              >
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                {error}
              </p>
            ) : null}

            <button
              type="submit"
              disabled={busy}
              className="min-h-11 w-full rounded-md bg-teal-500 px-4 text-sm font-semibold text-navy-900 transition-colors hover:bg-teal-600 disabled:opacity-60"
            >
              {busy ? "Signing in…" : "Sign in"}
            </button>
          </form>

          <p className="mt-4 text-xs text-subtle">
            Credentials come from <span className="mono">SEED_OWNER_EMAIL</span> and{" "}
            <span className="mono">SEED_OWNER_PASSWORD</span> in the backend environment.
          </p>
        </section>
      </div>
    </div>
  );
}
