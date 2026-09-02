import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import type { Look } from '../types';
import { api } from '../api';
import { useMoney, useLang, pick } from '../i18n';
import { IconChevron } from './icons';

/**
 * 3D ring carousel — recommended catalog items to combine with the current one.
 * Cards sit around a cylinder; arrows rotate the whole ring, side cards curve
 * back in 3D for a spherical feel. Responsive so neighbours stay visible on phones.
 */
export default function Carousel3D({ itemId, matches }: { itemId: string; slot?: string; matches?: string[] }) {
  const money = useMoney();
  const [lang] = useLang();
  const [items, setItems] = useState<Look[]>([]);
  const [index, setIndex] = useState(0);
  const [vw, setVw] = useState(1024);

  useEffect(() => {
    const on = () => setVw(window.innerWidth);
    on();
    window.addEventListener('resize', on);
    return () => window.removeEventListener('resize', on);
  }, []);

  useEffect(() => {
    // Only show the carousel when matches were curated manually in the admin.
    // No manual matches → no "Собери образ" block at all (no auto-suggestions).
    if (!matches || !matches.length) {
      setItems([]);
      setIndex(0);
      return;
    }
    api
      .getLooks({ kind: 'item' })
      .then((r) => {
        const byId = new Map((r.looks || []).filter((l) => l.id !== itemId).map((l) => [l.id, l]));
        const list = matches.map((mid) => byId.get(mid)).filter(Boolean) as Look[];
        setItems(list.slice(0, 8));
        setIndex(0);
      })
      .catch(() => {});
  }, [itemId, matches]);

  const count = items.length;
  const isMobile = vw < 640;
  const CELL_W = isMobile ? 150 : 210;
  const CELL_H = isMobile ? 200 : 280;
  const theta = count ? 360 / count : 0;

  const radius = useMemo(() => {
    if (count < 2) return 0;
    const base = (CELL_W / 2) / Math.tan(Math.PI / count);
    return Math.round(Math.min(Math.max(base, isMobile ? 155 : 250), isMobile ? 190 : 360));
  }, [count, isMobile, CELL_W]);

  if (!count) return null;
  const go = (d: 1 | -1) => setIndex((i) => (i + d + count) % count);

  return (
    <section className="mt-16">
      <div className="mb-6 text-center">
        <span className="eyebrow">{pick({ ru: 'Сочетается с этим', uz: 'Bunga mos keladi' }, lang)}</span>
        <h2 className="mt-2 font-display text-3xl uppercase tracking-tight">
          {pick({ ru: 'Собери образ', uz: 'Obraz yig‘' }, lang)}
        </h2>
      </div>

      <div className="relative mx-auto overflow-hidden" style={{ height: CELL_H + 50, perspective: '1300px' }}>
        <div
          className="absolute left-1/2 top-6"
          style={{
            width: CELL_W,
            height: CELL_H,
            marginLeft: -CELL_W / 2,
            transformStyle: 'preserve-3d',
            transform: `translateZ(-${radius}px) rotateY(${-index * theta}deg)`,
            transition: 'transform 0.65s cubic-bezier(0.16, 1, 0.3, 1)',
          }}
        >
          {items.map((it, i) => {
            const raw = ((i - index) * theta) % 360;
            const ang = ((raw + 540) % 360) - 180; // [-180, 180]
            const front = Math.abs(ang) < 1;
            const behind = Math.abs(ang) > 95;
            const CardInner = (
              <>
                <div className="h-[72%] overflow-hidden bg-[#0f0e0c]">
                  <img src={it.images[0]} alt={it.name} className="h-full w-full object-cover" />
                </div>
                <div className="p-3">
                  <p className="truncate text-sm uppercase tracking-tight">{it.name}</p>
                  <p className="font-display text-[var(--gold)]">{money(it.price)}</p>
                </div>
              </>
            );
            return (
              <div
                key={it.id}
                className="absolute inset-0"
                style={{
                  transform: `rotateY(${i * theta}deg) translateZ(${radius}px)`,
                  transition: 'opacity 0.45s ease, filter 0.45s ease',
                  opacity: front ? 1 : behind ? 0.15 : 0.6,
                  filter: front ? 'none' : 'brightness(0.7)',
                  pointerEvents: behind ? 'none' : 'auto',
                }}
              >
                <div className={`card h-full overflow-hidden ${front ? 'ring-2 ring-[var(--accent)]' : ''}`}>
                  {front ? (
                    <Link to={`/look/${it.id}`} className="block h-full">{CardInner}</Link>
                  ) : (
                    <button className="block h-full w-full text-left" onClick={() => setIndex(i)}>{CardInner}</button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {count > 1 && (
          <>
            <button className="carousel-arrow left-1 md:left-6" onClick={() => go(-1)} aria-label="prev">
              <IconChevron className="rotate-90" width={20} height={20} />
            </button>
            <button className="carousel-arrow right-1 md:right-6" onClick={() => go(1)} aria-label="next">
              <IconChevron className="-rotate-90" width={20} height={20} />
            </button>
          </>
        )}
      </div>
    </section>
  );
}
