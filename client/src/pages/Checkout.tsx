import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import type { CartSummary } from '../types';
import { api } from '../api';
import { useStore } from '../store';
import { useT, useMoney } from '../i18n';
import { IconCheck } from '../components/icons';

// Keys must match SHIPPING on the server.
const SHIPPING_OPTIONS = [
  { key: 'express24', label: 'Express24 (Ташкент)', days: 'в день заказа', daysUz: 'shu kuni', price: 25000 },
  { key: 'bts', label: 'BTS Express', days: '2-4 дня', daysUz: '2-4 kun', price: 35000 },
  { key: 'pochta', label: 'Uzbekiston Post', days: '3-6 дней', daysUz: '3-6 kun', price: 20000 },
];

const CITIES = ['Ташкент', 'Самарканд', 'Бухара', 'Наманган', 'Андижан', 'Фергана', 'Нукус', 'Карши', 'Коканд', 'Ургенч'];

export default function Checkout() {
  const t = useT();
  const money = useMoney();
  const lang = useStore((s) => s.lang);
  const cart = useStore((s) => s.cart);
  const user = useStore((s) => s.user);
  const clearCart = useStore((s) => s.clearCart);
  const navigate = useNavigate();
  const location = useLocation();
  const promoCode = (location.state as { promoCode?: string } | null)?.promoCode ?? null;

  const [step, setStep] = useState(0);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState('');
  const [summary, setSummary] = useState<CartSummary | null>(null);

  const [form, setForm] = useState({
    name: user?.name || '',
    phone: '',
    email: user?.email || '',
    subscribe: true,
    city: 'Ташкент',
    address: '',
    note: '',
    shippingMethod: 'express24',
  });

  const set = (k: keyof typeof form, v: string | boolean) => setForm((f) => ({ ...f, [k]: v }));

  useEffect(() => {
    if (!cart.length) return;
    api.cartSummary(cart, form.shippingMethod, promoCode).then(setSummary).catch(() => {});
  }, [cart, form.shippingMethod, promoCode]);

  // Step validation. Phone must be a Uzbek +998 number (9 digits after 998).
  const step0Valid =
    form.name.trim().length > 1 &&
    /\+?998\d{9}/.test(form.phone.replace(/[\s()-]/g, '')) &&
    /\S+@\S+\.\S+/.test(form.email);
  const canProceed = step === 0 ? step0Valid : step === 1 ? !!(form.city.trim() && form.address.trim()) : true;

  if (!cart.length)
    return (
      <div className="container-x py-32 text-center">
        <h1 className="font-display text-3xl">{t('cart.emptyTitle')}</h1>
        <Link to="/catalog" className="btn btn-gold mt-6">{t('cart.goCatalog')}</Link>
      </div>
    );

  const STEPS = [t('checkout.s1'), t('checkout.s2'), t('checkout.s3'), t('checkout.s4')];

  const pay = async () => {
    setProcessing(true);
    setError('');
    try {
      const { order } = await api.createOrder({
        items: cart,
        customer: { name: form.name, email: form.email, phone: form.phone },
        shipping: { method: form.shippingMethod, city: form.city, address: form.address },
        promoCode,
        userEmail: user?.email || form.email,
      });
      await api.createPayment(order.id);
      const { order: paid } = await api.confirmPayment(order.id);
      clearCart();
      navigate(`/thank-you/${paid.id}`);
    } catch (e) {
      setError((e as Error).message);
      setProcessing(false);
    }
  };

  return (
    <div className="container-x max-w-4xl py-12">
      <h1 className="mb-8 font-display text-4xl">{t('checkout.title')}</h1>

      {/* Progress */}
      <div className="mb-10 flex items-center">
        {STEPS.map((s, i) => (
          <div key={s} className="flex flex-1 items-center last:flex-none">
            <div className="flex flex-col items-center">
              <div
                className={`flex h-9 w-9 items-center justify-center rounded-full border text-sm transition-colors ${
                  i < step
                    ? 'border-[var(--gold)] bg-[var(--gold)] text-black'
                    : i === step
                      ? 'border-[var(--gold)] text-[var(--gold)]'
                      : 'border-[var(--line)] text-[var(--muted)]'
                }`}
              >
                {i < step ? <IconCheck width={16} height={16} /> : i + 1}
              </div>
              <span className={`mt-2 hidden text-xs sm:block ${i <= step ? 'text-[var(--off-white)]' : 'text-[var(--muted)]'}`}>{s}</span>
            </div>
            {i < STEPS.length - 1 && (
              <div className={`mx-2 h-px flex-1 ${i < step ? 'bg-[var(--gold)]' : 'bg-[var(--line)]'}`} />
            )}
          </div>
        ))}
      </div>

      <div className="grid gap-10 md:grid-cols-[1fr_300px]">
        <div className="card p-6">
          <p className="mb-6 text-xs uppercase tracking-widest text-[var(--gold)]">{t('checkout.step')} {step + 1} {t('checkout.of')} 4</p>

          {step === 0 && (
            <div className="space-y-4 fade-up">
              <Field label={t('checkout.name')} value={form.name} onChange={(v) => set('name', v)} placeholder={t('checkout.namePh')} />
              <Field label={t('checkout.phone')} value={form.phone} onChange={(v) => set('phone', v)} placeholder={t('checkout.phonePh')} />
              <Field label={t('checkout.email')} value={form.email} onChange={(v) => set('email', v)} placeholder={t('checkout.emailPh')} type="email" />
              <label className="flex cursor-pointer items-center gap-2 text-sm text-[var(--muted)]">
                <input type="checkbox" checked={form.subscribe} onChange={(e) => set('subscribe', e.target.checked)} className="accent-[var(--gold)]" />
                {t('checkout.subscribe')}
              </label>
            </div>
          )}

          {step === 1 && (
            <div className="space-y-4 fade-up">
              <div>
                <label className="label">{t('checkout.city')}</label>
                <select className="field" value={form.city} onChange={(e) => set('city', e.target.value)}>
                  {CITIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
              <Field label={t('checkout.address')} value={form.address} onChange={(v) => set('address', v)} placeholder={t('checkout.addressPh')} />
              <Field label={t('checkout.note')} value={form.note} onChange={(v) => set('note', v)} placeholder={t('checkout.notePh')} />
            </div>
          )}

          {step === 2 && (
            <div className="space-y-3 fade-up">
              {SHIPPING_OPTIONS.map((o) => (
                <label
                  key={o.key}
                  className={`flex cursor-pointer items-center justify-between border p-4 transition-colors ${
                    form.shippingMethod === o.key ? 'border-[var(--gold)]' : 'border-[var(--line)]'
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <input type="radio" name="ship" checked={form.shippingMethod === o.key} onChange={() => set('shippingMethod', o.key)} className="accent-[var(--gold)]" />
                    <span>
                      <span className="block">{o.label}</span>
                      <span className="text-xs text-[var(--muted)]">{lang === 'uz' ? o.daysUz : o.days}</span>
                    </span>
                  </span>
                  <span className="text-[var(--gold)]">{money(o.price)}</span>
                </label>
              ))}
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4 fade-up">
              <label className="flex cursor-pointer items-center justify-between border border-[var(--gold)] p-4">
                <span className="flex items-center gap-3">
                  <input type="radio" checked readOnly className="accent-[var(--gold)]" />
                  {t('checkout.cardLabel')}
                </span>
                <span className="text-xs text-[var(--muted)]">Payme · Click · Uzum</span>
              </label>
              <p className="text-xs text-[var(--muted)]">{t('checkout.paymentNote')}</p>
              {error && <p className="text-sm text-[var(--crimson)]">{error}</p>}
            </div>
          )}

          <div className="mt-8 flex justify-between">
            <button
              className="btn btn-ghost"
              disabled={step === 0 || processing}
              onClick={() => setStep((s) => s - 1)}
            >
              ← {t('common.back')}
            </button>
            {step < 3 ? (
              <button className="btn btn-gold" disabled={!canProceed} onClick={() => setStep((s) => s + 1)}>
                {t('common.next')} →
              </button>
            ) : (
              <button className="btn btn-gold" disabled={processing} onClick={pay}>
                {processing ? t('checkout.processing') : `${t('checkout.pay')} ${money(summary?.total ?? 0)}`}
              </button>
            )}
          </div>
        </div>

        {/* Order summary */}
        <aside className="h-fit card p-6">
          <h2 className="mb-4 font-display text-xl">{t('checkout.yourOrder')}</h2>
          <div className="space-y-3 text-sm">
            {cart.map((i) => (
              <div key={`${i.lookId}-${i.size}`} className="flex justify-between gap-2">
                <span className="text-[var(--muted)]">{i.name} ({i.size}) ×{i.quantity}</span>
                <span>{money(i.price * i.quantity)}</span>
              </div>
            ))}
          </div>
          <div className="mt-4 space-y-2 border-t border-[var(--line)] pt-4 text-sm">
            <div className="flex justify-between"><span className="text-[var(--muted)]">{t('cart.subtotal')}</span><span>{money(summary?.subtotal ?? 0)}</span></div>
            {summary && summary.discount > 0 && (
              <div className="flex justify-between"><span className="text-[var(--muted)]">{t('cart.discount')}</span><span className="text-[var(--crimson)]">−{money(summary.discount)}</span></div>
            )}
            <div className="flex justify-between"><span className="text-[var(--muted)]">{t('cart.shipping')}</span><span>{summary?.shipping ? money(summary.shipping) : t('common.free')}</span></div>
          </div>
          <div className="mt-4 flex items-baseline justify-between border-t border-[var(--line)] pt-4">
            <span className="text-sm uppercase tracking-widest">{t('cart.total')}</span>
            <span className="font-display text-2xl text-[var(--gold)]">{money(summary?.total ?? 0)}</span>
          </div>
        </aside>
      </div>
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
  placeholder,
  type = 'text',
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  type?: string;
}) {
  return (
    <div>
      <label className="label">{label}</label>
      <input className="field" type={type} value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
    </div>
  );
}
