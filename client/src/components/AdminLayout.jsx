import { useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { LayoutDashboard, Building2, LogOut, Menu, X } from 'lucide-react';
import useScrollLock from '../hooks/useScrollLock';

export default function AdminLayout({ children }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  useScrollLock(mobileOpen, true);
  const navigate = useNavigate();
  const admin = JSON.parse(localStorage.getItem('admin_user') || '{}');

  const handleLogout = () => {
    localStorage.removeItem('admin_token');
    localStorage.removeItem('admin_user');
    navigate('/admin/login');
  };

  const navItems = [
    { name: 'Статистик', path: '/admin/dashboard', icon: LayoutDashboard },
    { name: 'Байгууллага', path: '/admin/organizations', icon: Building2 },
  ];

  return (
    <div className="min-h-dvh min-w-0 bg-lounge-black text-white flex">
      {mobileOpen && <button type="button" aria-label="Admin цэсний дэвсгэр хаах" onClick={() => setMobileOpen(false)} className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm lg:hidden" />}
      <aside aria-label="Admin navigation" className={`fixed inset-y-0 left-0 z-50 flex h-dvh w-[min(82vw,288px)] shrink-0 flex-col overflow-y-auto border-r border-lounge-border bg-lounge-card transition-transform lg:sticky lg:top-0 lg:w-64 lg:visible lg:translate-x-0 ${mobileOpen ? 'visible translate-x-0' : 'invisible -translate-x-full'}`}>
        <div className="flex items-center justify-between gap-2 p-5 border-b border-lounge-border">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-lounge-yellow flex items-center justify-center font-black text-lounge-black">
              A
            </div>
            <div className="min-w-0">
              <span className="font-bold block text-sm">Admin Panel</span>
              <span className="block break-all text-[10px] text-lounge-muted">{admin.email}</span>
            </div>
          </div>
          <button type="button" aria-label="Admin цэс хаах" onClick={() => setMobileOpen(false)} className="shrink-0 rounded-lg p-2 text-lounge-muted lg:hidden"><X className="h-5 w-5" /></button>
        </div>

        <nav className="flex-1 p-4 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.path}
                to={item.path}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold transition-all ${
                    isActive
                      ? 'bg-lounge-yellow text-lounge-black'
                      : 'text-lounge-muted hover:bg-lounge-black hover:text-white'
                  }`
                }
              >
                <Icon className="w-5 h-5" />
                {item.name}
              </NavLink>
            );
          })}
        </nav>

        <div className="p-4 border-t border-lounge-border">
          <button
            onClick={handleLogout}
            className="flex items-center gap-3 w-full px-4 py-3 rounded-xl text-sm font-semibold text-red-400 hover:bg-red-500/10"
          >
            <LogOut className="w-5 h-5" />
            Гарах
          </button>
        </div>
      </aside>

      <div className="min-w-0 flex-1">
        <header className="flex min-h-16 items-center gap-3 border-b border-lounge-border bg-lounge-card px-3 py-3 lg:hidden">
          <button type="button" aria-label="Admin цэс нээх" aria-expanded={mobileOpen} onClick={() => setMobileOpen(true)} className="rounded-lg border border-lounge-border p-2"><Menu className="h-6 w-6" /></button>
          <div className="min-w-0"><p className="font-bold">Admin Panel</p><p className="truncate text-xs text-lounge-muted">{admin.email}</p></div>
        </header>
        <main className="admin-content min-w-0 p-3 sm:p-6">{children}</main>
      </div>
    </div>
  );
}
