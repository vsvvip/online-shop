import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import type { CartSummary } from '../types';
import { api } from '../api';
import { useStore } from '../store';
import { useT, useMoney } from '../i18n';
import { IconCheck } from '../components/icons';

// Keys must match SHIPPING on the server.
const SHIPPING_OPTIONS: { key: string; label: string; days: string; daysUz: string; price: number | null }[] = [
  { key: 'standart', label: 'Доставка по Ташкенту', days: '2-4 дня', daysUz: '2-4 kun', price: 20000 },
  { key: 'yandex', label: 'Яндекс', days: 'в тот же день', daysUz: 'shu kuni', price: null },
  { key: 'pochta', label: 'Uzbekiston Post', days: '3-6 дней', daysUz: '3-6 kun', price: null },
];

const CITIES = ['Ташкент', 'Самарканд', 'Бухара', 'Наманган', 'Андижан', 'Фергана', 'Нукус', 'Карши', 'Коканд', 'Ургенч'];
// Если в адресе упомянут любой из этих городов — считаем, что доставка вне Ташкента
// (фиксированная цена и Яндекс — только по Ташкенту).
const REGION_HINTS = [
  'самарканд', 'бухара', 'наманган', 'андижан', 'фергана', 'ферган', 'нукус', 'карши', 'коканд', 'ургенч',
  'навои', 'джизак', 'термез', 'гулистан', 'хорезм', 'сырдар',
  'samarqand', 'buxoro', 'namangan', 'andijon', 'farg', 'nukus', 'qarshi', 'qoqon', 'qo‘qon', 'urganch',
  'navoiy', 'jizzax', 'termiz', 'guliston', 'xorazm', 'sirdaryo',
];

