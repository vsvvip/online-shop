import { useEffect, useState } from 'react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import type { Look, Review } from '../types';
import { api } from '../api';
import { useStore } from '../store';
import { useT, useMoney, useLang, pick } from '../i18n';
import Stars from '../components/Stars';
import Carousel3D from '../components/Carousel3D';
import { IconHeart, IconBag, IconTruck, IconRefresh, IconMinus, IconPlus, IconChevron, IconCheck, IconSparkle } from '../components/icons';

const COLOR_HEX: Record<string, string> = {
  black: '#111', white: '#eee', gray: '#888', grey: '#888', blue: '#274690', beige: '#c8b18a', green: '#3a6b4f', brown: '#5a3a24', red: '#c0392b',
};

export default function Product() {
  const { id } = useParams();
  const t = useT();
  const money = useMoney();
  const [lang] = useLang();
  const [look, setLook] = useState<Look | null>(null);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [activeImg, setActiveImg] = useState(0);
  const [size, setSize] = useState('');
  const [color, setColor] = useState('');
  const [qty, setQty] = useState(1);
  const [zoom, setZoom] = useState(false);
  const [openSection, setOpenSection] = useState<string | null>('desc');
  const [notFound, setNotFound] = useState(false);

  const addToCart = useStore((s) => s.addToCart);
  const toggleFavorite = useStore((s) => s.toggleFavorite);
  const setOutfitSlot = useStore((s) => s.setOutfitSlot);
  const isFav = useStore((s) => (id ? s.isFavorite(id) : false));
  const user = useStore((s) => s.user);
  const navigate = useNavigate();

  const [rvOpen, setRvOpen] = useState(false);
  const [rvRating, setRvRating] = useState(5);
  const [rvText, setRvText] = useState('');
  const [rvFiles, setRvFiles] = useState<File[]>([]);
  const [rvBusy, setRvBusy] = useState(false);
  const [rvMsg, setRvMsg] = useState('');

  // «Сообщить о поступлении» (для распроданного варианта)
  const [ntfPhone, setNtfPhone] = useState('');
  const [ntfBusy, setNtfBusy] = useState(false);
  const [ntfMsg, setNtfMsg] = useState('');
  useEffect(() => { if (user?.phone) setNtfPhone(user.phone); }, [user]);

  const submitReview = async () => {
    if (!user || !look) return;
    setRvBusy(true);
    setRvMsg('');
    try {
      const fd = new FormData();
      fd.append('lookId', look.id);
      fd.append('phone', user.phone);
      fd.append('rating', String(rvRating));
      fd.append('text', rvText);
      rvFiles.slice(0, 2).forEach((f) => fd.append('photos', f));
      const res = await fetch('/api/reviews', { method: 'POST', body: fd });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Не удалось отправить');
      setRvMsg('Спасибо! Отзыв отправлен на модерацию.');
      setRvOpen(false); setRvText(''); setRvFiles([]); setRvRating(5);
    } catch (e) {
      setRvMsg((e as Error).message);
    } finally {
      setRvBusy(false);
    }
  };

  const submitNotify = async () => {
    if (!look || !size) return;
    setNtfBusy(true);
    setNtfMsg('');
    try {
      const hasC = !!(look.colors && look.colors.length);
      await api.notifyRestock({ lookId: look.id, size, color: hasC ? color || look.colors[0] : undefined, phone: ntfPhone });
      setNtfMsg(t('product.notifySent'));
    } catch (e) {
      setNtfMsg((e as Error).message || t('product.notifyErr'));
    } finally {
      setNtfBusy(false);
    }
  };

  useEffect(() => {
    if (!id) return;
    api
      .getLook(id)
      .then((r) => {
        setLook(r.look);
        setReviews(r.reviews);
        const hasC = !!(r.look.colors && r.look.colors.length);
        const initColor = r.look.colors?.[0] || '';
        const key = hasC ? initColor : 'default';
        const stk = (s: string) => r.look.stockByVariant?.[key]?.[s] ?? (hasC ? 0 : (r.look.stockBySize?.[s] ?? 0));
        setSize(r.look.sizes.find((s) => stk(s) > 0) || r.look.sizes[0]);
        setColor(initColor);
        setQty(1);
        setActiveImg(0);
      })
      .catch(() => setNotFound(true));
  }, [id]);

  // When the colour changes, keep the chosen size valid for that colour.
  useEffect(() => {
    if (!look) return;
    const hasC = !!(look.colors && look.colors.length);
    const key = hasC ? (color || look.colors[0]) : 'default';
    const stk = (s: string) => look.stockByVariant?.[key]?.[s] ?? (hasC ? 0 : (look.stockBySize?.[s] ?? 0));
    if (size && stk(size) > 0) return;
    const firstAvail = look.sizes.find((s) => stk(s) > 0);
    if (firstAvail && firstAvail !== size) { setSize(firstAvail); setQty(1); }
  }, [color]);

  if (notFound)
    return (
      <div className="container-x py-32 text-center">
        <h1 className="font-display text-3xl">{t('catalog.nothing')}</h1>
        <Link to="/catalog" className="btn btn-outline mt-6">{t('cart.goCatalog')}</Link>
      </div>
    );
  if (!look) return <p className="py-32 text-center text-[var(--muted)]">{t('common.loading')}</p>;

  const hasColors = !!(look.colors && look.colors.length);
  const colorKey = hasColors ? (color || look.colors[0]) : 'default';
  // Остаток именно для выбранного цвета (fallback на старую модель без цветов).
  const stockOf = (s: string) => look.stockByVariant?.[colorKey]?.[s] ?? (hasColors ? 0 : (look.stockBySize?.[s] ?? 0));
  const colorTotal = (c: string) =>
    Object.values(look.stockByVariant?.[c] ?? {}).reduce((a, b) => a + (Number(b) || 0), 0);
  const curStock = size ? stockOf(size) : 0;
  const canBuy = look.inStock && curStock > 0;

  return (
    <div className="container-x py-10">
      <nav className="mb-8 text-xs uppercase tracking-widest text-[var(--muted)]">
        <Link to="/" className="hover:text-[var(--accent)]">{t('nav.home')}</Link> /{' '}
        <Link to="/catalog" className="hover:text-[var(--accent)]">{t('nav.catalog')}</Link> /{' '}
        <span className="text-[var(--off-white)]">{look.name}</span>
      </nav>

      <div className="grid gap-12 lg:grid-cols-2">
        {/* Gallery */}
        <div>
          <div
            className="hover-zoom relative aspect-[4/5] cursor-zoom-in overflow-hidden bg-[#0f0e0c]"
            onClick={() => setZoom(true)}
          >
            <img src={look.images[activeImg]} alt={look.name} className="h-full w-full object-cover" />
            {look.discount > 0 && (
              <span className="absolute left-4 top-4 bg-[var(--crimson)] px-3 py-1 text-xs font-bold uppercase text-white">
                −{look.discount}%
              </span>
            )}
          </div>
          <div className="mt-4 grid grid-cols-4 gap-3">
            {look.images.map((img, i) => (
              <button
                key={i}
                onClick={() => setActiveImg(i)}
                className={`aspect-[4/5] overflow-hidden border-2 transition-colors ${
                  i === activeImg ? 'border-[var(--accent)]' : 'border-transparent opacity-70 hover:opacity-100'
                }`}
              >
                <img src={img} alt={`${look.name} ${i + 1}`} className="h-full w-full object-cover" />
              </button>
            ))}
          </div>
        </div>

        {/* Info */}
        <div>
          <span className="eyebrow">
            {(look.categories?.length ? look.categories : [look.category]).map((c) => t(`cat.${c}`)).join(' · ')}
          </span>
          <h1 className="mt-2 font-display text-4xl md:text-5xl">{look.name}</h1>
          <div className="mt-3 flex items-center gap-3 text-sm text-[var(--muted)]">
            <Stars rating={look.rating} /> {look.rating} · {look.reviewsCount} {t('common.reviews')}
          </div>

          <div className="mt-6 flex items-baseline gap-3">
            <span className="font-display text-4xl text-[var(--gold)]">{money(look.price)}</span>
            {look.discount > 0 && (
              <span className="text-lg text-[var(--muted)] line-through">{money(look.originalPrice)}</span>
            )}
          </div>
          {look.stock <= 6 && look.inStock && (
            <p className="mt-2 text-sm text-[var(--crimson)]">{t('product.left')} {look.stock} {t('product.sets')}</p>
          )}

          {/* Composition (only for bundles) */}
          {look.kind !== 'item' ? (
            look.items.length > 0 && (
            <div className="mt-7 card p-5">
              <h3 className="label mb-3">{t('product.composition')}</h3>
              <ul className="space-y-2">
                {look.items.map((it) => (
                  <li key={pick(it.name, lang)} className="flex items-center gap-3 text-sm">
                    <span className="text-[var(--gold)]"><IconCheck width={16} height={16} /></span>
                    {pick(it.name, lang)}
                  </li>
                ))}
              </ul>
            </div>
            )
          ) : (
            look.slot && (
              <div className="mt-7 flex items-center gap-3 text-sm text-[var(--muted)]">
                <span className="border border-[var(--line)] px-3 py-1 text-xs uppercase tracking-wider text-[var(--gold)]">
                  {t('item.single')}
                </span>
                <span>{t(`slot.${look.slot}`)}</span>
              </div>
            )
          )}

          {/* Size */}
          <div className="mt-7">
            <h3 className="label">{t('product.size')}</h3>
            <div className="flex flex-wrap gap-2">
              {look.sizes.map((s) => {
                const st = stockOf(s);
                const out = st <= 0;
                return (
                  <button
                    key={s}
                    onClick={() => { setSize(s); setQty(1); }}
                    disabled={out}
                    title={out ? t('product.sizeOut') : `${t('product.left')} ${st} ${t('product.sets')}`}
                    className={`flex h-11 min-w-11 items-center justify-center border px-3 text-sm transition-colors ${
                      size === s
                        ? 'border-[var(--accent)] bg-[var(--accent)] text-white'
                        : 'border-[var(--line)] hover:border-[var(--accent)]'
                    } ${out ? 'cursor-not-allowed text-[var(--muted)] line-through opacity-40 hover:border-[var(--line)]' : ''}`}
                  >
                    {s}
                  </button>
                );
              })}
            </div>
            {size && (
              curStock > 0 ? (
                <p className="mt-2 text-xs text-[var(--muted)]">
                  {t('product.left')} <strong className="text-[var(--off-white)]">{curStock}</strong> {t('product.sets')} · {t('product.size')} {size}
                  {hasColors ? ` · ${t(`colorName.${colorKey}`)}` : ''}
                </p>
              ) : (
                <p className="mt-2 text-xs text-[var(--crimson)]">{t('product.sizeOut')}</p>
              )
            )}
          </div>

          {/* Color */}
          {look.colors && look.colors.length > 0 && (
            <div className="mt-7">
              <h3 className="label">{t('product.color')}: <span className="text-[var(--off-white)]">{t(`colorName.${color}`)}</span></h3>
              <div className="flex flex-wrap gap-2">
                {look.colors.map((c) => {
                  const cOut = colorTotal(c) <= 0;
                  return (
                    <button
                      key={c}
                      onClick={() => setColor(c)}
                      disabled={cOut}
                      title={cOut ? `${t(`colorName.${c}`)} — ${t('product.sizeOut')}` : t(`colorName.${c}`)}
                      aria-label={t(`colorName.${c}`)}
                      className={`relative flex h-9 w-9 items-center justify-center rounded-full border-2 transition-colors ${
                        color === c ? 'border-[var(--accent)]' : 'border-[var(--line)] hover:border-[var(--muted)]'
                      } ${cOut ? 'cursor-not-allowed opacity-40' : ''}`}
                    >
                      <span className="h-6 w-6 rounded-full border border-black/20" style={{ background: COLOR_HEX[c] || c }} />
                      {cOut && <span className="pointer-events-none absolute h-px w-8 -rotate-45 bg-[var(--crimson)]" />}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Quantity + actions */}
          <div className="mt-7 flex flex-wrap items-center gap-4">
            <div className="flex items-center border border-[var(--line)]">
              <button className="flex h-12 w-12 items-center justify-center hover:text-[var(--accent)]" onClick={() => setQty((q) => Math.max(1, q - 1))}>
                <IconMinus width={16} height={16} />
              </button>
              <span className="w-10 text-center">{qty}</span>
              <button
                className="flex h-12 w-12 items-center justify-center hover:text-[var(--accent)] disabled:cursor-not-allowed disabled:opacity-40"
                disabled={qty >= curStock}
                onClick={() => setQty((q) => Math.min(curStock, q + 1))}
              >
                <IconPlus width={16} height={16} />
              </button>
            </div>
            <button
              className="btn btn-gold flex-1"
              disabled={!canBuy}
              onClick={() => addToCart(look, size, qty, color || undefined)}
            >
              <IconBag width={18} height={18} /> {canBuy ? t('common.addToCart') : t('common.outOfStock')}
            </button>
            <button
              className="btn btn-outline !px-4"
              onClick={() => toggleFavorite(look.id)}
              style={{ color: isFav ? 'var(--crimson)' : undefined, borderColor: isFav ? 'var(--crimson)' : undefined }}
              aria-label={t('header.favorites')}
            >
              <IconHeart width={18} height={18} fill={isFav ? 'currentColor' : 'none'} />
            </button>
          </div>

          {/* Back-in-stock notify (shown when the chosen variant is sold out) */}
          {curStock <= 0 && (
            <div className="mt-5 card p-5">
              <h3 className="label mb-1">{t('product.notify')}</h3>
              <p className="mb-3 text-xs text-[var(--muted)]">{t('product.notifyHint')}</p>
              {ntfMsg ? (
                <p className="text-sm text-[var(--accent)]">{ntfMsg}</p>
              ) : (
                <div className="flex flex-wrap gap-3">
                  <input
                    className="field min-w-[200px] flex-1"
                    type="tel"
                    placeholder={t('product.notifyPhone')}
                    value={ntfPhone}
                    onChange={(e) => setNtfPhone(e.target.value)}
                  />
                  <button className="btn btn-gold" disabled={ntfBusy || ntfPhone.trim().length < 7} onClick={submitNotify}>
                    {ntfBusy ? t('common.loading') : t('product.notifySend')}
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Try in outfit builder (items only) */}
          {look.kind === 'item' && look.slot && (
            <button
              className="btn btn-outline mt-4 w-full"
              onClick={() => {
                setOutfitSlot(look.slot!, look.id);
                useStore.getState().pushToast(t('builder.addedToBuilder'));
                navigate('/builder');
              }}
            >
              <IconSparkle width={18} height={18} /> {t('product.addToBuilder')}
            </button>
          )}

          {/* Delivery */}
          <div className="mt-7 grid gap-3 sm:grid-cols-2">
            <div className="flex items-center gap-3 text-sm text-[var(--muted)]">
              <IconTruck className="text-[var(--gold)]" /> {t('product.delivery')}
            </div>
            <div className="flex items-center gap-3 text-sm text-[var(--muted)]">
              <IconRefresh className="text-[var(--gold)]" /> {t('product.return')}
            </div>
          </div>

          {/* Expandable sections */}
          <div className="mt-8 divide-y divide-[var(--line)] border-y border-[var(--line)]">
            <Accordion title={t('product.description')} open={openSection === 'desc'} onToggle={() => setOpenSection(openSection === 'desc' ? null : 'desc')}>
              <p className="mb-3">{pick(look.description, lang)}</p>
              <p className="text-[var(--gold)]"><strong>{t('product.stylistAdvice')}:</strong> {pick(look.stylistNote, lang)}</p>
            </Accordion>
            <Accordion title={t('product.materialsCare')} open={openSection === 'care'} onToggle={() => setOpenSection(openSection === 'care' ? null : 'care')}>
              <p className="mb-2"><strong>{t('product.materials')}:</strong> {pick(look.materials, lang)}</p>
              <p><strong>{t('product.care')}:</strong> {pick(look.care, lang)}</p>
            </Accordion>
          </div>
        </div>
      </div>

      {look.kind === 'item' && <Carousel3D itemId={look.id} slot={look.slot} matches={look.matches} />}

      {/* Reviews */}
      <section className="mt-20">
        <div className="divider-gold mb-10" />
        <h2 className="mb-8 font-display text-3xl">{t('product.reviewsTitle')} ({look.reviewsCount})</h2>
        <div className="grid gap-10 md:grid-cols-[240px_1fr]">
          <div className="card h-fit p-6 text-center">
            <div className="font-display text-5xl text-[var(--gold)]">{look.rating}</div>
            <Stars rating={look.rating} size={18} />
            <p className="mt-2 text-xs text-[var(--muted)]">{t('product.basedOn')} {look.reviewsCount} {t('common.reviews')}</p>
            {user ? (
              <button className="btn btn-outline mt-6 w-full" onClick={() => { setRvOpen((v) => !v); setRvMsg(''); }}>
                {rvOpen ? 'Скрыть форму' : 'Оставить отзыв'}
              </button>
            ) : (
              <p className="mt-6 text-xs text-[var(--muted)]">
                Отзыв могут оставить покупатели.{' '}
                <Link to="/account" className="text-[var(--accent)]">Войдите</Link>
              </p>
            )}
            {rvMsg && <p className="mt-3 text-xs text-[var(--accent)]">{rvMsg}</p>}
          </div>
          <div className="space-y-6">
            {user && rvOpen && (
              <div className="card p-5">
                <h3 className="mb-3 font-display text-lg">Ваш отзыв</h3>
                <div className="mb-3 flex items-center gap-1">
                  <span className="mr-2 text-sm text-[var(--muted)]">Оценка:</span>
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button key={n} type="button" onClick={() => setRvRating(n)} className="text-2xl leading-none" style={{ color: n <= rvRating ? 'var(--gold)' : 'var(--line-strong)' }} aria-label={String(n)}>★</button>
                  ))}
                </div>
                <textarea className="field" rows={3} placeholder="Расскажите о товаре…" value={rvText} onChange={(e) => setRvText(e.target.value)} />
                <label className="mt-3 block text-xs text-[var(--muted)]">Фото (до 2):</label>
                <input type="file" accept="image/*" multiple className="mt-1 text-xs" onChange={(e) => setRvFiles(Array.from(e.target.files || []).slice(0, 2))} />
                {rvFiles.length > 0 && <p className="mt-1 text-xs text-[var(--muted)]">Выбрано фото: {rvFiles.length}</p>}
                <button className="btn btn-gold mt-4" disabled={rvBusy} onClick={submitReview}>{rvBusy ? 'Отправка…' : 'Отправить на модерацию'}</button>
              </div>
            )}
            {reviews.length === 0 && <p className="text-[var(--muted)]">{t('product.noReviews')}</p>}
            {reviews.map((r) => (
              <div key={r.id} className="card p-5">
                <div className="flex items-center justify-between">
                  <span className="font-display text-lg">{r.author}</span>
                  <span className="text-xs text-[var(--muted)]">{r.createdAt}</span>
                </div>
                <Stars rating={r.rating} size={13} />
                <p className="mt-3 text-sm leading-relaxed text-[var(--off-white)]">{r.text}</p>
                {r.photos && r.photos.length > 0 && (
                  <div className="mt-4 flex gap-3">
                    {r.photos.map((p, i) => (
                      <img key={i} src={p} alt="review" className="h-24 w-24 object-cover" />
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Zoom lightbox */}
      {zoom && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-6" onClick={() => setZoom(false)}>
          <img src={look.images[activeImg]} alt={look.name} className="max-h-full max-w-full object-contain" />
        </div>
      )}
    </div>
  );
}

function Accordion({ title, open, onToggle, children }: { title: string; open: boolean; onToggle: () => void; children: React.ReactNode }) {
  return (
    <div>
      <button className="flex w-full items-center justify-between py-4 text-left" onClick={onToggle}>
        <span className="text-sm uppercase tracking-widest">{title}</span>
        <IconChevron className={`transition-transform ${open ? 'rotate-180 text-[var(--gold)]' : ''}`} />
      </button>
      {open && <div className="pb-5 text-sm leading-relaxed text-[var(--muted)]">{children}</div>}
    </div>
  );
}
