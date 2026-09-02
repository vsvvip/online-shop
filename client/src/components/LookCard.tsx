import { useState } from 'react';
import { Link } from 'react-router-dom';
import type { Look } from '../types';
import { useStore } from '../store';
import { useT, useMoney, useLang, pick } from '../i18n';
import Stars from './Stars';
import { IconHeart, IconBag } from './icons';

export default function LookCard({ look }: { look: Look }) {
  const [hover, setHover] = useState(false);
  const t = useT();
  const money = useMoney();
  const [lang] = useLang();
  const addToCart = useStore((s) => s.addToCart);
  const toggleFavorite = useStore((s) => s.toggleFavorite);
  const isFav = useStore((s) => s.isFavorite(look.id));

  const image = hover && look.images[1] ? look.images[1] : look.images[0];

  return (
    <div
      className="card group flex flex-col fade-up"
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
    >
      <Link to={`/look/${look.id}`} className="hover-zoom relative block overflow-hidden">
        <div className="aspect-[4/5] overflow-hidden bg-[#0f0e0c]">
          <img src={image} alt={look.name} loading="lazy" className="h-full w-full object-cover" />
        </div>
        {look.discount > 0 && (
          <span className="absolute left-3 top-3 bg-[var(--crimson)] px-2 py-1 text-[11px] font-bold uppercase tracking-wider text-white">
            −{look.discount}%
          </span>
        )}
        {!look.inStock && (
          <span className="absolute inset-0 flex items-center justify-center bg-black/60 text-sm uppercase tracking-widest text-[var(--gold)]">
            {t('common.outOfStock')}
          </span>
        )}
        <button
          onClick={(e) => {
            e.preventDefault();
            toggleFavorite(look.id);
          }}
          aria-label={t('header.favorites')}
          className="absolute right-3 top-3 flex h-9 w-9 items-center justify-center border border-[var(--line)] bg-black/40 backdrop-blur transition-colors hover:border-[var(--accent)]"
          style={{ color: isFav ? 'var(--crimson)' : 'var(--off-white)' }}
        >
          <IconHeart width={17} height={17} fill={isFav ? 'currentColor' : 'none'} />
        </button>
      </Link>

      <div className="flex flex-1 flex-col p-4">
        <div className="mb-1 flex items-center justify-between gap-2">
          <span className="eyebrow">{t(`cat.${look.category}`)}</span>
          <span className="flex items-center gap-1 text-xs text-[var(--muted)]">
            <Stars rating={look.rating} size={12} /> {look.reviewsCount}
          </span>
        </div>
        <Link to={`/look/${look.id}`}>
          <h3 className="font-display text-lg uppercase leading-tight tracking-tight transition-colors group-hover:text-[var(--accent)]">
            {look.name}
          </h3>
        </Link>
        <p className="mt-1 line-clamp-2 text-xs text-[var(--muted)]">
          {look.kind === 'item'
            ? `${t('item.single')} · ${look.slot ? t(`slot.${look.slot}`) : ''}`
            : look.items.map((i) => pick(i.name, lang)).join(' · ')}
        </p>

        <div className="mt-auto flex items-end justify-between pt-4">
          <div>
            <div className="flex items-baseline gap-2">
              <span className="font-display text-xl text-[var(--gold)]">{money(look.price)}</span>
            </div>
            {look.discount > 0 && (
              <span className="text-[11px] text-[var(--muted)] line-through">{money(look.originalPrice)}</span>
            )}
          </div>
          <button
            className="btn btn-gold !px-3 !py-2"
            disabled={!look.inStock}
            onClick={() => addToCart(look, look.sizes[0])}
            aria-label={t('common.addToCart')}
          >
            <IconBag width={17} height={17} />
          </button>
        </div>
      </div>
    </div>
  );
}
