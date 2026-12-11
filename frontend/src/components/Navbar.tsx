import { CalendarDays, LogOut, ShieldCheck, Ticket } from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export function Navbar() {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  if (!user) {
    return null;
  }

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const navLinkClass = (path: string) => {
    const active = location.pathname === path;
    return `inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition ${
      active
        ? 'bg-indigo-50 text-indigo-700'
        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
    }`;
  };

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
        <div className="flex items-center gap-6">
          <Link to="/" className="flex items-center gap-2 text-lg font-bold tracking-tight text-slate-900">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm">
              <Ticket className="h-5 w-5" />
            </span>
            <span>EventCraft</span>
          </Link>

          <nav className="flex items-center gap-1">
            <Link to="/" className={navLinkClass('/')}>
              <CalendarDays className="h-4 w-4" />
              <span>Upcoming Events</span>
            </Link>
            <Link to="/bookings" className={navLinkClass('/bookings')}>
              <Ticket className="h-4 w-4" />
              <span>My Bookings</span>
            </Link>
            {user.role === 'admin' && (
              <Link to="/admin" className={navLinkClass('/admin')}>
                <ShieldCheck className="h-4 w-4" />
                <span>Admin Console</span>
              </Link>
            )}
          </nav>
        </div>

        <div className="flex items-center gap-3">
          <div className="hidden items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs sm:flex">
            <span className="font-semibold text-slate-800">{user.name}</span>
            <span
              className={`rounded-full px-2 py-0.5 font-semibold uppercase tracking-wide ${
                user.role === 'admin'
                  ? 'bg-indigo-100 text-indigo-700'
                  : 'bg-slate-200 text-slate-700'
              }`}
            >
              {user.role}
            </span>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-100"
          >
            <LogOut className="h-4 w-4" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>
    </header>
  );
}
