import { useEffect, useState } from 'react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import type { Look, Review } from '../types';
import { api } from '../api';
import { useStore } from '../store';
import { useT, useMoney, useLang, pick } from '../i18n';
import Stars from '../components/Stars';
import { IconHeart, IconBag, IconTruck, IconRefresh, IconMinus, IconPlus, IconChevron, IconCheck, IconSparkle } from '../components/icons';

export default function Product() {
  const { id } = useParams();
  const t = useT();
  const money = useMoney();
  const [lang] = useLang();
  const [look, setLook] = useState<Look | null>(null);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [activeImg, setActiveImg] = useState(0);
  const [size, setSize] = useState('');
  const [qty, setQty] = useState(1);
  const [zoom, setZoom] = useState(false);
  const [openSection, setOpenSection] = useState<string | null>('desc');
  const [notFound, setNotFound] = useState(false);

  const addToCart = useStore((s) => s.addToCart);
  const toggleFavorite = useStore((s) => s.toggleFavorite);
  const setOutfitSlot = useStore((s) => s.setOutfitSlot);
  const isFav = useStore((s) => (id ? s.isFavorite(id) : false));
  const navigate = useNavigate();

  useEffect(() => {
    if (!id) return;
    api
      .getLook(id)
      .then((r) => {
        setLook(r.look);
        setReviews(r.reviews);
        setSize(r.look.sizes[0]);
        setActiveImg(0);
      })
      .catch(() => setNotFound(true));
  }, [id]);

  if (notFound)
    return (
      <div className="container-x py-32 text-center">
        <h1 className="font-display text-3xl">{t('catalog.nothing')}</h1>
        <Link to="/catalog" className="btn btn-outline mt-6">{t('cart.goCatalog')}</Link>
      </div>
    );
  if (!look) return <p className="py-32 text-center text-[var(--muted)]">{t('common.loading')}</p>;

  return (
    <div className="container-x py-10">
      <nav className="mb-8 text-xs uppercase tracking-widest text-[var(--muted)]">
        <Link to="/" className="hover:text-[var(--gold)]">{t('nav.home')}</Link> /{' '}
        <Link to="/catalog" className="hover:text-[var(--gold)]">{t('nav.catalog')}</Link> /{' '}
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
                  i === activeImg ? 'border-[var(--gold)]' : 'border-transparent opacity-70 hover:opacity-100'
                }`}
              >
                <img src={img} alt={`${look.name} ${i + 1}`} className="h-full w-full object-cover" />
              </button>
            ))}
          </div>
        </div>

        {/* Info */}
        <div>
          <span className="eyebrow">{t(`cat.${look.category}`)}</span>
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
            <p className="mt-2 text-sm text-[var(--crimson)]">🔥 {t('product.left')} {look.stock} {t('product.sets')}</p>
          )}

          {/* Composition (only for bundles) */}
          {look.kind !== 'item' ? (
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
              {look.sizes.map((s) => (
                <button
                  key={s}
                  onClick={() => setSize(s)}
                  className={`flex h-11 min-w-11 items-center justify-center border px-3 text-sm transition-colors ${
                    size === s
                      ? 'border-[var(--gold)] bg-[var(--gold)] text-black'
                      : 'border-[var(--line)] hover:border-[var(--gold)]'
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>

          {/* Quantity + actions */}
          <div className="mt-7 flex flex-wrap items-center gap-4">
            <div className="flex items-center border border-[var(--line)]">
              <button className="flex h-12 w-12 items-center justify-center hover:text-[var(--gold)]" onClick={() => setQty((q) => Math.max(1, q - 1))}>
                <IconMinus width={16} height={16} />
              </button>
              <span className="w-10 text-center">{qty}</span>
              <button className="flex h-12 w-12 items-center justify-center hover:text-[var(--gold)]" onClick={() => setQty((q) => q + 1)}>
                <IconPlus width={16} height={16} />
              </button>
            </div>
            <button
              className="btn btn-gold flex-1"
              disabled={!look.inStock}
              onClick={() => addToCart(look, size, qty)}
            >
              <IconBag width={18} height={18} /> {look.inStock ? t('common.addToCart') : t('common.outOfStock')}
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

      {/* Reviews */}
      <section className="mt-20">
        <div className="divider-gold mb-10" />
        <h2 className="mb-8 font-display text-3xl">{t('product.reviewsTitle')} ({look.reviewsCount})</h2>
        <div className="grid gap-10 md:grid-cols-[240px_1fr]">
          <div className="card p-6 text-center">
            <div className="font-display text-5xl text-[var(--gold)]">{look.rating}</div>
            <Stars rating={look.rating} size={18} />
            <p className="mt-2 text-xs text-[var(--muted)]">{t('product.basedOn')} {look.reviewsCount} {t('common.reviews')}</p>
            <button className="btn btn-outline mt-6 w-full" onClick={() => useStore.getState().pushToast(t('product.reviewToast'))}>
              {t('product.leaveReview')}
            </button>
          </div>
          <div className="space-y-6">
            {reviews.length === 0 && <p className="text-[var(--muted)]">{t('product.noReviews')}</p>}
            {reviews.map((r) => (
              <div key={r.id} className="card p-5">
                <div className="flex items-center justify-between">
                  <span className="font-display text-lg">{r.author}</span>
                  <span className="text-xs text-[var(--muted)]">{r.date}</span>
                </div>
                <Stars rating={r.rating} size={13} />
                <p className="mt-3 text-sm leading-relaxed text-[var(--off-white)]">{pick(r.text, lang)}</p>
                {r.photo && <img src={r.photo} alt="review" className="mt-4 h-24 w-24 object-cover" />}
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
