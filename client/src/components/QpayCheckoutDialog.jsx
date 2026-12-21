import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { Loader2, X } from 'lucide-react';
import { api } from '../utils/api';

const QpayCheckoutDialog = forwardRef(function QpayCheckoutDialog({ onPaid }, ref) {
  const dialogRef = useRef(null);
  const invoiceRef = useRef(null);
  const invoiceRequestRef = useRef(null);
  const statusRequestRef = useRef(null);
  const timerRef = useRef(null);
  const generationRef = useRef(0);
  const mountedRef = useRef(true);
  // Only modal content changes render this component. Polling data stays in refs.
  const [invoice, setInvoice] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const stopPolling = useCallback(() => {
    generationRef.current += 1;
    window.clearTimeout(timerRef.current);
    timerRef.current = null;
  }, []);

  const closeCheckout = useCallback(() => {
    stopPolling();
    dialogRef.current?.close();
  }, [stopPolling]);

  const startPolling = useCallback(() => {
    stopPolling();
    const generation = generationRef.current;
    const check = async () => {
      if (!dialogRef.current?.open || !invoiceRef.current || generation !== generationRef.current) return;
      try {
        if (!statusRequestRef.current) {
          statusRequestRef.current = api.checkQpayStatus(invoiceRef.current.payment.id)
            .finally(() => { statusRequestRef.current = null; });
        }
        const response = await statusRequestRef.current;
        if (!mountedRef.current || generation !== generationRef.current) return;
        if (response.data?.status === 'success') {
          invoiceRef.current = null;
          setInvoice(null);
          closeCheckout();
          onPaid();
          return;
        }
        if (response.data?.status === 'failed') {
          invoiceRef.current = null;
          setInvoice(null);
          setError('Нэхэмжлэл амжилтгүй болсон. Дахин үүсгэнэ үү.');
          return;
        }
        setError('');
      } catch (err) {
        if (!mountedRef.current || generation !== generationRef.current) return;
        setError(err.message || 'Төлбөр шалгаж чадсангүй. Дахин шалгаж байна…');
      }
      if (dialogRef.current?.open && generation === generationRef.current) {
        timerRef.current = window.setTimeout(check, 5000);
      }
    };
    // Reopening a pending invoice checks it immediately without creating another.
    check();
  }, [closeCheckout, onPaid, stopPolling]);

  const openCheckout = useCallback(async () => {
    if (!dialogRef.current?.open) dialogRef.current?.showModal();
    setError('');
    if (invoiceRef.current) {
      startPolling();
      return;
    }
    setLoading(true);
    if (!invoiceRequestRef.current) invoiceRequestRef.current = api.createQpayInvoice();
    const request = invoiceRequestRef.current;
    try {
      const response = await request;
      if (!mountedRef.current) return;
      if (!response.data?.payment?.id || !response.data?.qrImage) throw new Error('QPay нэхэмжлэлийн мэдээлэл дутуу байна.');
      invoiceRef.current = response.data;
      setInvoice(response.data);
      if (dialogRef.current?.open) startPolling();
    } catch (err) {
      if (mountedRef.current) setError(err.message || 'QPay нэхэмжлэл үүсгэж чадсангүй.');
    } finally {
      if (invoiceRequestRef.current === request) invoiceRequestRef.current = null;
      if (mountedRef.current) setLoading(false);
    }
  }, [startPolling]);

  useImperativeHandle(ref, () => ({ open: openCheckout, close: closeCheckout }), [openCheckout, closeCheckout]);

  useEffect(() => {
    mountedRef.current = true;
    return () => { mountedRef.current = false; stopPolling(); };
  }, [stopPolling]);

  return (
    <dialog ref={dialogRef} aria-labelledby="qpay-checkout-title"
      onCancel={event => { event.preventDefault(); closeCheckout(); }}
      onClose={() => { if (!dialogRef.current?.open) stopPolling(); }}
      onClick={event => { if (event.target === event.currentTarget) closeCheckout(); }}
      className="centered-modal-dialog m-auto max-h-[90dvh] w-[calc(100%-2rem)] max-w-md overflow-y-auto rounded-2xl border border-slate-700 bg-slate-900 p-0 text-slate-100 shadow-2xl backdrop:bg-black/70 backdrop:backdrop-blur-sm">
      <div className="space-y-5 p-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="qpay-checkout-title" className="text-xl font-extrabold">QPay төлбөр</h2>
            <p className="mt-1 text-sm text-slate-400">1 сарын эрх — <strong className="text-amber-400">50,000₮</strong></p>
          </div>
          <button type="button" onClick={closeCheckout} aria-label="Checkout хаах" className="rounded-lg p-2 text-slate-400 hover:bg-slate-800 hover:text-white"><X className="h-5 w-5" /></button>
        </div>
        {error && <p role="alert" className="rounded-xl bg-red-500/10 p-3 text-sm text-red-300">{error}</p>}
        {loading ? <p role="status" className="flex items-center justify-center gap-2 py-12 text-sm text-slate-400"><Loader2 className="h-5 w-5 animate-spin" /> Нэхэмжлэл үүсгэж байна…</p> : invoice ? (
          <>
            <img src={`data:image/png;base64,${invoice.qrImage}`} alt="50,000₮ QPay нэхэмжлэлийн QR" className="mx-auto h-60 w-60 max-w-full rounded-xl bg-white p-3" />
            <p role="status" className="flex items-center justify-center gap-2 text-sm text-slate-400"><Loader2 className="h-4 w-4 animate-spin" /> Төлбөр хүлээж байна…</p>
            <p className="text-center text-xs text-slate-500">Банкны апп-аар QR уншуулна уу. Төлбөр баталгаажмагц энэ цонх хаагдаж, эрх нээгдэнэ.</p>
            <div className="flex flex-wrap justify-center gap-2">
              {(invoice.urls || []).filter(bank => /^(https?:\/\/|[a-z][a-z0-9+.-]*:\/\/)/i.test(bank.link || '') && !/^(javascript|data):/i.test(bank.link)).map(bank => (
                <a key={bank.link} href={bank.link} className="rounded-lg bg-slate-800 px-3 py-2 text-xs text-amber-300">{bank.description || bank.name}</a>
              ))}
            </div>
          </>
        ) : <button type="button" onClick={openCheckout} className="w-full rounded-xl bg-amber-500 px-5 py-3 font-bold text-slate-950">Дахин оролдох</button>}
        <button type="button" onClick={closeCheckout} className="w-full rounded-xl border border-slate-700 px-4 py-2.5 text-sm font-semibold text-slate-300">Буцах</button>
      </div>
    </dialog>
  );
});

export default QpayCheckoutDialog;
