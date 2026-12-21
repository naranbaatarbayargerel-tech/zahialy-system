import { useEffect, useState } from 'react';
import { Clock } from 'lucide-react';

export default function OtpCountdown({ expiresAt, onExpire }) {
  const [now, setNow] = useState(() => Date.now());
  const deadline = Date.parse(expiresAt);
  const seconds = Number.isFinite(deadline) ? Math.max(0, Math.ceil((deadline - now) / 1000)) : 0;
  const formatted = `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;

  useEffect(() => {
    let expired = false;
    const update = () => {
      const current = Date.now();
      setNow(current);
      if (!expired && (!Number.isFinite(deadline) || current >= deadline)) {
        expired = true;
        onExpire();
      }
    };
    const timer = window.setInterval(update, 1000);
    const expiryTimer = window.setTimeout(update, Math.max(0, deadline - Date.now()) || 0);
    document.addEventListener('visibilitychange', update);
    return () => {
      window.clearInterval(timer);
      window.clearTimeout(expiryTimer);
      document.removeEventListener('visibilitychange', update);
    };
  }, [deadline, onExpire]);

  return <div className={`flex items-center justify-center gap-2 rounded-xl border px-4 py-3 text-sm ${seconds > 0 ? 'border-lounge-accent/30 bg-lounge-accent/10 text-lounge-gold' : 'border-red-500/30 bg-red-500/10 text-red-300'}`}>
    <Clock className="h-4 w-4" />
    {seconds > 0 ? <><span>Кодын хүчинтэй хугацаа</span><span role="timer" aria-live="off" className="font-mono text-lg font-extrabold tabular-nums">{formatted}</span></> : <span role="status">Кодын хугацаа дууссан. Дахин код авна уу.</span>}
  </div>;
}
