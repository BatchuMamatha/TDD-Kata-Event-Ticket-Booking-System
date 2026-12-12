import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ErrorBanner } from '../components/ErrorBanner';
import { useAuth } from '../context/AuthContext';

export function LoginPage() {
  const { login, loading } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await login(email, password);
      navigate('/');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in');
    }
  };

  const demoUserEmail = import.meta.env.VITE_DEMO_USER_EMAIL ?? 'alex@eventcraft.dev';
  const demoUserPassword = import.meta.env.VITE_DEMO_USER_PASSWORD ?? '';
  const demoAdminEmail = import.meta.env.VITE_DEMO_ADMIN_EMAIL ?? 'admin@eventcraft.dev';
  const demoAdminPassword = import.meta.env.VITE_DEMO_ADMIN_PASSWORD ?? '';

  const fillDemo = (demoEmail: string, demoPassword: string) => {
    setEmail(demoEmail);
    if (demoPassword) {
      setPassword(demoPassword);
    }
    setError(null);
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[var(--paper)] px-4 py-12">
      <div className="riso-card riso-shadow-pink w-full max-w-md p-8">
        <div className="mb-6">
          <div className="font-display inline-flex items-center gap-2 text-2xl font-extrabold text-[var(--ink)]">
            <span className="relative mr-3 inline-flex items-center" aria-hidden="true">
              <span className="inline-block h-3.5 w-3.5 rounded-full bg-[var(--pink)]" />
              <span className="-ml-1 inline-block h-3.5 w-3.5 rounded-full bg-[var(--sun)]" />
            </span>
            <span>EventCraft</span>
          </div>
          <h1 className="mt-4 text-4xl font-extrabold tracking-tight text-[var(--ink)]">
            Pick your{' '}
            <span className="inline-block -rotate-2 rounded-lg bg-[var(--sun)] px-1.5 text-[var(--ink)]">
              seat.
            </span>
          </h1>
          <p className="mt-2 text-sm text-[var(--muted)]">
            Sign in to explore live seats, hold tickets, and manage passes.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="login-email"
              className="mb-1 block text-xs font-bold uppercase tracking-wide text-[var(--muted)]"
            >
              Email
            </label>
            <input
              id="login-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full rounded-xl border-2 border-[var(--line)] bg-[var(--paper)] px-3.5 py-2.5 text-sm text-[var(--ink)] focus:border-[var(--ink)] focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="login-password"
              className="mb-1 block text-xs font-bold uppercase tracking-wide text-[var(--muted)]"
            >
              Password
            </label>
            <input
              id="login-password"
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full rounded-xl border-2 border-[var(--line)] bg-[var(--paper)] px-3.5 py-2.5 text-sm text-[var(--ink)] focus:border-[var(--ink)] focus:outline-none"
            />
          </div>

          <ErrorBanner message={error} />

          <button type="submit" disabled={loading} className="riso-btn w-full py-3 text-sm">
            {loading ? 'Signing in...' : 'Sign In'}
          </button>
        </form>

        <div className="mt-6 rounded-2xl border-2 border-[var(--line)] bg-[var(--paper)] p-3.5">
          <p className="mb-2 text-xs font-bold uppercase tracking-wide text-[var(--muted)]">
            Seeded Demo Accounts
          </p>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => fillDemo(demoUserEmail, demoUserPassword)}
              className="rounded-xl border-2 border-[var(--ink)] bg-[var(--card)] px-2.5 py-1.5 text-xs font-bold text-[var(--ink)] hover:bg-[var(--sun)] hover:text-[#1b1464]"
            >
              Demo User
            </button>
            <button
              type="button"
              onClick={() => fillDemo(demoAdminEmail, demoAdminPassword)}
              className="rounded-xl border-2 border-[var(--ink)] bg-[var(--mint)] px-2.5 py-1.5 text-xs font-bold text-[#06281f] hover:brightness-105"
            >
              Demo Admin
            </button>
          </div>
        </div>

        <p className="mt-6 text-center text-sm text-[var(--muted)]">
          New to EventCraft?{' '}
          <Link to="/register" className="font-bold text-[var(--pink)] hover:underline">
            Create an account
          </Link>
        </p>
      </div>
    </div>
  );
}
