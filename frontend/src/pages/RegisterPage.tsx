import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ErrorBanner } from '../components/ErrorBanner';
import { useAuth } from '../context/AuthContext';

export function RegisterPage() {
  const { register, loading } = useAuth();
  const navigate = useNavigate();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    try {
      await register(name, email, password);
      navigate('/');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to register');
    }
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
            Join{' '}
            <span className="inline-block -rotate-2 rounded-lg bg-[var(--sun)] px-1.5 text-[var(--ink)]">
              live.
            </span>
          </h1>
          <p className="mt-2 text-sm text-[var(--muted)]">
            Create an account to reserve seats and collect perforated passes.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="reg-name"
              className="mb-1 block text-xs font-bold uppercase tracking-wide text-[var(--muted)]"
            >
              Full Name
            </label>
            <input
              id="reg-name"
              type="text"
              required
              minLength={2}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Alex Craft"
              className="w-full rounded-xl border-2 border-[var(--line)] bg-[var(--paper)] px-3.5 py-2.5 text-sm text-[var(--ink)] focus:border-[var(--ink)] focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="reg-email"
              className="mb-1 block text-xs font-bold uppercase tracking-wide text-[var(--muted)]"
            >
              Email
            </label>
            <input
              id="reg-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="alex@example.com"
              className="w-full rounded-xl border-2 border-[var(--line)] bg-[var(--paper)] px-3.5 py-2.5 text-sm text-[var(--ink)] focus:border-[var(--ink)] focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="reg-password"
              className="mb-1 block text-xs font-bold uppercase tracking-wide text-[var(--muted)]"
            >
              Password
            </label>
            <input
              id="reg-password"
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 6 characters"
              className="w-full rounded-xl border-2 border-[var(--line)] bg-[var(--paper)] px-3.5 py-2.5 text-sm text-[var(--ink)] focus:border-[var(--ink)] focus:outline-none"
            />
          </div>

          <ErrorBanner message={error} />

          <button type="submit" disabled={loading} className="riso-btn w-full py-3 text-sm">
            {loading ? 'Creating account...' : 'Create Account'}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-[var(--muted)]">
          Already have an account?{' '}
          <Link to="/login" className="font-bold text-[var(--pink)] hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
