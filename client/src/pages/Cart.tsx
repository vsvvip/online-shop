import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import type { CartSummary } from '../types';
import { api } from '../api';
import { useStore } from '../store';
import { useT, useMoney } from '../i18n';
import { IconMinus, IconPlus, IconClose, IconBag } from '../components/icons';

const FREE_SHIP = 500000;

export default function Cart() {
  const t = useT();
  const money = useMoney();
  const cart = useStore((s) => s.cart);
  const user = useStore((s) => s.user);
  const setQuantity = useStore((s) => s.setQuantity);
  const removeFromCart = useStore((s) => s.removeFromCart);
  const navigate = useNavigate();

  const [codeInput, setCodeInput] = useState('');
  const [code, setCode] = useState<string | null>(null);
  const [summary, setSummary] = useState<CartSummary | null>(null);

  useEffect(() => {
    if (!cart.length) {
      setSummary(null);
      return;
    }
    api.cartSummary(cart, 'standart', { code, userPhone: user?.phone }).then(setSummary).catch(() => {});
  }, [cart, code, user]);

  const applyCode = () => setCode(codeInput.trim().toUpperCase() || null);

  if (!cart.length)
    return (
      <div className="container-x py-32 text-center">
        <IconBag className="mx-auto text-[var(--muted)]" width={48} height={48} />
        <h1 className="mt-6 font-display text-3xl">{t('cart.emptyTitle')}</h1>
        <p className="mt-2 text-[var(--muted)]">{t('cart.emptySubtitle')}</p>
        <Link to="/catalog" className="btn btn-gold mt-8">{t('cart.goCatalog')}</Link>
      </div>
    );

  return (
    <div className="container-x py-12">
      <h1 className="mb-8 font-display text-4xl md:text-5xl">{t('cart.title')}</h1>
      <div className="grid gap-10 lg:grid-cols-[1fr_360px]">
        {/* Items */}
        <div className="space-y-4">
          {cart.map((item) => (
            <div key={`${item.lookId}-${item.size}-${item.color || ''}`} className="card flex gap-4 p-4">
              <Link to={`/look/${item.lookId}`} className="shrink-0">
                <img src={item.image} alt={item.name} className="h-28 w-24 object-cover" />
              </Link>
              <div className="flex flex-1 flex-col">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <Link to={`/look/${item.lookId}`} className="font-display text-xl hover:text-[var(--accent)]">
                      {item.name}
                    </Link>
                    <p className="mt-1 text-xs uppercase tracking-widest text-[var(--muted)]">
                      {t('cart.size')}: {item.size}
                      {item.color ? ` · ${t('product.color')}: ${t(`colorName.${item.color}`)}` : ''}
                    </p>
                  </div>
                  <button className="text-[var(--muted)] hover:text-[var(--crimson)]" onClick={() => removeFromCart(item.lookId, item.size, item.color)} aria-label={t('cart.remove')}>
                    <IconClose />
                  </button>
                </div>
                <div className="mt-auto flex items-end justify-between pt-3">
                  <div className="flex items-center border border-[var(--line)]">
                    <button className="flex h-9 w-9 items-center justify-center hover:text-[var(--accent)]" onClick={() => setQuantity(item.lookId, item.size, item.quantity - 1, item.color)}>
                      <IconMinus width={14} height={14} />
                    </button>
                    <span className="w-8 text-center text-sm">{item.quantity}</span>
                    <button className="flex h-9 w-9 items-center justify-center hover:text-[var(--accent)]" onClick={() => setQuantity(item.lookId, item.size, item.quantity + 1, item.color)}>
                      <IconPlus width={14} height={14} />
                    </button>
                  </div>
                  <span className="font-display text-xl text-[var(--gold)]">{money(item.price * item.quantity)}</span>
                </div>
              </div>
            </div>
          ))}
          <Link to="/catalog" className="btn btn-ghost">← {t('cart.continue')}</Link>
        </div>

        {/* Summary */}
        <aside className="h-fit card p-6 lg:sticky lg:top-28">
          <h2 className="mb-5 font-display text-2xl">{t('cart.summary')}</h2>

          <div className="mb-5">
            <label className="label">Промокод или код блогера</label>
            <div className="flex gap-2">
              <input
                className="field"
                placeholder="JOJO10 / код блогера"
                value={codeInput}
                onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
              />
              <button className="btn btn-outline shrink-0" onClick={applyCode}>{t('common.ok')}</button>
            </div>
            {summary?.applied ? (
              <p className="mt-2 text-xs text-[var(--accent)]">✓ {summary.applied.label}</p>
            ) : code ? (
              <p className="mt-2 text-xs text-[var(--muted)]">Код не найден{!user ? ' (для кода блогера войдите в аккаунт)' : ''}.</p>
            ) : null}
          </div>

          <div className="space-y-3 border-t border-[var(--line)] pt-5 text-sm">
            <Row label={t('cart.subtotal')} value={money(summary?.subtotal ?? 0)} />
            {summary && summary.discount > 0 && <Row label={t('cart.discount')} value={`−${money(summary.discount)}`} accent />}
            <Row label={t('cart.shipping')} value={t('cart.shippingAtCheckout')} />
          </div>

          <div className="mt-5 flex items-baseline justify-between border-t border-[var(--line)] pt-5">
            <span className="text-sm uppercase tracking-widest">{t('cart.total')}</span>
            <span className="font-display text-3xl text-[var(--gold)]">{money((summary?.subtotal ?? 0) - (summary?.discount ?? 0))}</span>
          </div>
          {summary && summary.subtotal < FREE_SHIP && (
            <p className="mt-3 text-xs text-[var(--muted)]">{t('cart.addMore')} {money(FREE_SHIP - summary.subtotal)} {t('cart.forFreeShip')}</p>
          )}

          <button
            className="btn btn-gold mt-6 w-full"
            onClick={() => navigate('/checkout', { state: { code } })}
          >
            {t('cart.checkout')}
          </button>
        </aside>
      </div>
    </div>
  );
}

function Row({ label, value, accent }: { label: string; value: string; accent?: boolean }) {
  return (
    <div className="flex justify-between">
      <span className="text-[var(--muted)]">{label}</span>
      <span style={{ color: accent ? 'var(--crimson)' : undefined }}>{value}</span>
    </div>
  );
}
