import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import type { Look, Order } from '../types';
import { api } from '../api';
import { useStore } from '../store';
import { useT, useMoney } from '../i18n';
import LookCard from '../components/LookCard';

type Tab = 'orders' | 'profile' | 'favorites' | 'support';

export default function Account() {
  const t = useT();
  const money = useMoney();
  const user = useStore((s) => s.user);
  const setUser = useStore((s) => s.setUser);
  const favorites = useStore((s) => s.favorites);

  const [searchParams] = useSearchParams();
  const initialTab = (['orders', 'profile', 'favorites', 'support'] as const).includes(
    searchParams.get('tab') as Tab
  )
    ? (searchParams.get('tab') as Tab)
    : 'orders';
  const [tab, setTab] = useState<Tab>(initialTab);

  useEffect(() => {
    const q = searchParams.get('tab') as Tab;
    if (q && (['orders', 'profile', 'favorites', 'support'] as const).includes(q)) setTab(q);
  }, [searchParams]);
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [form, setForm] = useState({ name: '', phone: '', password: '' });
  const [error, setError] = useState('');
  const [orders, setOrders] = useState<Order[]>([]);
  const [favLooks, setFavLooks] = useState<Look[]>([]);
  const [loyalty, setLoyalty] = useState<Awaited<ReturnType<typeof api.getLoyalty>> | null>(null);
  const [supText, setSupText] = useState('');
  const [supMsg, setSupMsg] = useState('');
  const [supBusy, setSupBusy] = useState(false);

  const submitSupport = async () => {
    if (!user || supText.trim().length < 5) { setSupMsg('Опишите проблему (мин. 5 символов)'); return; }
    setSupBusy(true);
    setSupMsg('');
    try {
      await api.support({ name: user.name, phone: user.phone, text: supText.trim() });
      setSupMsg('Спасибо! Обращение отправлено — мы скоро ответим.');
      setSupText('');
    } catch (e) {
      setSupMsg((e as Error).message);
    } finally {
      setSupBusy(false);
    }
  };

  const statusLabel: Record<Order['status'], string> = {
    processing: t('account.st_processing'),
    shipped: t('account.st_shipped'),
    delivered: t('account.st_delivered'),
    cancelled: t('account.st_cancelled'),
  };

  useEffect(() => {
    if (user) {
      api.getOrders(user.phone).then((r) => setOrders(r.orders)).catch(() => {});
      api.getLoyalty(user.phone).then(setLoyalty).catch(() => {});
    }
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
        ? await api.login(form.phone, form.password)
        : await api.register(form.name, form.phone, form.password);
      setUser(r.user);
      useStore.getState().pushToast(`${t('account.welcome')}, ${r.user.name}!`);
    } catch (e2) {
      setError((e2 as Error).message);
    }
  };

  // --- Favorites are stored locally and viewable without login ---
  if (!user && tab === 'favorites')
    return (
      <div className="container-x py-12">
        <h1 className="mb-8 font-display text-4xl">{t('account.favorites')}</h1>
        {favLooks.length === 0 ? (
          <div className="card py-16 text-center">
            <p className="font-display text-2xl">{t('account.noFav')}</p>
            <Link to="/catalog" className="btn btn-gold mt-6">{t('account.findFav')}</Link>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-5 md:grid-cols-3 xl:grid-cols-4">
            {favLooks.map((l) => (
              <LookCard key={l.id} look={l} />
            ))}
          </div>
        )}
        <div className="mt-10 text-center">
          <button className="btn btn-ghost" onClick={() => setTab('orders')}>{t('account.login')}</button>
        </div>
      </div>
    );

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
            <label className="label">Телефон</label>
            <input className="field" type="tel" required value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="+998 90 123 45 67" />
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

      {loyalty && (
        <div className="card mb-8 p-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <span className="eyebrow">Программа лояльности</span>
              <p className="mt-1 font-display text-2xl">
                {loyalty.level > 0 ? `Уровень ${loyalty.level} · −${loyalty.percent}%` : 'Пока без уровня'}
              </p>
              <p className="text-sm text-[var(--muted)]">
                {loyalty.level > 0
                  ? 'Скидка применяется автоматически на кассе.'
                  : 'Оформи первый заказ, чтобы открыть скидку.'}
              </p>
            </div>
            <div className="text-right text-sm">
              {loyalty.nextPercent ? (
                <p className="text-[var(--muted)]">
                  До −{loyalty.nextPercent}%: ещё <b className="text-[var(--gold)]">{loyalty.ordersToNext}</b> заказ(а)
                </p>
              ) : (
                <p className="text-[var(--gold)]">Максимальный уровень 🎉</p>
              )}
            </div>
          </div>
        </div>
      )}

      <div className="grid gap-10 lg:grid-cols-[220px_1fr]">
        <aside className="space-y-1">
          <div className="card mb-4 p-4">
            <p className="font-display text-lg">{user.name}</p>
            <p className="text-xs text-[var(--muted)]">{user.phone}</p>
          </div>
          {([['orders', t('account.myOrders')], ['profile', t('account.profile')], ['favorites', `${t('account.favorites')} (${favorites.length})`], ['support', 'Поддержка']] as const).map(
            ([k, label]) => (
              <button
                key={k}
                onClick={() => setTab(k as Tab)}
                className={`block w-full px-4 py-3 text-left text-sm uppercase tracking-wider transition-colors ${
                  tab === k ? 'bg-[var(--accent)] text-white' : 'text-[var(--muted)] hover:text-[var(--accent)]'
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
                <label className="label">{t('checkout.phone')}</label>
                <input className="field" defaultValue={user.phone} />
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

          {tab === 'support' && (
            <div className="card max-w-xl p-6">
              <span className="eyebrow">Поддержка</span>
              <h2 className="mt-2 font-display text-2xl">Напишите нам</h2>
              <p className="mt-2 text-sm text-[var(--muted)]">Что-то не так с заказом, доставкой или товаром? Опишите проблему — ответим как можно скорее.</p>
              <textarea className="field mt-4" rows={5} placeholder="Опишите вопрос или проблему…" value={supText} onChange={(e) => setSupText(e.target.value)} />
              {supMsg && <p className="mt-3 text-sm text-[var(--accent)]">{supMsg}</p>}
              <button className="btn btn-gold mt-4" disabled={supBusy} onClick={submitSupport}>{supBusy ? 'Отправка…' : 'Отправить'}</button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