export default function Checkout() {
  const t = useT();
  const money = useMoney();
  const lang = useStore((s) => s.lang);
  const cart = useStore((s) => s.cart);
  const user = useStore((s) => s.user);
  const clearCart = useStore((s) => s.clearCart);
  const navigate = useNavigate();
  const location = useLocation();
  const code = (location.state as { code?: string } | null)?.code ?? null;

  const [step, setStep] = useState(0);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState('');
  const [summary, setSummary] = useState<CartSummary | null>(null);
  const [card, setCard] = useState<{ number: string; holder: string; bank: string } | null>(null);
  const [geo, setGeo] = useState<{ lat: number; lng: number } | null>(null);
  const [geoMsg, setGeoMsg] = useState('');

  const detectLocation = () => {
    if (!navigator.geolocation) { setGeoMsg('Геолокация не поддерживается браузером'); return; }
    setGeoMsg('Определяем…');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGeo({ lat: +pos.coords.latitude.toFixed(6), lng: +pos.coords.longitude.toFixed(6) });
        setGeoMsg('');
      },
      (err) => setGeoMsg(err.code === 1 ? 'Доступ к геолокации запрещён — разреши в браузере' : 'Не удалось определить (нужен HTTPS или разрешение)'),
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  useEffect(() => {
    api.getCard().then(setCard).catch(() => {});
  }, []);

  const [form, setForm] = useState({
    name: user?.name || '',
    phone: user?.phone || '',
    email: '',
    subscribe: true,
    city: 'Ташкент',
    address: '',
    note: '',
    shippingMethod: 'standart',
    paymentMethod: 'cash',
  });

  const set = (k: keyof typeof form, v: string | boolean) => setForm((f) => ({ ...f, [k]: v }));

  useEffect(() => {
    if (!cart.length) return;
    api
      .cartSummary(cart, form.shippingMethod, {
        code,
        userPhone: user?.phone || form.phone,
      })
      .then(setSummary)
      .catch(() => {});
  }, [cart, form.shippingMethod, code, user, form.phone]);

  // Fixed-price / same-day delivery is Tashkent-only; other cities → Uzbekiston Post.
  // Определяем город и по списку, и по тексту адреса (вдруг город указан там).
  const addrLower = form.address.toLowerCase();
  const isTashkent = form.city === 'Ташкент' && !REGION_HINTS.some((k) => addrLower.includes(k));
  const shippingOptions = SHIPPING_OPTIONS.filter((o) => isTashkent || o.key === 'pochta');
  useEffect(() => {
    if (!shippingOptions.some((o) => o.key === form.shippingMethod)) set('shippingMethod', shippingOptions[0].key);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isTashkent]);

  // Step validation. Phone must be a Uzbek +998 number (9 digits after 998).
  // Uzbek mobile: 9 local digits (931093864) or full form (+998931093864).
  const step0Valid =
    form.name.trim().length > 1 &&
    /^(998)?\d{9}$/.test(form.phone.replace(/[\s()+-]/g, ''));
  const canProceed = step === 0 ? step0Valid : step === 1 ? !!(form.city.trim() && (form.address.trim() || geo)) : true;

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
        shipping: { method: form.shippingMethod, city: form.city, address: form.address, geo },
        paymentMethod: form.paymentMethod,
        code,
        userPhone: user?.phone || form.phone,
      });
      clearCart();
      navigate(`/thank-you/${order.id}`);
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
                    ? 'border-[var(--accent)] bg-[var(--accent)] text-white'
                    : i === step
                      ? 'border-[var(--accent)] text-[var(--gold)]'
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
                <input type="checkbox" checked={form.subscribe} onChange={(e) => set('subscribe', e.target.checked)} className="accent-[var(--accent)]" />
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

              <div>
                <button
                  type="button"
                  onClick={detectLocation}
                  className="flex w-full items-center gap-3 border p-4 text-left transition-colors hover:border-[var(--accent)]"
                  style={{ borderColor: geo ? 'var(--accent)' : 'var(--line)', background: geo ? 'rgba(161,60,168,0.08)' : undefined }}
                >
                  <span
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border text-lg"
                    style={{ borderColor: 'var(--accent)', color: 'var(--accent)' }}
                  >
                    📍
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold uppercase tracking-wider">
                      {geo
                        ? lang === 'uz' ? 'Joylashuv aniqlandi' : 'Местоположение определено'
                        : lang === 'uz' ? 'Joylashuvni aniqlash' : 'Определить местоположение'}
                    </span>
                    <span className="block text-xs text-[var(--muted)]">
                      {geo
                        ? lang === 'uz' ? 'Koordinatalar saqlandi' : 'Координаты сохранены'
                        : lang === 'uz' ? 'Kuryer sizni tezroq topishi uchun' : 'Чтобы курьер быстрее вас нашёл'}
                    </span>
                  </span>
                  {geo && <IconCheck className="text-[var(--accent)]" width={20} height={20} />}
                </button>
                {geo && (
                  <a
                    className="mt-2 inline-block text-xs text-[var(--accent)] underline"
                    target="_blank"
                    rel="noopener"
                    href={`https://maps.google.com/?q=${geo.lat},${geo.lng}`}
                  >
                    {lang === 'uz' ? 'Xaritada ko‘rish' : 'Посмотреть на карте'}
                  </a>
                )}
                {geoMsg && <p className="mt-2 text-xs text-[var(--muted)]">{geoMsg}</p>}
              </div>

              <Field label={t('checkout.note')} value={form.note} onChange={(v) => set('note', v)} placeholder={t('checkout.notePh')} />
            </div>
          )}

          {step === 2 && (
            <div className="space-y-3 fade-up">
              {shippingOptions.map((o) => (
                <label
                  key={o.key}
                  className={`flex cursor-pointer items-center justify-between border p-4 transition-colors ${
                    form.shippingMethod === o.key ? 'border-[var(--accent)]' : 'border-[var(--line)]'
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <input type="radio" name="ship" checked={form.shippingMethod === o.key} onChange={() => set('shippingMethod', o.key)} className="accent-[var(--accent)]" />
                    <span>
                      <span className="block">{o.label}</span>
                      <span className="text-xs text-[var(--muted)]">{lang === 'uz' ? o.daysUz : o.days}</span>
                    </span>
                  </span>
                  <span className="text-[var(--gold)]">{o.price != null ? money(o.price) : ''}</span>
                </label>
              ))}
              <p className="text-xs text-[var(--muted)]">
                {isTashkent
                  ? (lang === 'uz'
                      ? 'Belgilangan narx — faqat Toshkent bo‘yicha. Viloyatlarga — Uzbekiston Post (tarif bo‘yicha).'
                      : 'Фиксированная стоимость — только по Ташкенту. По регионам — Uzbekiston Post (по тарифу).')
                  : (lang === 'uz'
                      ? 'Toshkentdan tashqari — yetkazish faqat Uzbekiston Post orqali (narx tarif bo‘yicha).'
                      : 'Вне Ташкента — доставка только через Uzbekiston Post (стоимость по тарифу).')}
              </p>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-3 fade-up">
              {summary?.applied && (
                <p className="text-xs text-[var(--accent)]">✓ {summary.applied.label}</p>
              )}

              <label className={`flex cursor-pointer items-center gap-3 border p-4 transition-colors ${form.paymentMethod === 'cash' ? 'border-[var(--accent)]' : 'border-[var(--line)]'}`}>
                <input type="radio" name="pay" checked={form.paymentMethod === 'cash'} onChange={() => set('paymentMethod', 'cash')} className="accent-[var(--accent)]" />
                {lang === 'uz' ? 'Yetkazishda naqd' : 'Наличные при получении'}
              </label>

              <label className={`flex cursor-pointer items-center justify-between border p-4 transition-colors ${form.paymentMethod === 'card_transfer' ? 'border-[var(--accent)]' : 'border-[var(--line)]'}`}>
                <span className="flex items-center gap-3">
                  <input type="radio" name="pay" checked={form.paymentMethod === 'card_transfer'} onChange={() => set('paymentMethod', 'card_transfer')} className="accent-[var(--accent)]" />
                  {lang === 'uz' ? 'Kartaga o‘tkazish' : 'Перевод на карту'}
                </span>
                <span className="text-xs text-[var(--muted)]">Uzcard · Humo</span>
              </label>

              {form.paymentMethod === 'card_transfer' && card && (
                <div className="border border-[var(--line)] bg-[#0f0f10] p-4 text-sm">
                  <p className="text-[var(--muted)]">{lang === 'uz' ? 'Shu kartaga o‘tkazing:' : 'Переведите на карту:'}</p>
                  <p className="mt-1 font-display text-xl tracking-wider text-[var(--gold)]">{card.number}</p>
                  <p className="text-[var(--muted)]">{card.holder} · {card.bank}</p>
                  <p className="mt-2 text-xs text-[var(--muted)]">{lang === 'uz' ? 'To‘lovdan so‘ng buyurtmani tasdiqlaymiz.' : 'После перевода мы подтвердим заказ.'}</p>
                </div>
              )}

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
                {processing
                  ? t('checkout.processing')
                  : `${lang === 'uz' ? 'Buyurtma berish' : 'Оформить заказ'} · ${money(summary?.total ?? 0)}`}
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
            <div className="flex justify-between"><span className="text-[var(--muted)]">{t('cart.shipping')}</span><span>{SHIPPING_OPTIONS.find((o) => o.key === form.shippingMethod)?.price == null ? '—' : (summary?.shipping ? money(summary.shipping) : t('common.free'))}</span></div>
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
