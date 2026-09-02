import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import type { Order } from '../types';
import { api } from '../api';
import { useT, useMoney, useLang } from '../i18n';
import { IconCheck } from '../components/icons';
import StarJojo from '../components/StarJojo';

export default function ThankYou() {
  const { orderId } = useParams();
  const t = useT();
  const money = useMoney();
  const [lang] = useLang();
  const [order, setOrder] = useState<Order | null>(null);
  const [card, setCard] = useState<{ number: string; holder: string; bank: string } | null>(null);

  useEffect(() => {
    if (orderId) api.getOrder(orderId).then((r) => setOrder(r.order)).catch(() => {});
    api.getCard().then(setCard).catch(() => {});
  }, [orderId]);

  const steps = [t('thanks.n1'), t('thanks.n2'), t('thanks.n3'), t('thanks.n4')];

  return (
    <div className="container-x max-w-2xl py-24 text-center">
      <div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-full border border-[var(--accent)]">
        <StarJojo size={38} />
      </div>
      <h1 className="flex flex-wrap items-center justify-center gap-3 font-display text-4xl md:text-5xl">
        {t('thanks.title')}
        <StarJojo size={40} />
      </h1>
      <p className="mt-4 text-[var(--muted)]">
        {t('thanks.orderNo')}: <span className="text-[var(--gold)]">#{orderId?.replace('order_', '')}</span>
      </p>
      {order && (
        <p className="mt-1 text-sm text-[var(--muted)]">
          {t('thanks.onSum')} {money(order.total)}
        </p>
      )}

      {order?.payment?.method === 'cash' && (
        <p className="mt-3 text-sm text-[var(--gold)]">
          {lang === 'uz'
            ? `To‘lov yetkazishda — ${money(order.total)} tayyorlang.`
            : `Оплата при получении — приготовьте ${money(order.total)}.`}
        </p>
      )}

      {order?.payment?.method === 'card_transfer' && card && order && (
        <div className="card mx-auto mt-6 max-w-md p-5 text-left">
          <p className="text-sm text-[var(--muted)]">
            {lang === 'uz' ? 'Shu kartaga o‘tkazing:' : 'Переведите на карту:'} <span className="text-[var(--off-white)]">{money(order.total)}</span>
          </p>
          <p className="mt-1 font-display text-xl tracking-wider text-[var(--gold)]">{card.number}</p>
          <p className="text-sm text-[var(--muted)]">{card.holder} · {card.bank}</p>
          <p className="mt-2 text-xs text-[var(--muted)]">
            {lang === 'uz' ? 'To‘lovdan so‘ng buyurtmani telefon orqali tasdiqlaymiz.' : 'После перевода мы подтвердим заказ по телефону.'}
          </p>
        </div>
      )}

      <div className="card mt-10 p-8 text-left">
        <h2 className="mb-6 text-center text-sm uppercase tracking-widest text-[var(--gold)]">{t('thanks.whatNext')}</h2>
        <ol className="space-y-4">
          {steps.map((s, i) => (
            <li key={s} className="flex items-center gap-4">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[var(--accent)] text-sm text-[var(--gold)]">
                {i === 0 ? <IconCheck width={16} height={16} /> : i + 1}
              </span>
              <span className={i === 0 ? 'text-[var(--off-white)]' : 'text-[var(--muted)]'}>{s}</span>
            </li>
          ))}
        </ol>
        {order?.shipping.trackNumber && (
          <p className="mt-6 border-t border-[var(--line)] pt-6 text-sm">
            {t('thanks.track')} ({order.shipping.label}): <span className="text-[var(--gold)]">{order.shipping.trackNumber}</span>
          </p>
        )}
      </div>

      <p className="mt-6 text-xs text-[var(--muted)]">{t('thanks.emailSent')} {order?.customer.email || '—'}</p>

      <div className="mt-8 flex flex-wrap justify-center gap-4">
        <Link to="/account" className="btn btn-gold">{t('thanks.trackOrder')}</Link>
        <Link to="/catalog" className="btn btn-outline">{t('thanks.continue')}</Link>
      </div>
    </div>
  );
}
