import { useState } from 'react';
import { api } from '../api';
import { useMoney } from '../i18n';

type Dash = Awaited<ReturnType<typeof api.partnerLogin>>;

const STATUS: Record<string, string> = {
  processing: 'В обработке',
  shipped: 'Отправлен',
  delivered: 'Доставлен',
  cancelled: 'Отменён',
};

export default function Partner() {
  const money = useMoney();
  const [login, setLogin] = useState('');
  const [password, setPassword] = useState('');
  const [data, setData] = useState<Dash | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const doLogin = async () => {
    setError('');
    setLoading(true);
    try {
      setData(await api.partnerLogin(login.trim(), password));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  };

  // --- Login screen ---
  if (!data) {
    return (
      <div className="container-x max-w-md py-24">
        <span className="eyebrow">Кабинет партнёра</span>
        <h1 className="mt-2 font-display text-4xl uppercase tracking-tight">Вход для блогеров</h1>
        <p className="mt-3 text-sm text-[var(--muted)]">
          Войди по логину и паролю, которые дал магазин — увидишь свою статистику и заработок в реальном времени.
        </p>
        <form
          className="mt-6 space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            doLogin();
          }}
        >
          <div>
            <label className="label">Логин</label>
            <input className="field" value={login} onChange={(e) => setLogin(e.target.value)} />
          </div>
          <div>
            <label className="label">Пароль</label>
            <input className="field" type="password" value={password} onChange={(e) => setPassword(e.target.value)} />
          </div>
          {error && <p className="text-sm text-[var(--crimson)]">{error}</p>}
          <button className="btn btn-gold w-full" disabled={loading} type="submit">
            {loading ? '…' : 'Войти'}
          </button>
        </form>
      </div>
    );
  }

  // --- Dashboard ---
  return (
    <div className="container-x max-w-3xl py-16">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="eyebrow">{data.code} · {data.blogger}</span>
          <h1 className="mt-2 font-display text-4xl uppercase tracking-tight">Твой заработок</h1>
        </div>
        <div className="flex gap-2">
          <button className="btn btn-outline" onClick={doLogin}>Обновить</button>
          <button className="btn btn-ghost" onClick={() => { setData(null); setPassword(''); }}>Выйти</button>
        </div>
      </div>
      <p className="mt-3 text-sm text-[var(--muted)]">
        Скидка подписчикам {data.discountPercent}% · твоя комиссия {data.commissionPercent}%
      </p>

      <div className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-4">
        <Stat label="Покупок" value={String(data.stats.uses)} />
        <Stat label="Продажи" value={money(data.stats.salesTotal)} />
        <Stat label="Заработано" value={money(data.stats.commissionTotal)} />
        <Stat label="К выплате" value={money(data.stats.commissionConfirmed)} accent />
      </div>

      <h2 className="mb-4 mt-10 font-display text-2xl">Заказы по твоему коду</h2>
      <div className="card overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-xs uppercase tracking-widest text-[var(--muted)]">
              <th className="p-3">Дата</th>
              <th className="p-3">Сумма</th>
              <th className="p-3">Статус</th>
              <th className="p-3">Оплата</th>
              <th className="p-3">Комиссия</th>
            </tr>
          </thead>
          <tbody>
            {data.orders.length === 0 && (
              <tr>
                <td colSpan={5} className="p-6 text-center text-[var(--muted)]">Пока нет заказов</td>
              </tr>
            )}
            {data.orders.map((o) => (
              <tr key={o.id} className="border-t border-[var(--line)]">
                <td className="p-3 text-[var(--muted)]">{(o.createdAt || '').slice(0, 10)}</td>
                <td className="p-3">{money(o.total)}</td>
                <td className="p-3">{STATUS[o.status] || o.status}</td>
                <td className="p-3">{o.paymentStatus === 'paid' ? 'Оплачен' : '—'}</td>
                <td className="p-3 text-[var(--gold)]">{money(o.commission)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-4 text-xs text-[var(--muted)]">«К выплате» считается по уже оплаченным заказам.</p>
    </div>
  );
}

function Stat({ label, value, accent }: { label: string; value: string; accent?: boolean }) {
  return (
    <div className="card p-5">
      <p className="text-xs uppercase tracking-widest text-[var(--muted)]">{label}</p>
      <p className={`mt-2 font-display text-2xl ${accent ? 'text-[var(--accent)]' : 'text-[var(--gold)]'}`}>{value}</p>
    </div>
  );
}
