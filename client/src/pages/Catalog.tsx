import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import type { Look } from '../types';
import { api } from '../api';
import { useT } from '../i18n';
import LookCard from '../components/LookCard';
import { IconClose } from '../components/icons';

const CATEGORIES = ['casual', 'street', 'classic', 'sport', 'minimalist'];
const SEASONS = ['summer', 'autumn', 'winter', 'spring'];
const SIZES = ['S', 'M', 'L', 'XL', 'XXL'];
const COLORS = [
  { key: 'black', hex: '#111' },
  { key: 'white', hex: '#eee' },
  { key: 'gray', hex: '#888' },
  { key: 'blue', hex: '#274690' },
  { key: 'beige', hex: '#c8b18a' },
  { key: 'brown', hex: '#5a3a24' },
];
const SORTS = ['popular', 'price-asc', 'price-desc', 'new', 'rating'];

export default function Catalog() {
  const t = useT();
  const [params, setParams] = useSearchParams();
  const [looks, setLooks] = useState<Look[]>([]);
  const [loading, setLoading] = useState(true);
  const [maxPrice, setMaxPrice] = useState(Number(params.get('maxPrice')) || 1300000);

  const getMulti = (key: string) => params.getAll(key).flatMap((v) => v.split(',')).filter(Boolean);

  const toggleMulti = (key: string, value: string) => {
    const current = getMulti(key);
    const next = current.includes(value) ? current.filter((v) => v !== value) : [...current, value];
    const p = new URLSearchParams(params);
    if (next.length) p.set(key, next.join(','));
    else p.delete(key);
    setParams(p);
  };

  const setSingle = (key: string, value: string) => {
    const p = new URLSearchParams(params);
    if (value) p.set(key, value);
    else p.delete(key);
    setParams(p);
  };

  const filters = useMemo(
    () => ({
      kind: params.get('kind') || undefined,
      category: getMulti('category'),
      season: getMulti('season'),
      size: getMulti('size'),
      color: getMulti('color'),
      maxPrice: Number(params.get('maxPrice')) || undefined,
      sort: params.get('sort') || 'popular',
      q: params.get('q') || undefined,
    }),
    [params]
  );

  const kind = params.get('kind') || '';
  const KIND_TABS = [
    { key: '', label: t('catalog.tabAll') },
    { key: 'look', label: t('catalog.tabLooks') },
    { key: 'item', label: t('catalog.tabItems') },
  ];

  useEffect(() => {
    setLoading(true);
    api
      .getLooks(filters)
      .then((r) => setLooks(r.looks))
      .catch(() => setLooks([]))
      .finally(() => setLoading(false));
  }, [params]);

  const activeCount =
    filters.category.length + filters.season.length + filters.size.length + filters.color.length +
    (params.get('maxPrice') ? 1 : 0) + (filters.q ? 1 : 0);

  const query = params.get('q');
  const sortLabel: Record<string, string> = {
    popular: t('catalog.sortPopular'), 'price-asc': t('catalog.sortPriceAsc'),
    'price-desc': t('catalog.sortPriceDesc'), new: t('catalog.sortNew'), rating: t('catalog.sortRating'),
  };

  return (
    <div className="container-x py-12">
      <div className="mb-8">
        <span className="eyebrow">{t('catalog.eyebrow')}</span>
        <h1 className="mt-2 font-display text-4xl md:text-5xl">
          {query ? <>{t('catalog.search')}: «{query}»</> : t('catalog.titleAll')}
        </h1>

        <div className="mt-6 flex flex-wrap gap-2">
          {KIND_TABS.map((tab) => (
            <button
              key={tab.key}
              onClick={() => setSingle('kind', tab.key)}
              className={`border px-4 py-2 text-xs uppercase tracking-widest transition-colors ${
                kind === tab.key
                  ? 'border-[var(--gold)] bg-[var(--gold)] text-black'
                  : 'border-[var(--line)] text-[var(--muted)] hover:border-[var(--gold)] hover:text-[var(--gold)]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-10 lg:grid-cols-[260px_1fr]">
        {/* Filters */}
        <aside className="space-y-8">
          <div className="flex items-center justify-between">
            <h2 className="text-sm uppercase tracking-widest text-[var(--off-white)]">{t('catalog.filters')}</h2>
            {activeCount > 0 && (
              <button className="flex items-center gap-1 text-xs text-[var(--muted)] hover:text-[var(--gold)]" onClick={() => setParams({})}>
                <IconClose width={13} height={13} /> {t('catalog.reset')}
              </button>
            )}
          </div>

          <FilterGroup title={t('catalog.style')}>
            {CATEGORIES.map((c) => (
              <Chip key={c} active={filters.category.includes(c)} onClick={() => toggleMulti('category', c)}>
                {t(`cat.${c}`)}
              </Chip>
            ))}
          </FilterGroup>

          <FilterGroup title={t('catalog.season')}>
            {SEASONS.map((s) => (
              <Chip key={s} active={filters.season.includes(s)} onClick={() => toggleMulti('season', s)}>
                {t(`season.${s}`)}
              </Chip>
            ))}
          </FilterGroup>

          <FilterGroup title={t('catalog.size')}>
            {SIZES.map((s) => (
              <Chip key={s} active={filters.size.includes(s)} onClick={() => toggleMulti('size', s)}>
                {s}
              </Chip>
            ))}
          </FilterGroup>

          <FilterGroup title={t('catalog.color')}>
            {COLORS.map((c) => (
              <button
                key={c.key}
                onClick={() => toggleMulti('color', c.key)}
                aria-label={t(`colorName.${c.key}`)}
                title={t(`colorName.${c.key}`)}
                className="flex h-8 w-8 items-center justify-center rounded-full border-2 transition-transform hover:scale-110"
                style={{
                  background: c.hex,
                  borderColor: filters.color.includes(c.key) ? 'var(--gold)' : 'transparent',
                }}
              />
            ))}
          </FilterGroup>

          <div>
            <h3 className="label">{t('catalog.priceUpTo')} {new Intl.NumberFormat('ru-RU').format(maxPrice)}</h3>
            <input
              type="range"
              min={400000}
              max={1300000}
              step={10000}
              value={maxPrice}
              onChange={(e) => setMaxPrice(Number(e.target.value))}
              onMouseUp={() => setSingle('maxPrice', maxPrice === 1300000 ? '' : String(maxPrice))}
              onTouchEnd={() => setSingle('maxPrice', maxPrice === 1300000 ? '' : String(maxPrice))}
              className="w-full accent-[var(--gold)]"
            />
          </div>
        </aside>

        {/* Results */}
        <div>
          <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
            <p className="text-sm text-[var(--muted)]">{t('catalog.found')}: {looks.length}</p>
            <select
              className="field max-w-xs"
              value={filters.sort}
              onChange={(e) => setSingle('sort', e.target.value)}
            >
              {SORTS.map((s) => (
                <option key={s} value={s}>{sortLabel[s]}</option>
              ))}
            </select>
          </div>

          {loading ? (
            <p className="py-20 text-center text-[var(--muted)]">{t('common.loading')}</p>
          ) : looks.length === 0 ? (
            <div className="card py-20 text-center">
              <p className="font-display text-2xl">{t('catalog.nothing')}</p>
              <p className="mt-2 text-sm text-[var(--muted)]">{t('catalog.nothingHint')}</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-5 xl:grid-cols-3">
              {looks.map((l) => (
                <LookCard key={l.id} look={l} />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function FilterGroup({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <h3 className="label">{title}</h3>
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>
  );
}

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      className={`border px-3 py-1.5 text-xs uppercase tracking-wider transition-colors ${
        active
          ? 'border-[var(--gold)] bg-[var(--gold)] text-black'
          : 'border-[var(--line)] text-[var(--muted)] hover:border-[var(--gold)] hover:text-[var(--gold)]'
      }`}
    >
      {children}
    </button>
  );
}
