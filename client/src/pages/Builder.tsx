import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import type { Look } from '../types';
import { api } from '../api';
import { useStore } from '../store';
import { useT, useMoney, type TFunc } from '../i18n';
import { IconClose, IconPlus, IconBag, IconSparkle, IconCheck } from '../components/icons';

const SLOT_ORDER = ['head', 'outer', 'top', 'bottom', 'shoes', 'accessory'];
const NEUTRALS = ['black', 'white', 'gray'];

export default function Builder() {
  const t = useT();
  const money = useMoney();
  const outfit = useStore((s) => s.outfit);
  const setOutfitSlot = useStore((s) => s.setOutfitSlot);
  const clearOutfit = useStore((s) => s.clearOutfit);
  const addToCart = useStore((s) => s.addToCart);

  const [items, setItems] = useState<Look[]>([]);
  const [slotFilter, setSlotFilter] = useState<string>('');

  useEffect(() => {
    api.getLooks({ kind: 'item' }).then((r) => setItems(r.looks)).catch(() => {});
  }, []);

  const byId = useMemo(() => Object.fromEntries(items.map((i) => [i.id, i])), [items]);
  const worn = (slot: string): Look | undefined => (outfit[slot] ? byId[outfit[slot]] : undefined);
  const selected = useMemo(
    () => SLOT_ORDER.map((slot) => ({ slot, item: worn(slot) })),
    [outfit, byId]
  );

  const chosen = selected.map((s) => s.item).filter(Boolean) as Look[];
  const total = chosen.reduce((sum, i) => sum + i.price, 0);
  const visibleItems = slotFilter ? items.filter((i) => i.slot === slotFilter) : items;
  const tips = useMemo(() => buildTips(selected, t), [selected, t]);

  const pick = (item: Look) => {
    if (!item.slot) return;
    setOutfitSlot(item.slot, outfit[item.slot] === item.id ? null : item.id);
  };
  const addAll = () => chosen.forEach((i) => addToCart(i, i.sizes[0]));

  return (
    <div className="container-x py-12">
      <div className="mb-8">
        <span className="eyebrow">{t('builder.eyebrow')}</span>
        <h1 className="mt-2 font-display text-4xl md:text-5xl">{t('builder.title')}</h1>
        <p className="mt-3 max-w-2xl text-sm text-[var(--muted)]">{t('builder.subtitle')}</p>
      </div>

      <div className="grid gap-10 lg:grid-cols-[340px_1fr]">
        {/* Mannequin preview */}
        <aside className="lg:sticky lg:top-24 lg:self-start">
          <div className="card overflow-hidden">
            <div className="border-b border-[var(--line)] px-4 py-3 text-center text-xs uppercase tracking-widest text-[var(--gold)]">
              {t('builder.preview')}
            </div>

            <div className="bg-gradient-to-b from-[#17150f] to-[#0d0c0a] p-3">
              <LookBoard selected={selected} onRemove={(slot) => setOutfitSlot(slot, null)} t={t} money={money} />
            </div>

            {/* totals + actions */}
            <div className="border-t border-[var(--line)] p-4">
              <div className="mb-3 flex items-center justify-between">
                <span className="text-xs uppercase tracking-widest text-[var(--muted)]">
                  {chosen.length} {t('builder.itemsCount')}
                </span>
                {chosen.length > 0 && (
                  <button className="flex items-center gap-1 text-xs text-[var(--muted)] hover:text-[var(--crimson)]" onClick={clearOutfit}>
                    <IconClose width={13} height={13} /> {t('builder.clear')}
                  </button>
                )}
              </div>
              <div className="flex items-baseline justify-between">
                <span className="text-sm uppercase tracking-widest">{t('builder.total')}</span>
                <span className="font-display text-2xl text-[var(--gold)]">{money(total)}</span>
              </div>
              <button className="btn btn-gold mt-4 w-full" disabled={chosen.length === 0} onClick={addAll}>
                <IconBag width={18} height={18} /> {t('builder.addAll')}
              </button>
            </div>
          </div>

          {/* Tips */}
          <div className="card mt-5 p-5">
            <h3 className="mb-3 flex items-center gap-2 text-sm uppercase tracking-widest text-[var(--gold)]">
              <IconSparkle width={16} height={16} /> {t('builder.tipTitle')}
            </h3>
            <ul className="space-y-2">
              {tips.map((tip, i) => (
                <li key={i} className="flex gap-2 text-sm text-[var(--muted)]">
                  <span className="mt-0.5 shrink-0 text-[var(--gold)]"><IconCheck width={14} height={14} /></span>
                  {tip}
                </li>
              ))}
            </ul>
          </div>
        </aside>

        {/* Picker */}
        <div>
          <div className="mb-5 flex flex-wrap items-center gap-2">
            <span className="mr-2 text-sm uppercase tracking-widest text-[var(--off-white)]">{t('builder.pickerTitle')}</span>
            <Chip active={slotFilter === ''} onClick={() => setSlotFilter('')}>{t('builder.allSlots')}</Chip>
            {SLOT_ORDER.map((s) => (
              <Chip key={s} active={slotFilter === s} onClick={() => setSlotFilter(s)}>{t(`slot.${s}`)}</Chip>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
            {visibleItems.map((item) => {
              const isOn = item.slot ? outfit[item.slot] === item.id : false;
              return (
                <button
                  key={item.id}
                  onClick={() => pick(item)}
                  className={`card group relative overflow-hidden text-left transition-transform hover:-translate-y-1 ${
                    isOn ? 'ring-2 ring-[var(--accent)]' : ''
                  }`}
                >
                  <div className="aspect-[4/5] overflow-hidden bg-[#0f0e0c]">
                    <img src={item.images[0]} alt={item.name} loading="lazy" className="h-full w-full object-cover" />
                  </div>
                  <span className="absolute left-2 top-2 bg-black/60 px-2 py-0.5 text-[10px] uppercase tracking-wider text-[var(--gold)] backdrop-blur">
                    {t(`slot.${item.slot}`)}
                  </span>
                  <span
                    className={`absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full text-black transition-colors ${
                      isOn ? 'bg-[var(--gold)]' : 'bg-white/80 group-hover:bg-[var(--gold)]'
                    }`}
                  >
                    {isOn ? <IconCheck width={15} height={15} /> : <IconPlus width={15} height={15} />}
                  </span>
                  <div className="p-3">
                    <p className="truncate text-sm">{item.name}</p>
                    <p className="font-display text-[var(--gold)]">{money(item.price)}</p>
                  </div>
                </button>
              );
            })}
          </div>

          {visibleItems.length === 0 && (
            <p className="py-16 text-center text-[var(--muted)]">{t('common.loading')}</p>
          )}

          <p className="mt-8 text-center text-xs text-[var(--muted)]">
            {t('nav.catalog')}: <Link to="/catalog?kind=item" className="text-[var(--gold)] hover:underline">{t('catalog.tabItems')}</Link>
          </p>
        </div>
      </div>
    </div>
  );
}

// Display priority for the board (head-to-toe editorial order).
const BOARD_ORDER = ['outer', 'top', 'bottom', 'shoes', 'head', 'accessory'];

/**
 * "Shop the Look" board: the chosen items shown as clean editorial cards
 * (full photos, labels, prices) — the first item is a hero, the rest a 2-col grid.
 */
function LookBoard({
  selected, onRemove, t, money,
}: {
  selected: { slot: string; item?: Look }[];
  onRemove: (s: string) => void;
  t: TFunc;
  money: (n: number) => string;
}) {
  const map = Object.fromEntries(selected.map((s) => [s.slot, s.item]));
  const chosen = BOARD_ORDER.map((slot) => ({ slot, item: map[slot] })).filter((x) => x.item) as {
    slot: string; item: Look;
  }[];

  if (chosen.length === 0) {
    return (
      <div className="flex min-h-[280px] flex-col items-center justify-center border border-dashed border-[var(--line)] p-8 text-center">
        <IconSparkle className="mb-3 text-[var(--gold)]" width={28} height={28} />
        <p className="text-sm text-[var(--muted)]">{t('builder.emptyBoard')}</p>
      </div>
    );
  }

  const [hero, ...rest] = chosen;

  const Card = ({ slot, item, hero: isHero }: { slot: string; item: Look; hero?: boolean }) => (
    <div className={`group relative overflow-hidden border border-[var(--line)] ${isHero ? 'col-span-2' : ''}`}>
      <div className={isHero ? 'aspect-[4/3]' : 'aspect-[3/4]'}>
        <img src={item.images[0]} alt={item.name} className="h-full w-full object-cover" />
      </div>
      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/40 to-transparent px-3 pb-2.5 pt-8">
        <p className="text-[9px] uppercase tracking-widest text-[var(--gold)]">{t(`slot.${slot}`)}</p>
        <div className="flex items-end justify-between gap-2">
          <p className="min-w-0 truncate text-sm">{item.name}</p>
          <span className="shrink-0 text-xs text-[var(--gold)]">{money(item.price)}</span>
        </div>
      </div>
      <button
        onClick={() => onRemove(slot)}
        aria-label={t('builder.remove')}
        className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full bg-black/60 text-white opacity-0 transition-opacity hover:bg-[var(--crimson)] group-hover:opacity-100"
      >
        <IconClose width={14} height={14} />
      </button>
    </div>
  );

  return (
    <div className="grid grid-cols-2 gap-2.5">
      <Card slot={hero.slot} item={hero.item} hero />
      {rest.map(({ slot, item }) => (
        <Card key={slot} slot={slot} item={item} />
      ))}
    </div>
  );
}

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      className={`border px-3 py-1.5 text-xs uppercase tracking-wider transition-colors ${
        active
          ? 'border-[var(--accent)] bg-[var(--accent)] text-white'
          : 'border-[var(--line)] text-[var(--muted)] hover:border-[var(--accent)] hover:text-[var(--accent)]'
      }`}
    >
      {children}
    </button>
  );
}

// Rule-based styling hints based on the current selection.
function buildTips(selected: { slot: string; item?: Look }[], t: TFunc): string[] {
  const map: Record<string, Look | undefined> = {};
  selected.forEach((s) => (map[s.slot] = s.item));
  const tips: string[] = [t('builder.tipBase')];

  const shoes = map.shoes;
  const belt = map.accessory;
  if (shoes && belt && shoes.colors[0] !== belt.colors[0]) tips.push(t('builder.tipShoesBelt'));

  const top = map.top;
  const bottom = map.bottom;
  if (top && bottom) {
    const topBright = !NEUTRALS.includes(top.colors[0]);
    const bottomBright = !NEUTRALS.includes(bottom.colors[0]);
    if (topBright && bottomBright) tips.push(t('builder.tipNeutral'));
  }

  if ((top || bottom) && !shoes) tips.push(t('builder.tipShoes'));
  if (top && bottom && shoes && !map.outer) tips.push(t('builder.tipLayers'));

  return tips.slice(0, 3);
}
