import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { Calendar, Clock, Loader2, Mail, Phone, Table2, UserRound, Users, X } from 'lucide-react';
import { api } from '../utils/api';

const statusLabels = { pending: 'Хүлээгдэж байна', confirmed: 'Баталгаажсан', completed: 'Дууссан', cancelled: 'Цуцлагдсан', expired: 'Хугацаа дууссан' };
const formatDate = (value, time = false) => {
  if (!value || Number.isNaN(new Date(value).getTime())) return '—';
  return new Intl.DateTimeFormat('mn-MN', time
    ? { timeZone: 'Asia/Ulaanbaatar', hour: '2-digit', minute: '2-digit' }
    : { timeZone: 'Asia/Ulaanbaatar', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(value));
};

const ReservationDetailsDialog = forwardRef(function ReservationDetailsDialog({ socket }, ref) {
  const dialogRef = useRef(null);
  const idRef = useRef(null);
  const generationRef = useRef(0);
  const [reservation, setReservation] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const close = useCallback(() => {
    generationRef.current++;
    idRef.current = null;
    dialogRef.current?.close();
  }, []);

  const open = useCallback(async id => {
    const parsedId = Number(id);
    if (!Number.isSafeInteger(parsedId) || parsedId < 1) return;
    const generation = ++generationRef.current;
    idRef.current = parsedId;
    setReservation(null);
    setLoading(true);
    setError('');
    if (!dialogRef.current?.open) dialogRef.current?.showModal();
    try {
      const response = await api.getReservation(parsedId);
      if (generation === generationRef.current) setReservation(response.data);
    } catch (err) {
      if (generation === generationRef.current) setError(err.message || 'Захиалгыг ачаалж чадсангүй.');
    } finally {
      if (generation === generationRef.current) setLoading(false);
    }
  }, []);

  useImperativeHandle(ref, () => ({ open, close }), [open, close]);

  useEffect(() => {
    const update = data => {
      if (data?.id === idRef.current) setReservation(previous => previous ? { ...previous, ...data } : previous);
    };
    const events = ['reservation:new', 'reservation:confirmed', 'reservation:cancelled', 'reservation:completed'];
    events.forEach(event => socket?.on(event, update));
    return () => {
      events.forEach(event => socket?.off(event, update));
    };
  }, [socket]);

  useEffect(() => () => { generationRef.current++; }, []);

  return (
    <dialog ref={dialogRef} aria-labelledby="reservation-details-title"
      onCancel={event => { event.preventDefault(); close(); }}
      onClick={event => { if (event.target === event.currentTarget) close(); }}
      className="centered-modal-dialog m-auto max-h-[90dvh] w-[calc(100%-2rem)] max-w-lg overflow-y-auto rounded-2xl border border-slate-700 bg-slate-900 p-0 text-slate-100 shadow-2xl backdrop:bg-black/70 backdrop:backdrop-blur-sm">
      <div className="space-y-5 p-6">
        <div className="flex items-center justify-between gap-4">
          <h2 id="reservation-details-title" className="text-xl font-extrabold">Захиалгын дэлгэрэнгүй</h2>
          <button type="button" onClick={close} aria-label="Дэлгэрэнгүй хаах" className="rounded-lg p-2 text-slate-400 hover:bg-slate-800"><X className="h-5 w-5" /></button>
        </div>
        {loading && <p role="status" className="flex items-center gap-2 py-8 text-slate-400"><Loader2 className="h-5 w-5 animate-spin" /> Захиалга ачаалж байна…</p>}
        {error && <p role="alert" className="rounded-xl bg-red-500/10 p-4 text-sm text-red-300">{error}</p>}
        {!loading && reservation && <>
          <div className="flex items-center justify-between gap-3 text-sm">
            <span className="text-slate-500">Захиалга #{reservation.id}</span>
            <span className="rounded-full bg-amber-500/10 px-3 py-1 font-bold text-amber-400">{statusLabels[reservation.status] || reservation.status}</span>
          </div>
          <dl className="space-y-4 rounded-xl border border-slate-800 bg-slate-950 p-4">
            <div><dt className="mb-1 flex items-center gap-2 text-xs text-slate-500"><UserRound className="h-4 w-4" /> Захиалагчийн нэр</dt><dd className="break-words text-lg font-bold">{reservation.guestName || 'Мэдээлэлгүй'}</dd></div>
            <div><dt className="mb-1 flex items-center gap-2 text-xs text-slate-500"><Phone className="h-4 w-4" /> Утасны дугаар</dt><dd>{reservation.guestPhone ? <a href={`tel:${reservation.guestPhone}`} className="break-all text-lg font-bold text-amber-400 underline">{reservation.guestPhone}</a> : 'Мэдээлэлгүй'}</dd></div>
            <div><dt className="mb-1 flex items-center gap-2 text-xs text-slate-500"><Mail className="h-4 w-4" /> Имэйл хаяг</dt><dd>{reservation.guestEmail ? <a href={`mailto:${reservation.guestEmail}`} className="break-all text-sm text-amber-300 underline">{reservation.guestEmail}</a> : 'Мэдээлэлгүй'}</dd></div>
          </dl>
          <dl className="grid grid-cols-2 gap-4 text-sm">
            <div><dt className="mb-1 flex items-center gap-2 text-xs text-slate-500"><Table2 className="h-4 w-4" /> Ширээ</dt><dd className="font-bold">{reservation.table?.tableNumber || reservation.tableId}</dd></div>
            <div><dt className="mb-1 flex items-center gap-2 text-xs text-slate-500"><Users className="h-4 w-4" /> Хүний тоо</dt><dd className="font-bold">{reservation.guestCount} хүн</dd></div>
            <div><dt className="mb-1 flex items-center gap-2 text-xs text-slate-500"><Calendar className="h-4 w-4" /> Өдөр</dt><dd className="font-bold">{formatDate(reservation.reservationDate)}</dd></div>
            <div><dt className="mb-1 flex items-center gap-2 text-xs text-slate-500"><Clock className="h-4 w-4" /> Цаг</dt><dd className="font-bold">{formatDate(reservation.startTime, true)} – {formatDate(reservation.endTime, true)}</dd></div>
          </dl>
        </>}
        <button type="button" onClick={close} className="w-full rounded-xl bg-slate-800 px-4 py-3 text-sm font-bold">Хаах</button>
      </div>
    </dialog>
  );
});

export default ReservationDetailsDialog;
