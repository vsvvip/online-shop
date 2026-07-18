import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import type { Order } from '../types';
import { api } from '../api';
import { useT, useMoney } from '../i18n';
import { IconSparkle, IconCheck } from '../components/icons';

export default function ThankYou() {
  const { orderId } = useParams();
  const t = useT();
  const money = useMoney();
  const [order, setOrder] = useState<Order | null>(null);

  useEffect(() => {
    if (orderId) api.getOrder(orderId).then((r) => setOrder(r.order)).catch(() => {});
  }, [orderId]);

  const steps = [t('thanks.n1'), t('thanks.n2'), t('thanks.n3'), t('thanks.n4')];

  return (
    <div className="container-x max-w-2xl py-24 text-center">
      <div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-full border border-[var(--gold)] text-[var(--gold)]">
        <IconSparkle width={32} height={32} />
      </div>
      <h1 className="font-display text-4xl md:text-5xl">{t('thanks.title')}</h1>
      <p className="mt-4 text-[var(--muted)]">
        {t('thanks.orderNo')}: <span className="text-[var(--gold)]">#{orderId?.replace('order_', '')}</span>
      </p>
      {order && (
        <p className="mt-1 text-sm text-[var(--muted)]">
          {t('thanks.onSum')} {money(order.total)} · {t('thanks.sumPaid')}
        </p>
      )}

      <div className="card mt-10 p-8 text-left">
        <h2 className="mb-6 text-center text-sm uppercase tracking-widest text-[var(--gold)]">{t('thanks.whatNext')}</h2>
        <ol className="space-y-4">
          {steps.map((s, i) => (
            <li key={s} className="flex items-center gap-4">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[var(--gold)] text-sm text-[var(--gold)]">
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
