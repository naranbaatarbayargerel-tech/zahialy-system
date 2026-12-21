import { useEffect, useRef, useState } from 'react';
import { Navigate, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useSocket } from '../context/SocketContext';
import { api } from '../utils/api';
import ReservationDetailsDialog from './ReservationDetailsDialog';
import useScrollLock from '../hooks/useScrollLock';
import { AlertTriangle, BarChart3, Bell, BellRing, CreditCard, Images, LayoutDashboard, LogOut, Menu, Palette, Table2, Users, UtensilsCrossed, Wifi, WifiOff, X } from 'lucide-react';

const OWNER_THEMES = [
  { id: 'dark', name: 'Dark', color: '#2a251f' },
  { id: 'gold', name: 'Gold', color: '#e6c77f' },
  { id: 'light', name: 'Light', color: '#fff8ec' },
];

export default function Layout({ children }) {
  const {
    socket,
    notifications,
    spotlightNotification,
    unreadCount,
    connected,
    markAllAsRead,
    clearNotifications,
    dismissSpotlight,
  } = useSocket();
  const [showNotifications, setShowNotifications] = useState(false);
  const [subscription, setSubscription] = useState(null);
  const reservationDetailsRef = useRef(null);
  const [currentTime, setCurrentTime] = useState(() => Date.now());
  const [sidebarOpen, setSidebarOpen] = useState(false);
  useScrollLock(sidebarOpen, true);
  const [ownerTheme, setOwnerTheme] = useState(() => {
    const savedTheme = localStorage.getItem('owner_theme');
    return OWNER_THEMES.some((theme) => theme.id === savedTheme) ? savedTheme : 'dark';
  });
  const navigate = useNavigate();
  const location = useLocation();

  const user = JSON.parse(localStorage.getItem('owner_user') || '{}');
  const orgName = user.organization?.name || 'Миний Lounge';

  useEffect(() => {
    let active = true;
    const refresh = () => api.getSubscription()
      .then((res) => { if (active) setSubscription(res.data.organization); })
      .catch((err) => console.error('Subscription мэдээлэл авахад алдаа гарлаа:', err));
    refresh();
    window.addEventListener('owner:subscription-updated', refresh);
    const timer = window.setInterval(() => { setCurrentTime(Date.now()); refresh(); }, 30000);
    return () => { active = false; window.clearInterval(timer); window.removeEventListener('owner:subscription-updated', refresh); };
  }, [location.pathname]);

  const subscriptionActive = subscription?.isApproved && subscription.subscriptionStatus === 'active' &&
    new Date(subscription.subscriptionExpiry).getTime() > currentTime;

  useEffect(() => {
    const open = event => reservationDetailsRef.current?.open(event.detail?.id);
    window.addEventListener('owner:reservation-open', open);
    return () => window.removeEventListener('owner:reservation-open', open);
  }, []);

  const handleLogout = () => {
    localStorage.removeItem('owner_token');
    localStorage.removeItem('owner_user');
    window.location.href = '/login';
  };

  const handleThemeChange = (themeId) => {
    setOwnerTheme(themeId);
    localStorage.setItem('owner_theme', themeId);
  };

  const openReservationNotification = (notification) => {
    setShowNotifications(false);
    dismissSpotlight();
    markAllAsRead();
    if (notification?.data?.id) reservationDetailsRef.current?.open(notification.data.id);
    else navigate('/dashboard');
  };

  const requestBrowserNotifications = () => {
    if ('Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission().catch(() => {});
    }
  };

  const isExpiringSoon = () => {
    if (!subscription?.subscriptionExpiry) return false;
    const expiry = new Date(subscription.subscriptionExpiry);
    const diffDays = Math.ceil((expiry - new Date()) / (1000 * 60 * 60 * 24));
    return subscription.subscriptionStatus === 'active' && diffDays >= 0 && diffDays <= 3;
  };

  const daysToExpiry = () => {
    if (!subscription?.subscriptionExpiry) return 0;
    const expiry = new Date(subscription.subscriptionExpiry);
    return Math.max(0, Math.ceil((expiry - new Date()) / (1000 * 60 * 60 * 24)));
  };

  const navItems = [
    { name: 'Хянах самбар', path: '/dashboard', icon: LayoutDashboard },
    { name: 'Ширээний удирдлага', path: '/tables', icon: Table2 },
    { name: 'Меню удирдлага', path: '/menu', icon: UtensilsCrossed },
    { name: 'Зураг засах', path: '/gallery', icon: Images },
    { name: 'Ажилтны удирдлага', path: '/staff', icon: Users },
    { name: 'Статистик & тайлан', path: '/statistics', icon: BarChart3 },
    { name: 'Төлбөр төлөх / Эрх сунгах', path: '/subscription', icon: CreditCard },
  ];

  if (subscription && !subscriptionActive && location.pathname !== '/subscription') {
    return <Navigate to="/subscription" replace />;
  }

  return (
    <div className="owner-theme min-h-screen bg-slate-950 text-slate-100 flex" data-owner-theme={ownerTheme}>
      {sidebarOpen && <button type="button" aria-label="Цэсний дэвсгэр хаах" onClick={() => setSidebarOpen(false)} className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm lg:hidden" />}
      <aside aria-label="Owner navigation" className={`fixed inset-y-0 left-0 z-50 h-dvh w-[min(82vw,288px)] shrink-0 overflow-y-auto bg-slate-900 border-r border-slate-800 flex flex-col transform transition-transform duration-300 lg:w-72 lg:translate-x-0 lg:visible lg:static lg:sticky lg:top-0 ${sidebarOpen ? 'translate-x-0 visible' : '-translate-x-full invisible'}`}>
        <div className="p-6 border-b border-slate-800 flex justify-between items-center">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500 flex items-center justify-center font-black text-slate-950 text-xl shadow-lg shadow-amber-500/20">
              L
            </div>
            <div>
              <span className="font-bold text-slate-100 text-lg tracking-tight block">Lounge Platform</span>
              <span className="text-xs text-slate-500">Owner хянах самбар</span>
            </div>
          </div>
          <button aria-label="Owner цэс хаах" className="lg:hidden p-2 text-slate-400 hover:text-slate-100" onClick={() => setSidebarOpen(false)}>
            <X className="w-6 h-6" />
          </button>
        </div>

        <nav className="flex-1 p-4 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.path}
                to={item.path}
                onClick={() => setSidebarOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-4 py-3.5 rounded-xl text-sm font-semibold transition-all ${
                    isActive
                      ? 'bg-amber-500 text-slate-950 shadow-lg shadow-amber-500/10'
                      : 'text-slate-400 hover:bg-slate-800/50 hover:text-slate-200'
                  }`
                }
              >
                <Icon className="w-5 h-5 shrink-0" />
                {item.name}
              </NavLink>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-800">
          <button
            onClick={handleLogout}
            className="flex items-center gap-3 w-full px-4 py-3 rounded-xl text-sm font-semibold text-red-400 hover:bg-red-500/10 transition-colors"
          >
            <LogOut className="w-5 h-5 shrink-0" />
            Гарах
          </button>
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0 relative">
        <header className="relative min-h-20 bg-slate-900 border-b border-slate-800 px-3 py-3 sm:px-6 flex justify-between gap-2 items-center shrink-0 z-40">
          <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-4">
            <button aria-label="Owner цэс нээх" aria-expanded={sidebarOpen} className="lg:hidden shrink-0 p-2 text-slate-400 hover:text-slate-200" onClick={() => setSidebarOpen(true)}>
              <Menu className="w-6 h-6" />
            </button>
            <div className="min-w-0">
              <h2 title={orgName} className="truncate text-base sm:text-xl font-bold text-slate-100 tracking-tight">{orgName}</h2>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 mt-0.5">
                {subscriptionActive ? (
                  <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-green-500/10 text-green-400 border border-green-500/20">
                    Идэвхтэй: {new Date(subscription.subscriptionExpiry).toLocaleDateString()}
                  </span>
                ) : (
                  <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-red-500/10 text-red-400 border border-red-500/20 animate-pulse">
                    Хаагдсан
                  </span>
                )}

                {connected ? (
                  <span className="inline-flex items-center gap-1 text-[10px] text-green-500">
                    <Wifi className="w-3.5 h-3.5" /> Шууд холболттой
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-[10px] text-red-500">
                    <WifiOff className="w-3.5 h-3.5" /> Холболт тасарсан
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2 sm:gap-3 relative">
            <select aria-label="Өнгөний горим" value={ownerTheme} onChange={event => handleThemeChange(event.target.value)} className="h-11 w-20 rounded-xl border border-slate-700 bg-slate-800 px-2 text-xs text-slate-200 sm:hidden">
              {OWNER_THEMES.map(theme => <option key={theme.id} value={theme.id}>{theme.name}</option>)}
            </select>
            <div className="hidden sm:flex items-center gap-2 rounded-2xl border border-slate-700/60 bg-slate-800/70 p-1.5 shadow-sm">
              <div className="hidden h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-900 text-amber-400 sm:flex">
                <Palette className="h-4 w-4" />
              </div>
              {OWNER_THEMES.map((theme) => (
                <button
                  key={theme.id}
                  type="button"
                  onClick={() => handleThemeChange(theme.id)}
                  className={`flex h-9 shrink-0 items-center gap-2 rounded-xl border px-2 text-xs font-black transition-all sm:px-3 ${
                    ownerTheme === theme.id
                      ? 'border-amber-400 bg-amber-400 text-slate-950 shadow-lg shadow-amber-500/15'
                      : 'border-transparent text-slate-400 hover:bg-slate-900 hover:text-slate-100'
                  }`}
                  title={`${theme.name} theme`}
                >
                  <span
                    className="h-3 w-3 rounded-full border border-white/30"
                    style={{ backgroundColor: theme.color }}
                  />
                  <span className="hidden lg:inline">{theme.name}</span>
                </button>
              ))}
            </div>

            <button
              aria-label="Мэдэгдэл нээх"
              onClick={() => {
                requestBrowserNotifications();
                setShowNotifications(!showNotifications);
                markAllAsRead();
              }}
              className={`p-3 rounded-xl transition-all relative border ${
                unreadCount > 0
                  ? 'bg-red-600 text-white border-red-400 shadow-lg shadow-red-500/30 animate-pulse'
                  : 'bg-slate-800/80 hover:bg-slate-800 text-slate-300 hover:text-slate-100 border-slate-700/50'
              }`}
              title={unreadCount > 0 ? `${unreadCount} шинэ мэдэгдэл` : 'Мэдэгдэл'}
            >
              {unreadCount > 0 ? (
                <BellRing className="w-5 h-5 fill-white" />
              ) : (
                <Bell className="w-5 h-5" />
              )}
              {unreadCount > 0 && (
                <span className="absolute -top-2 -right-2 min-w-6 h-6 px-1.5 bg-red-500 text-white font-black text-[11px] rounded-full flex items-center justify-center border-2 border-slate-900">
                  {unreadCount > 99 ? '99+' : unreadCount}
                </span>
              )}
            </button>

            {showNotifications && (
              <div className="absolute right-0 top-14 w-80 max-w-[calc(100vw-1.5rem)] bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl p-4 z-50 text-sm">
                <div className="flex justify-between items-center border-b border-slate-800 pb-3 mb-3">
                  <h3 className="font-bold text-slate-200">Мэдэгдлүүд</h3>
                  <div className="flex gap-2">
                    <button onClick={clearNotifications} className="text-xs text-slate-500 hover:text-slate-300">Цэвэрлэх</button>
                    <button onClick={() => setShowNotifications(false)} className="text-xs text-slate-500 hover:text-slate-300">Хаах</button>
                  </div>
                </div>

                <div className="space-y-3 max-h-64 overflow-y-auto">
                  {notifications.length === 0 ? (
                    <p className="text-slate-500 text-center py-4 text-xs">Мэдэгдэл байхгүй байна.</p>
                  ) : (
                    notifications.map((notification) => (
                      <button type="button" key={notification.id} onClick={() => openReservationNotification(notification)} className="w-full p-3 text-left rounded-xl bg-slate-800/40 border border-slate-800 hover:border-amber-500/50 focus-visible:outline-amber-400 flex flex-col gap-1">
                        <div className="flex justify-between items-start">
                          <span className={`font-semibold text-xs ${
                            notification.type === 'success'
                              ? 'text-green-400'
                              : notification.type === 'error'
                                ? 'text-red-400'
                                : 'text-amber-400'
                          }`}>{notification.title}</span>
                          <span className="text-[10px] text-slate-500">
                            {new Date(notification.time).toLocaleTimeString()}
                          </span>
                        </div>
                        <p className="text-xs text-slate-300 leading-normal">{notification.message}</p>
                        {notification.data?.guestPhone && <p className="text-xs font-semibold text-slate-200">Утас: {notification.data.guestPhone}</p>}
                        <span className="mt-1 text-xs font-bold text-amber-400">Дэлгэрэнгүй харах →</span>
                      </button>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>
        </header>

        {spotlightNotification && (
          <div className="fixed right-5 top-24 z-[70] w-[min(420px,calc(100vw-2rem))]">
            <div className="relative overflow-hidden rounded-2xl border border-amber-400/50 bg-slate-950 shadow-2xl shadow-amber-500/20 animate-pulse">
              <div className="absolute inset-x-0 top-0 h-1 bg-amber-400" />
              <button
                type="button"
                onClick={dismissSpotlight}
                className="absolute right-3 top-3 rounded-full p-1 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
                aria-label="Мэдэгдэл хаах"
              >
                <X className="h-4 w-4" />
              </button>

              <button
                type="button"
                onClick={() => openReservationNotification(spotlightNotification)}
                className="w-full p-5 pr-11 text-left"
              >
                <div className="flex items-start gap-4">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-amber-400 text-slate-950 shadow-lg shadow-amber-400/30">
                    <BellRing className="h-6 w-6" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-base font-black text-amber-300">{spotlightNotification.title}</h3>
                      <span className="rounded-full bg-red-500 px-2 py-0.5 text-[10px] font-black uppercase text-white">
                        Яаралтай
                      </span>
                    </div>
                    <p className="mt-1 text-sm font-semibold leading-relaxed text-slate-100">
                      {spotlightNotification.message}
                    </p>
                    <p className="mt-3 text-xs font-bold text-amber-300">
                      Дараад захиалагчийн мэдээлэл харах
                    </p>
                  </div>
                </div>
              </button>
            </div>
          </div>
        )}

        {subscription && !subscriptionActive && location.pathname !== '/subscription' && (
          <div className="flex items-center justify-between gap-4 border-b border-red-500/20 bg-red-500/10 px-6 py-3">
            <p className="text-sm text-red-300">Эрх түр хаалттай тул шинэ захиалга авах боломжгүй. 50,000₮ төлж 1 сараар сунгана уу.</p>
            <button onClick={() => navigate('/subscription')} className="shrink-0 rounded-lg bg-amber-500 px-4 py-2 text-sm font-bold text-slate-950">Эрх сунгах</button>
          </div>
        )}
        {subscriptionActive && isExpiringSoon() && (
          <div className="bg-amber-500/10 border-b border-amber-500/20 px-6 py-3 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <AlertTriangle className="w-5 h-5 text-amber-500 shrink-0" />
              <p className="text-xs text-amber-400 leading-normal">
                <strong>Анхаар:</strong> Таны subscription {daysToExpiry()} хоногийн дараа дуусна. Үйлчилгээгээ тасалдуулахгүй байхын тулд төлбөрөө урьдчилан сунгана уу.
              </p>
            </div>
            <button
              onClick={() => navigate('/subscription')}
              className="px-3 py-1.5 bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-bold rounded-lg shrink-0 transition-colors"
            >
              Сунгах
            </button>
          </div>
        )}

        <main className="owner-content min-w-0 flex-1 p-3 sm:p-6">
          {children}
        </main>
        <ReservationDetailsDialog ref={reservationDetailsRef} socket={socket} />
      </div>
    </div>
  );
}
