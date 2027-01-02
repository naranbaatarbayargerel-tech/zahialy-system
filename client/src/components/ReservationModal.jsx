import { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { publicApi } from '../utils/api';
import OtpCountdown from './OtpCountdown';
import { X, Minus, Plus, Loader2, CheckCircle } from 'lucide-react';

const FIELD_GROUP = 'divide-y divide-lounge-border/25 overflow-hidden rounded-2xl bg-lounge-black';
const FIELD_ROW = 'reservation-field flex min-h-[50px] items-center gap-3 px-4 transition-colors focus-within:bg-lounge-dark';
const FIELD_LABEL = 'shrink-0 text-sm text-lounge-muted';
const FIELD_INPUT = 'min-w-0 flex-1 bg-transparent py-3 text-base text-white outline-none placeholder:text-lounge-muted/50';
const PRIMARY_BUTTON = 'flex min-h-[52px] w-full touch-manipulation items-center justify-center gap-2 rounded-2xl bg-lounge-accent px-4 text-base font-bold text-lounge-black transition hover:bg-lounge-accent-light focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lounge-accent disabled:pointer-events-none disabled:opacity-60';
const STEP_BUTTON = 'flex h-9 w-9 touch-manipulation items-center justify-center rounded-full bg-lounge-accent/15 text-lounge-accent transition hover:bg-lounge-accent/25 disabled:opacity-30';

export default function ReservationModal({ organization, table, onClose, onSuccess }) {
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [loadingMessage, setLoadingMessage] = useState('');
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [reservationId, setReservationId] = useState(null);
  const [otpCode, setOtpCode] = useState('');
  const [otpExpiresAt, setOtpExpiresAt] = useState(null);
  const [otpExpired, setOtpExpired] = useState(false);
  const handleOtpExpire = useCallback(() => setOtpExpired(true), []);

  const acceptOtpResponse = response => {
    const expiresAt = response?.data?.expiresAt;
    if (!Number.isFinite(Date.parse(expiresAt))) throw new Error('Кодын хүчинтэй хугацаа ирсэнгүй. Дахин оролдоно уу.');
    setOtpExpiresAt(expiresAt);
    setOtpExpired(false);
    setOtpCode('');
    setStep(2);
  };

  useEffect(() => {
    const scrollY = window.scrollY;
    const previousOverflow = document.body.style.overflow;
    const previousPosition = document.body.style.position;
    const previousTop = document.body.style.top;
    const previousWidth = document.body.style.width;
    const previousHtmlOverflow = document.documentElement.style.overflow;
    const root = document.documentElement;

    const syncViewport = () => {
      const viewport = window.visualViewport;
      root.style.setProperty('--reservation-modal-top', `${viewport?.offsetTop || 0}px`);
      root.style.setProperty('--reservation-modal-height', `${viewport?.height || window.innerHeight}px`);
      // The on-screen keyboard shrinks only the visual viewport; undo any pinch zoom.
      const visibleHeight = viewport ? viewport.height * viewport.scale : window.innerHeight;
      document.body.classList.toggle('reservation-keyboard-open', window.innerHeight - visibleHeight > 150);
    };

    document.documentElement.style.overflow = 'hidden';
    document.body.style.overflow = 'hidden';
    document.body.style.position = 'fixed';
    document.body.style.top = `-${scrollY}px`;
    document.body.style.width = '100%';
    document.body.classList.add('reservation-modal-open');
    syncViewport();
    window.visualViewport?.addEventListener('resize', syncViewport);
    window.visualViewport?.addEventListener('scroll', syncViewport);
    window.addEventListener('resize', syncViewport);

    return () => {
      window.visualViewport?.removeEventListener('resize', syncViewport);
      window.visualViewport?.removeEventListener('scroll', syncViewport);
      window.removeEventListener('resize', syncViewport);
      root.style.removeProperty('--reservation-modal-top');
      root.style.removeProperty('--reservation-modal-height');
      document.body.classList.remove('reservation-modal-open', 'reservation-keyboard-open');
      document.documentElement.style.overflow = previousHtmlOverflow;
      document.body.style.overflow = previousOverflow;
      document.body.style.position = previousPosition;
      document.body.style.top = previousTop;
      document.body.style.width = previousWidth;
      window.scrollTo(0, scrollY);
    };
  }, []);

  const formatDateInputValue = (date) => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };
  const today = formatDateInputValue(new Date());
  const getNextReservationStart = () => {
    const next = new Date();
    next.setHours(next.getHours() + 1, 0, 0, 0);
    return {
      date: formatDateInputValue(next),
      time: `${String(next.getHours()).padStart(2, '0')}:00`,
    };
  };
  const defaultReservationStart = getNextReservationStart();

  const [form, setForm] = useState({
    reservationDate: defaultReservationStart.date,
    startTime: defaultReservationStart.time,
    guestCount: Math.min(2, table?.capacity || 2),
    guestName: '',
    guestPhone: '',
    guestEmail: '',
  });

  const maxGuests = table?.capacity || Infinity;
  const guestCount = Number(form.guestCount) || 0;

  const updateForm = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    setReservationId(null);
  };

  useEffect(() => {
    if (!successMessage) return undefined;

    const timer = setTimeout(() => {
      setSuccessMessage('');
      onClose?.();
    }, 5000);

    return () => clearTimeout(timer);
  }, [successMessage, onClose]);

  const handleCreateReservation = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      setLoadingMessage('Захиалгын сервертэй холбогдож байна…');
      await publicApi.checkReservationService();
      setLoadingMessage('Баталгаажуулах код илгээж байна…');
      let id = reservationId;
      if (!id) {
        const res = await publicApi.createReservation({
          organizationId: organization.id,
          tableId: table.id,
          guestName: form.guestName,
          guestPhone: form.guestPhone,
          guestEmail: form.guestEmail,
          reservationDate: form.reservationDate,
          startTime: form.startTime,
          guestCount: Number(form.guestCount),
        });

        id = res.data.id;
        setReservationId(id);
      }

      const otpRes = await publicApi.sendOtp(form.guestEmail, id);
      acceptOtpResponse(otpRes);
    } catch (err) {
      setError(err.message || 'Захиалга үүсгэхэд алдаа гарлаа.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    if (otpExpired || Date.parse(otpExpiresAt) <= Date.now()) {
      setError('Кодын хугацаа дууссан. Дахин код авна уу.');
      return;
    }
    if (otpCode.length !== 6) {
      setError('6 оронтой код оруулна уу.');
      return;
    }

    setLoading(true);
    setError('');

    try {
      await publicApi.verifyOtp(form.guestEmail, otpCode, reservationId);
      setSuccessMessage('Захиалга амжилттай баталгаажлаа.');
      onSuccess?.();
    } catch (err) {
      setError(err.message || 'Баталгаажуулах код буруу эсвэл хугацаа дууссан байна.');
    } finally {
      setLoading(false);
    }
  };

  const handleResendOtp = async () => {
    if (!reservationId || loading || !otpExpired) return;
    setLoading(true);
    setError('');
    try {
      acceptOtpResponse(await publicApi.sendOtp(form.guestEmail, reservationId));
    } catch (err) {
      setError(err.message || 'Код дахин илгээж чадсангүй.');
    } finally {
      setLoading(false);
    }
  };

  const modalContent = (
    <div className="reservation-modal-root fixed inset-0 flex items-center justify-center p-3 sm:p-4" role="dialog" aria-modal="true" aria-labelledby="reservation-modal-title">
      <div className="reservation-modal-backdrop absolute inset-x-0 z-0 bg-black/85 backdrop-blur-sm" onClick={onClose} />

      <div className="reservation-modal-panel relative z-10 flex min-h-0 w-full flex-col overflow-hidden border border-lounge-border/40 bg-lounge-card shadow-2xl">
        <div className="reservation-modal-header flex shrink-0 items-center justify-between gap-3 px-5 pb-3 pt-4">
          <div className="min-w-0">
            <h2 id="reservation-modal-title" className="text-xl font-bold text-white">Ширээ захиалах</h2>
            <p className="mt-0.5 truncate text-sm text-lounge-muted">
              Ширээ {table?.tableNumber} · {table?.capacity} хүртэл хүн
            </p>
          </div>
          <button type="button" onClick={onClose} aria-label="Хаах" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-lounge-black text-lounge-muted transition hover:text-white">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="reservation-modal-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-5 pt-1">
          {error && (
            <div className="mb-4 p-3 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-sm">
              {error}
            </div>
          )}

          {successMessage && (
            <div className="mb-4 p-3 rounded-xl bg-green-500/10 border border-green-500/30 text-green-400 text-sm font-bold flex items-center gap-2">
              <CheckCircle className="w-5 h-5 shrink-0 text-green-400" />
              {successMessage}
            </div>
          )}

          {step === 1 && (
            <form onSubmit={handleCreateReservation} className="reservation-booking-form flex flex-col gap-4">
              <div className={FIELD_GROUP}>
                <label className={FIELD_ROW}>
                  <span className={FIELD_LABEL}>Огноо</span>
                  <input
                    type="date"
                    value={form.reservationDate}
                    min={today}
                    onChange={(e) => updateForm('reservationDate', e.target.value)}
                    className={`reservation-picker ${FIELD_INPUT}`}
                    required
                  />
                </label>
                <label className={FIELD_ROW}>
                  <span className={FIELD_LABEL}>Эхлэх цаг</span>
                  <input
                    type="time"
                    value={form.startTime}
                    onChange={(e) => updateForm('startTime', e.target.value)}
                    className={`reservation-picker ${FIELD_INPUT}`}
                    required
                  />
                </label>
                <div className={FIELD_ROW}>
                  <label htmlFor="reservation-guests" className={`${FIELD_LABEL} flex-1`}>Зочид</label>
                  <button type="button" aria-label="Зочин хасах" disabled={guestCount <= 1} onClick={() => updateForm('guestCount', guestCount - 1)} className={STEP_BUTTON}>
                    <Minus className="h-4 w-4" />
                  </button>
                  <input
                    id="reservation-guests"
                    type="number"
                    inputMode="numeric"
                    min="1"
                    max={table?.capacity}
                    value={form.guestCount}
                    onChange={(e) => updateForm('guestCount', e.target.value)}
                    className="w-8 bg-transparent text-center text-base font-bold text-white outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none"
                    required
                  />
                  <button type="button" aria-label="Зочин нэмэх" disabled={guestCount >= maxGuests} onClick={() => updateForm('guestCount', guestCount + 1)} className={STEP_BUTTON}>
                    <Plus className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className={FIELD_GROUP}>
                <label className={FIELD_ROW}>
                  <span className={`${FIELD_LABEL} w-14`}>Нэр</span>
                  <input
                    type="text"
                    autoComplete="name"
                    placeholder="Таны нэр"
                    value={form.guestName}
                    onChange={(e) => updateForm('guestName', e.target.value)}
                    className={FIELD_INPUT}
                    required
                  />
                </label>
                <label className={FIELD_ROW}>
                  <span className={`${FIELD_LABEL} w-14`}>Утас</span>
                  <input
                    type="tel"
                    autoComplete="tel"
                    placeholder="Утасны дугаар"
                    value={form.guestPhone}
                    onChange={(e) => updateForm('guestPhone', e.target.value)}
                    className={FIELD_INPUT}
                    required
                  />
                </label>
                <label className={FIELD_ROW}>
                  <span className={`${FIELD_LABEL} w-14`}>Имэйл</span>
                  <input
                    type="email"
                    autoComplete="email"
                    placeholder="Имэйл хаяг"
                    value={form.guestEmail}
                    onChange={(e) => updateForm('guestEmail', e.target.value)}
                    className={FIELD_INPUT}
                    required
                  />
                </label>
              </div>

              <button type="submit" disabled={loading} className={PRIMARY_BUTTON}>
                {loading ? <><Loader2 className="h-5 w-5 shrink-0 animate-spin" />{loadingMessage}</> : 'Баталгаажуулах код авах'}
              </button>
              <p className="reservation-hint text-center text-xs text-lounge-muted">
                Дуусах цагийг ажиллах цагийн дагуу автоматаар тооцно.
              </p>
            </form>
          )}

          {step === 2 && !successMessage && (
            <form onSubmit={handleVerifyOtp} className="space-y-4">
              <p className="text-sm leading-6 text-lounge-muted">
                <strong className="break-all text-white">{form.guestEmail}</strong> хаяг руу 6 оронтой код илгээлээ.
              </p>

              <OtpCountdown key={otpExpiresAt} expiresAt={otpExpiresAt} onExpire={handleOtpExpire} />

              <input
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                enterKeyHint="done"
                maxLength={6}
                disabled={loading || otpExpired}
                aria-label="6 оронтой баталгаажуулах код"
                placeholder="000000"
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                className="w-full rounded-2xl border border-transparent bg-lounge-black px-4 py-4 text-center font-mono text-2xl tracking-[0.3em] text-white outline-none transition placeholder:text-lounge-muted/30 focus:border-lounge-accent disabled:opacity-50"
                required
              />

              <button
                type="submit"
                disabled={loading || otpExpired || otpCode.length !== 6}
                className={PRIMARY_BUTTON}
              >
                {loading ? <Loader2 className="w-5 h-5 animate-spin mx-auto" /> : 'Баталгаажуулах'}
              </button>
              <button type="button" onClick={handleResendOtp} disabled={loading || !otpExpired}
                className="min-h-[44px] w-full rounded-2xl px-4 text-sm font-semibold text-lounge-accent transition hover:bg-lounge-accent/10 disabled:opacity-40">
                {loading ? 'Код илгээж байна…' : 'Дахин код авах'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );

  return createPortal(modalContent, document.body);
}
