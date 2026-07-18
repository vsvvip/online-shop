import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import type { Look, Order } from '../types';
import { api } from '../api';
import { useStore } from '../store';
import { useT, useMoney } from '../i18n';
import LookCard from '../components/LookCard';

type Tab = 'orders' | 'profile' | 'favorites';

export default function Account() {
  const t = useT();
  const money = useMoney();
  const user = useStore((s) => s.user);
  const setUser = useStore((s) => s.setUser);
  const favorites = useStore((s) => s.favorites);

  const [tab, setTab] = useState<Tab>('orders');
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [orders, setOrders] = useState<Order[]>([]);
  const [favLooks, setFavLooks] = useState<Look[]>([]);

  const statusLabel: Record<Order['status'], string> = {
    processing: t('account.st_processing'),
    shipped: t('account.st_shipped'),
    delivered: t('account.st_delivered'),
    cancelled: t('account.st_cancelled'),
  };

  useEffect(() => {
    if (user) api.getOrders(user.email).then((r) => setOrders(r.orders)).catch(() => {});
  }, [user]);

  useEffect(() => {
    if (!favorites.length) {
      setFavLooks([]);
      return;
    }
    api.getLooks().then((r) => setFavLooks(r.looks.filter((l) => favorites.includes(l.id)))).catch(() => {});
  }, [favorites]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      const r = mode === 'login'
        ? await api.login(form.email, form.password)
        : await api.register(form.name, form.email, form.password);
      setUser(r.user);
      useStore.getState().pushToast(`${t('account.welcome')}, ${r.user.name}!`);
    } catch (e2) {
      setError((e2 as Error).message);
    }
  };

  // --- Auth gate ---
  if (!user)
    return (
      <div className="container-x max-w-md py-20">
        <h1 className="mb-2 font-display text-4xl">{mode === 'login' ? t('account.login') : t('account.register')}</h1>
        <p className="mb-8 text-sm text-[var(--muted)]">
          {mode === 'login' ? t('account.loginSub') : t('account.registerSub')}
        </p>
        <form onSubmit={submit} className="card space-y-4 p-6">
          {mode === 'register' && (
            <div>
              <label className="label">{t('account.name')}</label>
              <input className="field" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder={t('account.namePh')} />
            </div>
          )}
          <div>
            <label className="label">{t('account.email')}</label>
            <input className="field" type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="you@example.com" />
          </div>
          <div>
            <label className="label">{t('account.password')}</label>
            <input className="field" type="password" required value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} placeholder="••••••" />
          </div>
          {error && <p className="text-sm text-[var(--crimson)]">{error}</p>}
          <button className="btn btn-gold w-full" type="submit">{mode === 'login' ? t('account.loginBtn') : t('account.registerBtn')}</button>
        </form>
        <button
          className="btn btn-ghost mt-4 w-full"
          onClick={() => setMode(mode === 'login' ? 'register' : 'login')}
        >
          {mode === 'login' ? t('account.toRegister') : t('account.toLogin')}
        </button>
        <p className="mt-4 text-center text-xs text-[var(--muted)]">{t('account.demoNote')}</p>
      </div>
    );

  // --- Dashboard ---
  return (
    <div className="container-x py-12">
      <h1 className="mb-8 font-display text-4xl">{t('account.dashboard')}</h1>
      <div className="grid gap-10 lg:grid-cols-[220px_1fr]">
        <aside className="space-y-1">
          <div className="card mb-4 p-4">
            <p className="font-display text-lg">{user.name}</p>
            <p className="text-xs text-[var(--muted)]">{user.email}</p>
          </div>
          {([['orders', t('account.myOrders')], ['profile', t('account.profile')], ['favorites', `${t('account.favorites')} (${favorites.length})`]] as const).map(
            ([k, label]) => (
              <button
                key={k}
                onClick={() => setTab(k as Tab)}
                className={`block w-full px-4 py-3 text-left text-sm uppercase tracking-wider transition-colors ${
                  tab === k ? 'bg-[var(--gold)] text-black' : 'text-[var(--muted)] hover:text-[var(--gold)]'
                }`}
              >
                {label}
              </button>
            )
          )}
          <button
            onClick={() => setUser(null)}
            className="block w-full px-4 py-3 text-left text-sm uppercase tracking-wider text-[var(--muted)] transition-colors hover:text-[var(--crimson)]"
          >
            {t('account.logout')}
          </button>
        </aside>

        <div>
          {tab === 'orders' && (
            <div className="space-y-4">
              {orders.length === 0 ? (
                <div className="card py-16 text-center">
                  <p className="font-display text-2xl">{t('account.noOrders')}</p>
                  <Link to="/catalog" className="btn btn-gold mt-6">{t('account.firstOrder')}</Link>
                </div>
              ) : (
                orders.map((o) => (
                  <div key={o.id} className="card p-5">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <p className="font-display text-lg text-[var(--gold)]">#{o.id.replace('order_', '')}</p>
                        <p className="text-xs text-[var(--muted)]">{new Date(o.createdAt).toLocaleDateString('ru-RU')}</p>
                      </div>
                      <span className="border border-[var(--line)] px-3 py-1 text-xs uppercase tracking-wider text-[var(--gold)]">
                        {statusLabel[o.status]}
                      </span>
                    </div>
                    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--line)] pt-4 text-sm">
                      <span className="text-[var(--muted)]">{o.items.map((i) => `${i.name} ×${i.quantity}`).join(', ')}</span>
                      <span className="font-display text-lg">{money(o.total)}</span>
                    </div>
                    {o.shipping.trackNumber && (
                      <p className="mt-3 text-xs text-[var(--muted)]">
                        {t('thanks.track')} ({o.shipping.label}): <span className="text-[var(--gold)]">{o.shipping.trackNumber}</span>
                      </p>
                    )}
                  </div>
                ))
              )}
            </div>
          )}

          {tab === 'profile' && (
            <form
              className="card max-w-md space-y-4 p-6"
              onSubmit={(e) => {
                e.preventDefault();
                useStore.getState().pushToast(t('account.profileSaved'));
              }}
            >
              <div>
                <label className="label">{t('account.name')}</label>
                <input className="field" defaultValue={user.name} />
              </div>
              <div>
                <label className="label">{t('account.email')}</label>
                <input className="field" defaultValue={user.email} />
              </div>
              <div>
                <label className="label">{t('checkout.phone')}</label>
                <input className="field" placeholder={t('checkout.phonePh')} />
              </div>
              <div>
                <label className="label">{t('account.newPassword')}</label>
                <input className="field" type="password" placeholder="••••••" />
              </div>
              <button className="btn btn-gold w-full" type="submit">{t('common.save')}</button>
            </form>
          )}

          {tab === 'favorites' && (
            favLooks.length === 0 ? (
              <div className="card py-16 text-center">
                <p className="font-display text-2xl">{t('account.noFav')}</p>
                <Link to="/catalog" className="btn btn-gold mt-6">{t('account.findFav')}</Link>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-5 xl:grid-cols-3">
                {favLooks.map((l) => (
                  <LookCard key={l.id} look={l} />
                ))}
              </div>
            )
          )}
        </div>
      </div>
    </div>
  );
}
