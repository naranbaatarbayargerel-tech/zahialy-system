import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle, Loader2, ShieldCheck, XCircle } from 'lucide-react';
import { api } from '../utils/api';
import QpayCheckoutDialog from '../components/QpayCheckoutDialog';

export default function SubscriptionInfo() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [paymentSuccess, setPaymentSuccess] = useState(false);
  const [error, setError] = useState('');
  const [now, setNow] = useState(() => Date.now());
  const startedCheckout = useRef(false);
  const checkoutRef = useRef(null);

  const fetchSubscription = useCallback(async () => {
    try {
      const res = await api.getSubscription();
      setData(res.data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  const handlePaid = useCallback(async () => {
    setPaymentSuccess(true);
    setError('');
    await fetchSubscription();
    window.dispatchEvent(new Event('owner:subscription-updated'));
  }, [fetchSubscription]);

  useEffect(() => {
    api.getSubscription()
      .then(res => setData(res.data))
      .catch(err => setError(err.message))
      .finally(() => setLoading(false));
    const timer = window.setInterval(() => setNow(Date.now()), 30000);
    return () => window.clearInterval(timer);
  }, [fetchSubscription]);

  useEffect(() => {
    if (startedCheckout.current || new URLSearchParams(window.location.search).get('checkout') !== '1') return;
    startedCheckout.current = true;
    window.history.replaceState(null, '', '/subscription');
    checkoutRef.current?.open();
  }, []);

  const organization = data?.organization;
  const isActive = organization?.isApproved && organization.subscriptionStatus === 'active' &&
    new Date(organization.subscriptionExpiry).getTime() > now;

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <h1 className="text-3xl font-extrabold text-slate-100">Үйлчилгээний эрх</h1>
        <p className="mt-2 text-sm text-slate-400">Сарын төлбөр 50,000₮. QPay төлбөр баталгаажмагц эрх 1 сараар сунгагдана.</p>
      </div>
      {error && <p role="alert" className="rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-300">{error}</p>}
        <div className="space-y-6">
          <section className="space-y-4 rounded-2xl border border-slate-800 bg-slate-900 p-6">
            {loading ? <p role="status" className="flex items-center gap-2 text-sm text-slate-400"><Loader2 className="h-4 w-4 animate-spin" /> Эрхийн мэдээлэл ачаалж байна…</p> : !organization ? (
              <div className="space-y-3">
                <p className="text-sm text-slate-400">Эрхийн мэдээлэл ачаалагдсангүй. QPay нэхэмжлэл авч төлбөрөө төлөх боломжтой.</p>
                <button onClick={fetchSubscription} className="rounded-xl bg-slate-800 px-5 py-3 font-bold text-slate-100">Дахин ачаалах</button>
              </div>
            ) : <>
            <h2 className="text-xl font-bold text-slate-100">{organization.name}</h2>
            <p className={`flex items-center gap-2 font-bold ${isActive ? 'text-green-400' : 'text-red-400'}`}>
              {isActive ? <ShieldCheck /> : <XCircle />}
              {isActive ? 'Эрх идэвхтэй' : 'Захиалга авах эрх түр хаалттай'}
            </p>
            <p className="text-sm text-slate-400">Дуусах хугацаа: {organization.subscriptionExpiry
              ? new Date(organization.subscriptionExpiry).toLocaleString('mn-MN') : 'Төлбөр хүлээж байна'}</p>
            {!isActive && <p className="text-sm text-slate-400">Төлбөрөө төлсний дараа ширээ, менюгээ удирдаж, шинэ захиалга авах боломж нээгдэнэ.</p>}
            {isActive && <Link to="/dashboard" className="inline-block rounded-xl bg-slate-800 px-5 py-3 font-bold text-slate-100">Хянах самбар руу</Link>}
            <p className="text-xs text-slate-500">Хугацаа үлдсэн үед сунгавал одоогийн дуусах өдрөөс 1 сар нэмэгдэнэ. Хугацаа дууссан бол төлбөр баталгаажсан өдрөөс тооцно.</p>
            </>}
          </section>
            <div className="space-y-4 border-t border-slate-800 pt-4">
            {paymentSuccess && <p role="status" className="flex items-center gap-2 text-green-400"><CheckCircle /> Төлбөр баталгаажлаа. Эрх нээгдсэн.</p>}
              <button onClick={() => checkoutRef.current?.open()} className="w-full rounded-xl bg-amber-500 px-5 py-3 font-bold text-slate-950 sm:w-auto">
                50,000₮ — QPay-ээр төлөх
              </button>
            </div>
          <section className="overflow-x-auto rounded-2xl border border-slate-800 bg-slate-900 p-6 lg:col-span-2">
            <h2 className="mb-4 font-bold text-slate-100">Төлбөрийн түүх</h2>
            {loading ? <p className="text-sm text-slate-500">Төлбөрийн түүх ачаалж байна…</p> : !data ? <p className="text-sm text-slate-500">Төлбөрийн түүх ачаалагдсангүй.</p> : !data.payments.length ? <p className="text-sm text-slate-500">Төлбөрийн түүх байхгүй.</p> : (
              <table className="w-full text-left text-sm text-slate-300">
                <thead><tr><th className="p-2">Огноо</th><th className="p-2">Дүн</th><th className="p-2">Төлөв</th><th className="p-2">Эрх дуусах</th></tr></thead>
                <tbody>{data.payments.map(payment => <tr key={payment.id} className="border-t border-slate-800">
                  <td className="p-2">{new Date(payment.createdAt).toLocaleDateString('mn-MN')}</td>
                  <td className="p-2">{Number(payment.amount).toLocaleString()}₮</td>
                  <td className="p-2">{payment.paymentStatus === 'success' ? 'Төлөгдсөн' : payment.paymentStatus === 'pending' ? 'Хүлээгдэж байна' : 'Амжилтгүй'}</td>
                  <td className="p-2">{payment.paymentStatus === 'success' ? new Date(payment.periodEnd).toLocaleDateString('mn-MN') : '—'}</td>
                </tr>)}</tbody>
              </table>
            )}
          </section>
        </div>
        <QpayCheckoutDialog ref={checkoutRef} onPaid={handlePaid} />
    </div>
  );
}
