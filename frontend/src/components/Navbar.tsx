import { LogOut, Moon, ShieldCheck, Sun } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export function Navbar() {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [theme, setTheme] = useState<'dark' | 'light'>(() =>
    document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark'
  );

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  if (!user) {
    return null;
  }

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <header className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-5">
      <Link
        to="/"
        className="font-display inline-flex items-center gap-2 text-2xl font-extrabold tracking-tight text-[var(--ink)]"
      >
        <span className="relative mr-3 inline-flex items-center" aria-hidden="true">
          <span className="inline-block h-3.5 w-3.5 rounded-full bg-[var(--pink)]" />
          <span className="-ml-1 inline-block h-3.5 w-3.5 rounded-full bg-[var(--sun)]" />
        </span>
        <span>EventCraft</span>
      </Link>

      <nav aria-label="Main" className="flex flex-wrap items-center gap-2">
        <Link
          to="/"
          aria-pressed={location.pathname === '/'}
          className="riso-nav-pill text-sm"
        >
          Events
        </Link>
        <Link
          to="/bookings"
          aria-pressed={location.pathname === '/bookings'}
          className="riso-nav-pill text-sm"
        >
          My bookings
        </Link>
        {user.role === 'admin' && (
          <Link
            to="/admin"
            aria-pressed={location.pathname === '/admin'}
            className="riso-nav-pill inline-flex items-center gap-1.5 text-sm"
          >
            <ShieldCheck className="h-4 w-4" />
            <span>Admin</span>
          </Link>
        )}
      </nav>

      <div className="flex items-center gap-2.5">
        <button
          type="button"
          aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
          onClick={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
          className="riso-btn-alt inline-flex items-center justify-center rounded-full p-2"
        >
          {theme === 'dark' ? <Sun className="h-4 w-4 text-[var(--sun)]" /> : <Moon className="h-4 w-4" />}
        </button>

        <div className="hidden items-center gap-2 rounded-full border-2 border-[var(--line)] bg-[var(--card)] px-3 py-1 text-xs font-semibold sm:flex">
          <span>{user.name}</span>
          <span
            className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase ${
              user.role === 'admin'
                ? 'bg-[var(--sun)] text-[#1b1464]'
                : 'bg-[var(--paper)] text-[var(--ink)]'
            }`}
          >
            {user.role}
          </span>
        </div>

        <button
          type="button"
          onClick={handleLogout}
          className="riso-btn-alt inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold"
        >
          <LogOut className="h-3.5 w-3.5" />
          <span>Sign Out</span>
        </button>
      </div>
    </header>
  );
}
