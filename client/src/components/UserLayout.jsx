import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { Compass, Home, Info, Menu, PhoneCall, Store, UtensilsCrossed, X } from 'lucide-react';
import useScrollLock from '../hooks/useScrollLock';

const navItems = [
  { label: 'Нүүр', shortLabel: 'Нүүр', path: '/', icon: Home },
  { label: 'Ресторан & Лаунж', shortLabel: 'Рест', path: '/restaurants-lounges', icon: Store },
  { label: 'Таны хэрэгцээнд', shortLabel: 'Хэрэгцээ', path: '/needs', icon: Compass },
  { label: 'Холбоо барих', shortLabel: 'Холбогдох', path: '/contact', icon: PhoneCall },
  { label: 'Танилцуулга', shortLabel: 'Бидний тухай', path: '/about', icon: Info },
];

export default function UserLayout({ children }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  useScrollLock(mobileOpen, true);
  const navigate = useNavigate();

  const handleLogoClick = (event) => {
    event.preventDefault();
    setMobileOpen(false);
    navigate('/', { state: { resetAt: Date.now() } });
    window.dispatchEvent(new CustomEvent('ubtable:home-reset'));
    window.setTimeout(() => {
      window.dispatchEvent(new CustomEvent('ubtable:home-reset'));
      window.scrollTo({ top: 0, left: 0, behavior: 'smooth' });
    }, 0);
  };

  const navLinkClass = ({ isActive }) =>
    `rounded-lg px-3 py-2 text-xs font-extrabold transition-colors ${
      isActive
        ? 'bg-lounge-primary/15 text-lounge-accent shadow-[0_0_12px_rgba(255,168,0,0.18)]'
        : 'text-lounge-muted hover:bg-lounge-card hover:text-lounge-accent'
    }`;

  return (
    <div className="min-h-screen bg-[#15130f] text-[#e8e1db]">
      <div className="absolute top-0 left-0 w-full h-96 bg-[radial-gradient(circle_at_top,rgba(255,168,0,0.11),transparent_52%)] pointer-events-none" />

      <header className="relative z-10 w-full border-b border-lounge-border/40 bg-[#12110e]/88 backdrop-blur">
        <div className="mx-auto flex h-16 w-full max-w-[1440px] items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link to="/" onClick={handleLogoClick} className="flex items-center gap-3">
          <span className="ub-script-logo" aria-label="UBTable Logo">
            <UtensilsCrossed className="ub-script-logo-icon" aria-hidden="true" />
            UBTable
          </span>
        </Link>

        <nav className="hidden lg:flex items-center gap-2">
          {navItems.map((item) => (
            <NavLink key={item.path} to={item.path} className={navLinkClass}>
              {item.label}
            </NavLink>
          ))}
        </nav>

        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          className="lg:hidden inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-lounge-border bg-lounge-card text-lounge-accent"
          aria-label="Цэс нээх"
        >
          <Menu className="h-5 w-5" />
        </button>
        </div>
      </header>

      {mobileOpen && (
        <div className="fixed inset-0 z-[90] lg:hidden">
          <button
            type="button"
            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
            aria-label="Цэс хаах"
          />
          <aside className="absolute left-0 top-0 h-full w-[min(82vw,320px)] overflow-y-auto border-r border-lounge-border bg-[#12110e] p-5 shadow-2xl animate-[lounge-drawer-in_0.25s_ease-out]">
            <div className="mb-6 flex items-center justify-between">
              <Link to="/" onClick={handleLogoClick} className="flex items-center gap-3">
                <span className="ub-script-logo ub-script-logo-sm" aria-label="UBTable Logo">
                  <UtensilsCrossed className="ub-script-logo-icon" aria-hidden="true" />
                  UBTable
                </span>
              </Link>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="rounded-lg p-2 text-lounge-muted hover:bg-lounge-card hover:text-white"
                aria-label="Цэс хаах"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex flex-col gap-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.path}
                    to={item.path}
                    end={item.path === '/'}
                    onClick={() => setMobileOpen(false)}
                    className={({ isActive }) =>
                      `flex items-center gap-3 rounded-xl px-3 py-3.5 text-sm font-extrabold transition-colors ${
                        isActive
                          ? 'bg-lounge-primary/15 text-lounge-accent shadow-[0_0_12px_rgba(255,168,0,0.18)]'
                          : 'text-lounge-muted hover:bg-lounge-card hover:text-lounge-accent'
                      }`
                    }
                  >
                    <Icon className="h-5 w-5 shrink-0" />
                    {item.label}
                  </NavLink>
                );
              })}
            </nav>
          </aside>
        </div>
      )}

      <main className="relative z-10">{children}</main>

      <footer className="relative z-10 mt-12 w-full border-t border-lounge-border/30">
        <div className="mx-auto flex w-full max-w-[1440px] flex-col items-center justify-between gap-4 px-4 py-6 text-xs text-lounge-muted/70 sm:flex-row sm:px-6 lg:px-8">
          <p>&copy; {new Date().getFullYear()} UBTable System. Бүх эрх хуулиар хамгаалагдсан.</p>
          <div className="flex flex-wrap justify-center items-center gap-3 sm:gap-6 text-center">
            <Link to="/terms" className="transition-colors hover:text-lounge-accent">
              Үйлчилгээний нөхцөл
            </Link>
            <span className="text-lounge-border">•</span>
            <Link to="/privacy" className="transition-colors hover:text-lounge-accent">
              Нууцлалын бодлого
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
