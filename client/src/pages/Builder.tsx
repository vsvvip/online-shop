import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import type { Look } from '../types';
import { api } from '../api';
import { useStore } from '../store';
import { useT, useMoney } from '../i18n';
import { IconClose, IconPlus, IconBag, IconSparkle, IconCheck } from '../components/icons';

// Visual order of slots on the board (head at top → accessory at bottom).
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
  const selected = useMemo(
    () => SLOT_ORDER.map((slot) => ({ slot, item: outfit[slot] ? byId[outfit[slot]] : undefined })),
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

  const addAll = () => {
    chosen.forEach((i) => addToCart(i, i.sizes[0]));
  };

  return (
    <div className="container-x py-12">
      <div className="mb-8">
        <span className="eyebrow">{t('builder.eyebrow')}</span>
        <h1 className="mt-2 font-display text-4xl md:text-5xl">{t('builder.title')}</h1>
        <p className="mt-3 max-w-2xl text-sm text-[var(--muted)]">{t('builder.subtitle')}</p>
      </div>

      <div className="grid gap-10 lg:grid-cols-[360px_1fr]">
        {/* Board */}
        <aside className="lg:sticky lg:top-24 lg:self-start">
          <div className="card p-4">
            <div className="space-y-3">
              {selected.map(({ slot, item }) => (
                <SlotRow
                  key={slot}
                  item={item}
                  label={t(`slot.${slot}`)}
                  emptyLabel={t('builder.empty')}
                  money={money}
                  onRemove={() => setOutfitSlot(slot, null)}
                  removeLabel={t('builder.remove')}
                />
              ))}
            </div>

            <div className="mt-5 flex items-center justify-between border-t border-[var(--line)] pt-4">
              <span className="text-xs uppercase tracking-widest text-[var(--muted)]">
                {chosen.length} {t('builder.itemsCount')}
              </span>
              {chosen.length > 0 && (
                <button className="flex items-center gap-1 text-xs text-[var(--muted)] hover:text-[var(--crimson)]" onClick={clearOutfit}>
                  <IconClose width={13} height={13} /> {t('builder.clear')}
                </button>
              )}
            </div>

            <div className="mt-4 flex items-baseline justify-between">
              <span className="text-sm uppercase tracking-widest">{t('builder.total')}</span>
              <span className="font-display text-2xl text-[var(--gold)]">{money(total)}</span>
            </div>

            <button className="btn btn-gold mt-4 w-full" disabled={chosen.length === 0} onClick={addAll}>
              <IconBag width={18} height={18} /> {t('builder.addAll')}
            </button>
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
                    isOn ? 'ring-2 ring-[var(--gold)]' : ''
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

function SlotRow({
  item, label, emptyLabel, money, onRemove, removeLabel,
}: {
  item?: Look; label: string; emptyLabel: string;
  money: (n: number) => string; onRemove: () => void; removeLabel: string;
}) {
  return (
    <div className="flex items-center gap-3">
      <div className="flex h-20 w-16 shrink-0 items-center justify-center overflow-hidden border border-[var(--line)] bg-[#0f0e0c]">
        {item ? (
          <img src={item.images[0]} alt={item.name} className="h-full w-full object-cover" />
        ) : (
          <span className="px-1 text-center text-[9px] uppercase tracking-wider text-[var(--muted)]">{label}</span>
        )}
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-[10px] uppercase tracking-widest text-[var(--muted)]">{label}</p>
        {item ? (
          <>
            <p className="truncate text-sm">{item.name}</p>
            <p className="text-sm text-[var(--gold)]">{money(item.price)}</p>
          </>
        ) : (
          <p className="text-sm text-[var(--muted)]/60">{emptyLabel}</p>
        )}
      </div>
      {item && (
        <button className="text-[var(--muted)] hover:text-[var(--crimson)]" onClick={onRemove} aria-label={removeLabel}>
          <IconClose width={16} height={16} />
        </button>
      )}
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

// Rule-based styling hints based on the current selection.
function buildTips(selected: { slot: string; item?: Look }[], t: (k: string) => string): string[] {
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
