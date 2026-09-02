// JOJO Looks — prototype REST API.
// Plain Express, in-memory data. No real DB / payments — this is a prototype.
// Before production: swap the in-memory stores for a real DB, integrate
// Яндекс.Касса on the /payment endpoints, and add real auth + email.

import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import multer from 'multer';
import sharp from 'sharp';
import { looks as seedLooks, reviews } from './data/looks.js';
import { getAllProducts, replaceAllProducts, getAllOrders, saveOrder, getAllUsers, saveUser, getAllReferrals, saveReferral, deleteReferral, getSetting, setSetting, getAllStaff, saveStaff, deleteStaff, getAllReviews, saveReview, deleteReview, getAllSupport, saveSupport, deleteSupport, getAllWaitlist, saveWaitlist, deleteWaitlist } from './db.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = process.env.PORT || 4000;
// Simple admin key for the store dashboard (prototype only — set ADMIN_KEY in prod).
const ADMIN_KEY = process.env.ADMIN_KEY || 'jojo-admin';

// Behind a reverse proxy (Caddy/nginx/hosting) — trust it so req.protocol/host
// reflect the real https:// address (used to build uploaded-photo URLs).
app.set('trust proxy', 1);
app.use(cors());
app.use(express.json({ limit: '2mb' }));

// --- Catalog store (persisted in SQLite so admin edits survive restart) ---
const CATALOG_FILE = path.join(__dirname, 'data', 'catalog.json');
let catalog = getAllProducts();
// Seed demo data ONLY on the very first run. Once initialized, an empty catalog
// stays empty (so deleting all products in admin doesn't bring demo items back).
if (!catalog.length && !getSetting('catalog_initialized')) {
  // First run on the DB: migrate existing catalog.json if present, else seed mock data.
  try {
    const fromFile = JSON.parse(fs.readFileSync(CATALOG_FILE, 'utf8'));
    catalog = Array.isArray(fromFile) && fromFile.length ? fromFile : JSON.parse(JSON.stringify(seedLooks));
  } catch {
    catalog = JSON.parse(JSON.stringify(seedLooks));
  }
}
function saveCatalog() {
  try {
    replaceAllProducts(catalog);
  } catch (e) {
    console.error('Не удалось сохранить каталог:', e.message);
  }
}

// Per-size stock: every product must carry a { size: qty } map. Legacy products
// only had a single total `stock` — split it across the sizes as evenly as
// possible (remainder goes to the first sizes).
function normStockBySize(l) {
  const sizes = Array.isArray(l.sizes) && l.sizes.length ? l.sizes : ['ONE'];
  const src = l.stockBySize && typeof l.stockBySize === 'object' ? l.stockBySize : null;
  const map = {};
  if (src) {
    for (const s of sizes) map[s] = Math.max(0, Math.floor(Number(src[s]) || 0));
  } else {
    const total = Math.max(0, Math.floor(Number(l.stock) || 0));
    const base = Math.floor(total / sizes.length);
    let rem = total - base * sizes.length;
    for (const s of sizes) map[s] = base + (rem-- > 0 ? 1 : 0);
  }
  return map;
}
const sumStock = (map) => Object.values(map || {}).reduce((a, b) => a + (Number(b) || 0), 0);

// --- Per-(colour × size) stock -------------------------------------------------
// The shop tracks stock for every colour/size combination. Products without any
// colour use a single implicit variant keyed 'default', so the whole thing
// degrades to size-only stock (that's how "looks" and colourless items behave).
const VARIANT_NONE = 'default';
function variantColors(l) {
  const cs = Array.isArray(l.colors) ? l.colors.filter(Boolean) : [];
  return cs.length ? cs : [VARIANT_NONE];
}
function sizesOf(l) {
  return Array.isArray(l.sizes) && l.sizes.length ? l.sizes : ['ONE'];
}
// Build a clean { colour: { size: qty } } matrix for a product. When no explicit
// matrix is stored, back-fill from the legacy per-size map (all onto the first
// colour, so nothing is lost) — the admin then splits it across colours.
function normStockByVariant(l) {
  const sizes = sizesOf(l);
  const colors = variantColors(l);
  const src = l.stockByVariant && typeof l.stockByVariant === 'object' ? l.stockByVariant : null;
  const out = {};
  if (src) {
    colors.forEach((c) => {
      const row = src[c] && typeof src[c] === 'object' ? src[c] : {};
      out[c] = {};
      for (const s of sizes) out[c][s] = Math.max(0, Math.floor(Number(row[s]) || 0));
    });
  } else {
    const bySize = normStockBySize(l); // legacy size-only (or flat total split by size)
    colors.forEach((c, ci) => {
      out[c] = {};
      for (const s of sizes) out[c][s] = ci === 0 ? bySize[s] || 0 : 0;
    });
  }
  return out;
}
// Collapse the matrix down to a { size: qty } map (summed across colours).
function variantToBySize(matrix, sizes) {
  const map = {};
  for (const s of sizes) map[s] = 0;
  for (const c of Object.keys(matrix || {})) {
    for (const s of Object.keys(matrix[c] || {})) map[s] = (map[s] || 0) + (Number(matrix[c][s]) || 0);
  }
  return map;
}
const sumVariant = (matrix) => Object.values(matrix || {}).reduce((a, row) => a + sumStock(row), 0);
// Colour names for order messages / stock errors (English key → Russian label).
const COLOR_RU = { black: 'Чёрный', white: 'Белый', gray: 'Серый', blue: 'Синий', beige: 'Бежевый', green: 'Зелёный', brown: 'Коричневый' };
// Which matrix column an order/cart item touches (falls back to the first colour).
function variantColorKey(prod, itemColor) {
  const colors = variantColors(prod);
  return itemColor && colors.includes(itemColor) ? itemColor : colors[0];
}

// Adjust per-(colour × size) stock for all items of an order. sign +1 = вернуть
// на склад (отмена заказа), sign -1 = снова списать (снятие отмены).
function applyOrderStock(order, sign) {
  for (const it of order.items || []) {
    const prod = catalog.find((l) => l.id === it.lookId);
    if (!prod) continue;
    const sizes = sizesOf(prod);
    prod.stockByVariant = normStockByVariant(prod);
    const ck = variantColorKey(prod, it.color);
    if (!prod.stockByVariant[ck] || prod.stockByVariant[ck][it.size] === undefined) continue; // такого варианта уже нет
    prod.stockByVariant[ck][it.size] = Math.max(0, (prod.stockByVariant[ck][it.size] || 0) + (it.quantity || 1) * sign);
    prod.stockBySize = variantToBySize(prod.stockByVariant, sizes);
    prod.stock = sumVariant(prod.stockByVariant);
  }
}

// Migrate legacy single category/season → arrays (categories/seasons),
// and backfill per-size stock.
for (const p of catalog) {
  if (!Array.isArray(p.categories)) p.categories = p.category ? [p.category] : [];
  if (!Array.isArray(p.seasons)) p.seasons = p.season ? [p.season] : [];
  p.category = p.categories[0] || p.category || 'casual';
  p.season = p.seasons[0] || p.season || 'all';
  p.stockByVariant = normStockByVariant(p);
  p.stockBySize = variantToBySize(p.stockByVariant, sizesOf(p));
  p.stock = sumVariant(p.stockByVariant);
}
saveCatalog();
// Mark the DB as initialized so we never auto-seed demo data again.
setSetting('catalog_initialized', '1');

// --- Uploaded product photos (stored on disk, served from /uploads) ---
const UPLOADS_DIR = path.join(__dirname, 'uploads');
fs.mkdirSync(UPLOADS_DIR, { recursive: true });
const ALLOWED_IMG = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif', 'image/bmp'];
// Keep uploads in memory so we can shrink + convert them before writing to disk.
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 12 * 1024 * 1024, files: 8 }, // up to 12 MB per source file, 8 files
  fileFilter: (_req, file, cb) => cb(null, ALLOWED_IMG.includes(file.mimetype)),
});

// Resize (cap width) and re-encode an uploaded image to WebP, then save it to
// /uploads. Big phone photos (~3–6 MB JPEG) become ~100–300 KB WebP — the main
// bandwidth lever for the shop. Falls back to the original bytes if sharp fails,
// so an upload never breaks on an odd file.
async function saveProcessedImage(file, { maxW = 1400, quality = 80 } = {}) {
  const stamp = `${Date.now()}-${crypto.randomBytes(4).toString('hex')}`;
  try {
    const animated = file.mimetype === 'image/gif';
    let img = sharp(file.buffer, animated ? { animated: true } : {}).rotate(); // honour EXIF orientation
    const meta = await img.metadata();
    if (meta.width && meta.width > maxW) img = img.resize({ width: maxW, withoutEnlargement: true });
    const name = `${stamp}.webp`;
    await img.webp({ quality }).toFile(path.join(UPLOADS_DIR, name));
    return name;
  } catch {
    const ext = (path.extname(file.originalname) || '.jpg').toLowerCase();
    const name = `${stamp}${ext}`;
    fs.writeFileSync(path.join(UPLOADS_DIR, name), file.buffer);
    return name;
  }
}

// --- Stores (loaded from SQLite; every change is written back) ---
const orders = new Map(getAllOrders().map((o) => [o.id, o])); // id -> order
const users = new Map(getAllUsers().map((u) => [u.phone || u.email, u])); // phone -> user (demo auth)
const referrals = new Map(getAllReferrals().map((r) => [r.code, r])); // code -> blogger referral
const reviewsStore = new Map(getAllReviews().map((r) => [r.id, r])); // id -> product review
const supportStore = new Map(getAllSupport().map((t) => [t.id, t])); // id -> support ticket
const waitlistStore = new Map(getAllWaitlist().map((w) => [w.id, w])); // id -> «сообщить о поступлении»

// One-time fix: return stock for orders cancelled before restock logic existed.
{
  let changed = false;
  for (const order of orders.values()) {
    if (order.status === 'cancelled' && !order.restocked) {
      applyOrderStock(order, +1);
      order.restocked = true;
      saveOrder(order);
      changed = true;
    }
  }
  if (changed) saveCatalog();
}

// --- Loyalty program: auto-discounts for returning registered customers ---
const LOYALTY_TIERS = [
  { level: 1, minOrders: 1, percent: 2 },
  { level: 2, minOrders: 3, percent: 4 },
  { level: 3, minOrders: 7, percent: 8, minMonths: 3 },
];
const DAY = 24 * 60 * 60 * 1000;

// A "completed" order counts toward loyalty: actually paid or delivered (not cancelled).
function completedOrdersOf(phone) {
  if (!phone) return [];
  return [...orders.values()].filter(
    (o) => o.userPhone === phone && ((o.payment && o.payment.status === 'paid') || o.status === 'delivered')
  );
}

function loyaltyInfo(phone) {
  const done = completedOrdersOf(phone);
  const count = done.length;
  if (!count) return { level: 0, percent: 0, count: 0, baseLevel: 0, ordersToNext: 1, nextPercent: 2, daysInactive: 0 };
  const times = done.map((o) => Date.parse(o.createdAt || '')).filter((t) => !Number.isNaN(t)).sort((a, b) => a - b);
  const now = Date.now();
  const monthsSinceFirst = times.length ? (now - times[0]) / (30 * DAY) : 0;
  const daysInactive = times.length ? (now - times[times.length - 1]) / DAY : 0;

  // Base level earned by order count (level 3 also needs ~3 months of history).
  let base = 0;
  for (const t of LOYALTY_TIERS) {
    if (count >= t.minOrders && (!t.minMonths || monthsSinceFirst >= t.minMonths)) base = t.level;
  }
  // Retention: each full month without an order drops one level (restored on next order).
  const level = Math.max(0, base - Math.floor(daysInactive / 30));
  const percent = level ? LOYALTY_TIERS[level - 1].percent : 0;
  const next = LOYALTY_TIERS.find((t) => t.level === base + 1);
  return {
    level,
    percent,
    count,
    baseLevel: base,
    ordersToNext: next ? Math.max(0, next.minOrders - count) : 0,
    nextPercent: next ? next.percent : null,
    daysInactive: Math.floor(daysInactive),
  };
}

function loyaltyDiscount(email, subtotal) {
  const info = loyaltyInfo(email);
  if (!info.percent) return null;
  return { level: info.level, percent: info.percent, amount: Math.round((subtotal * info.percent) / 100) };
}

// Demo promo codes
const PROMOS = {
  JOJO10: { type: 'percent', value: 10, label: '-10%' },
  FREESHIP: { type: 'freeship', value: 0, label: 'Бесплатная доставка' },
  SALOM50: { type: 'fixed', value: 50000, label: '-50 000 сум' },
};

// Delivery options for Uzbekistan. Prices in so'm (UZS).
// Keys must match SHIPPING_OPTIONS on the client.
const SHIPPING = {
  standart: { label: 'Доставка по Ташкенту', days: '2-4 дня', price: 20000 },
  yandex: { label: 'Яндекс', days: 'в тот же день', price: 0 },
  pochta: { label: 'Uzbekiston Post', days: '3-6 дней', price: 0 },
};

const FREE_SHIPPING_THRESHOLD = 500000;

// Card-transfer details shown to the buyer (set real ones via env in production).
const PAYMENT_CARD = {
  number: process.env.CARD_NUMBER || '8600 0000 0000 0000',
  holder: process.env.CARD_HOLDER || 'JOJO STORE',
  bank: process.env.CARD_BANK || 'Uzcard / Humo',
};

// Telegram order notifications (optional — set TELEGRAM_BOT_TOKEN + TELEGRAM_CHAT_ID in .env).
const TELEGRAM_BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN || '';
const TELEGRAM_CHAT_ID = process.env.TELEGRAM_CHAT_ID || '';
function notifyTelegram(text) {
  if (!TELEGRAM_BOT_TOKEN || !TELEGRAM_CHAT_ID) return;
  fetch(`https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chat_id: TELEGRAM_CHAT_ID, text, parse_mode: 'HTML', disable_web_page_preview: false }),
  }).catch((e) => console.error('Telegram:', e.message));
}

// «Сообщить о поступлении»: когда у товара снова появился остаток по варианту,
// который кто-то ждал, помечаем заявки выполненными и шлём владельцу в Telegram
// список ожидающих (сгруппированный по цвету/размеру), чтобы он мог связаться.
function notifyWaitlistForProduct(prod) {
  if (!prod) return;
  const variant = normStockByVariant(prod);
  const grouped = {}; // «цвет|размер» -> { size, color, phones[] }
  for (const w of waitlistStore.values()) {
    if (w.lookId !== prod.id || w.status !== 'waiting') continue;
    const ck = variantColorKey(prod, w.color);
    if ((variant[ck]?.[w.size] ?? 0) <= 0) continue;
    w.status = 'available';
    w.availableAt = new Date().toISOString().slice(0, 10);
    saveWaitlist(w);
    const key = (w.color || '') + '|' + w.size;
    (grouped[key] || (grouped[key] = { size: w.size, color: w.color, phones: [] })).phones.push(w.phone);
  }
  for (const g of Object.values(grouped)) {
    const parts = [g.color ? COLOR_RU[g.color] || g.color : '', g.size ? 'размер ' + g.size : ''].filter(Boolean).join(', ');
    notifyTelegram(`✅ <b>Снова в наличии</b>: ${prod.name}${parts ? ' (' + parts + ')' : ''}\nЖдут (${g.phones.length}): ${g.phones.join(', ')}`);
  }
}

// --- Password hashing (scrypt, built-in crypto — no plaintext stored) ---
function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(String(password), salt, 64).toString('hex');
  return `${salt}:${hash}`;
}
function verifyPassword(password, stored) {
  if (!stored || !stored.includes(':')) return false;
  const [salt, hash] = stored.split(':');
  const test = crypto.scryptSync(String(password), salt, 64).toString('hex');
  const a = Buffer.from(hash, 'hex');
  const b = Buffer.from(test, 'hex');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
const newToken = () => 'tok_' + crypto.randomBytes(24).toString('hex');

// Normalize any phone to canonical +998XXXXXXXXX, so "931093864" and
// "+998 93 109 38 64" are treated as the same account.
function normalizePhone(v) {
  if (!v) return null;
  const digits = String(v).replace(/\D/g, '');
  if (!digits) return null;
  return '+998' + (digits.length > 9 ? digits.slice(-9) : digits);
}

// --- Helpers ---
const publicLook = (l) => {
  const stockByVariant = normStockByVariant(l);
  const stockBySize = variantToBySize(stockByVariant, sizesOf(l));
  const stock = sumVariant(stockByVariant);
  return { ...l, stockByVariant, stockBySize, stock, inStock: stock > 0 };
};

function computeTotals(items, shippingMethod = 'standart', opts = {}) {
  const { code = null, userPhone = null } = opts;
  const subtotal = items.reduce((sum, it) => sum + it.price * it.quantity, 0);
  const ship = SHIPPING[shippingMethod] || SHIPPING.standart;

  // One field accepts both a blogger referral code and a promo code — figure out
  // which it is, gather every applicable discount, then apply the best one.
  const CODE = code ? String(code).trim().toUpperCase() : null;
  const user = userPhone ? users.get(userPhone) : null;
  const candidates = [];

  // Referral (one-time, registered users only)
  const ref = CODE ? referrals.get(CODE) : null;
  if (ref && ref.active && user && !user.referralUsed) {
    candidates.push({
      type: 'referral',
      code: ref.code,
      discount: Math.round((subtotal * ref.discountPercent) / 100),
      freeship: false,
      label: `−${ref.discountPercent}% · ${ref.blogger}`,
      commission: { code: ref.code, amount: Math.round((subtotal * ref.commissionPercent) / 100) },
    });
  }
  // Promo code
  const promo = CODE ? PROMOS[CODE] : null;
  if (promo) {
    let d = 0;
    let fs = false;
    if (promo.type === 'percent') d = Math.round((subtotal * promo.value) / 100);
    else if (promo.type === 'fixed') d = Math.min(promo.value, subtotal);
    else if (promo.type === 'freeship') fs = true;
    candidates.push({ type: 'promo', code: CODE, discount: d, freeship: fs, label: promo.label });
  }
  // Loyalty (automatic for logged-in returning customers)
  const loy = loyaltyDiscount(userPhone, subtotal);
  if (loy && loy.amount > 0) {
    candidates.push({ type: 'loyalty', level: loy.level, discount: loy.amount, freeship: false, label: `−${loy.percent}% · уровень ${loy.level}` });
  }

  // Best by real value (free shipping valued at the shipping cost). One discount per order.
  let best = null;
  let bestVal = -1;
  for (const c of candidates) {
    const v = c.discount + (c.freeship ? ship.price : 0);
    if (v > bestVal) { bestVal = v; best = c; }
  }

  const discount = best ? best.discount : 0;
  let shipping = ship.price;
  if ((best && best.freeship) || subtotal - discount >= FREE_SHIPPING_THRESHOLD) shipping = 0;
  const total = Math.max(0, subtotal - discount) + shipping;

  return {
    subtotal,
    discount,
    shipping,
    total,
    applied: best ? { type: best.type, code: best.code, level: best.level, label: best.label } : null,
    commission: best && best.type === 'referral' ? best.commission : null,
    promo: best && best.type === 'promo' ? { code: best.code, ...PROMOS[best.code] } : null,
  };
}

// --- Catalog ---
app.get('/api/looks', (req, res) => {
  const { kind, category, season, size, color, minPrice, maxPrice, sort, q, inStock } = req.query;
  let result = catalog.map(publicLook);

  // Real price bounds over the WHOLE catalog — the shop's slider adapts to them
  // instead of guessing a hard-coded range.
  const allPrices = result.map((l) => l.price).filter((p) => Number.isFinite(p));
  const priceRange = allPrices.length
    ? { min: Math.floor(Math.min(...allPrices)), max: Math.ceil(Math.max(...allPrices)) }
    : { min: 0, max: 0 };

  if (kind === 'look' || kind === 'item') result = result.filter((l) => l.kind === kind);

  const csv = (v) => (v ? String(v).split(',').map((s) => s.trim().toLowerCase()) : null);
  const cats = csv(category);
  const seasons = csv(season);
  const sizes = csv(size);
  const colors = csv(color);

  if (cats) result = result.filter((l) => (l.categories || [l.category]).some((c) => cats.includes(c)));
  if (seasons) result = result.filter((l) => (l.seasons || [l.season]).some((s) => seasons.includes(s)));
  if (sizes) result = result.filter((l) => l.sizes.some((s) => sizes.includes(s.toLowerCase())));
  if (colors) result = result.filter((l) => l.colors.some((c) => colors.includes(c)));
  if (minPrice) result = result.filter((l) => l.price >= Number(minPrice));
  if (maxPrice) result = result.filter((l) => l.price <= Number(maxPrice));
  if (inStock === '1' || inStock === 'true') result = result.filter((l) => l.inStock);
  if (q && String(q).trim().length >= 2) {
    const term = String(q).toLowerCase().trim();
    const has = (s) => typeof s === 'string' && s.toLowerCase().includes(term);
    result = result.filter(
      (l) =>
        has(l.name) ||
        (l.tags || []).some((t) => String(t).toLowerCase().includes(term)) ||
        has(l.description?.ru) || has(l.description?.uz)
    );
  }

  switch (sort) {
    case 'price-asc': result.sort((a, b) => a.price - b.price); break;
    case 'price-desc': result.sort((a, b) => b.price - a.price); break;
    case 'new': result.sort((a, b) => b.createdAt.localeCompare(a.createdAt)); break;
    case 'rating': result.sort((a, b) => b.rating - a.rating); break;
    case 'popular':
    default: result.sort((a, b) => b.popularity - a.popularity); break;
  }

  res.json({ count: result.length, looks: result, priceRange });
});

app.get('/api/looks/featured', (_req, res) => {
  const featured = catalog
    .filter((l) => l.kind === 'look')
    .sort((a, b) => b.popularity - a.popularity)
    .slice(0, 4)
    .map(publicLook);
  res.json({ looks: featured });
});

app.get('/api/looks/:id', (req, res) => {
  const look = catalog.find((l) => l.id === req.params.id);
  if (!look) return res.status(404).json({ error: 'Лук не найден' });
  const approved = [...reviewsStore.values()]
    .filter((r) => r.lookId === look.id && r.status === 'approved')
    .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
  const count = approved.length;
  const rating = count ? Math.round((approved.reduce((s, r) => s + (r.rating || 0), 0) / count) * 10) / 10 : (look.rating || 0);
  res.json({ look: { ...publicLook(look), rating, reviewsCount: count || look.reviewsCount || 0 }, reviews: approved });
});

// Customer submits a review — buyers only, up to 2 photos, goes to moderation.
app.post('/api/reviews', upload.array('photos', 2), async (req, res) => {
  const lookId = String((req.body && req.body.lookId) || '');
  const phone = normalizePhone(req.body && req.body.phone);
  const rating = Math.min(5, Math.max(1, num(req.body && req.body.rating, 0)));
  const text = String((req.body && req.body.text) || '').trim();
  if (!lookId || !phone) return res.status(400).json({ error: 'Войдите в аккаунт и выберите товар' });
  if (!rating) return res.status(400).json({ error: 'Поставьте оценку' });
  if (text.length < 3) return res.status(400).json({ error: 'Напишите отзыв (мин. 3 символа)' });
  const look = catalog.find((l) => l.id === lookId);
  if (!look) return res.status(404).json({ error: 'Товар не найден' });
  const bought = [...orders.values()].some(
    (o) =>
      normalizePhone(o.userPhone || (o.customer && o.customer.phone)) === phone &&
      o.status !== 'cancelled' &&
      (o.items || []).some((it) => it.lookId === lookId)
  );
  if (!bought) return res.status(403).json({ error: 'Отзыв может оставить только покупатель этого товара' });
  if ([...reviewsStore.values()].some((r) => r.lookId === lookId && r.phone === phone)) {
    return res.status(409).json({ error: 'Вы уже оставили отзыв на этот товар' });
  }
  const base = `${req.protocol}://${req.get('host')}`;
  const names = await Promise.all((req.files || []).slice(0, 2).map((f) => saveProcessedImage(f, { maxW: 1000, quality: 78 })));
  const photos = names.map((n) => `${base}/uploads/${n}`);
  const user = users.get(phone);
  const rev = {
    id: 'rev_' + crypto.randomInt(100000, 999999),
    lookId,
    phone,
    author: (user && user.name) || 'Покупатель',
    rating,
    text,
    photos,
    status: 'pending',
    createdAt: new Date().toISOString().slice(0, 10),
  };
  reviewsStore.set(rev.id, rev);
  saveReview(rev);
  res.status(201).json({ ok: true });
});

// Customer support message (from account) → appears in admin «Суппорт».
app.post('/api/support', (req, res) => {
  const { name, phone, text } = req.body || {};
  const msg = String(text || '').trim();
  if (msg.length < 5) return res.status(400).json({ error: 'Опишите проблему (мин. 5 символов)' });
  const t = {
    id: 'sup_' + crypto.randomInt(100000, 999999),
    name: String(name || '').trim() || 'Покупатель',
    phone: normalizePhone(phone) || String(phone || ''),
    text: msg,
    status: 'new',
    createdAt: new Date().toISOString().slice(0, 10),
  };
  supportStore.set(t.id, t);
  saveSupport(t);
  notifyTelegram(`🆘 <b>Обращение в поддержку</b>\n${t.name} · ${t.phone}\n\n${t.text}`);
  res.status(201).json({ ok: true });
});

// «Сообщить о поступлении» — покупатель оставляет телефон на распроданный вариант.
app.post('/api/notify', (req, res) => {
  const { lookId, size, color, phone } = req.body || {};
  const prod = catalog.find((l) => l.id === lookId);
  if (!prod) return res.status(404).json({ error: 'Товар не найден' });
  const tel = normalizePhone(phone);
  if (!tel) return res.status(400).json({ error: 'Укажите корректный номер телефона' });
  const sz = String(size || '').trim();
  if (!sz) return res.status(400).json({ error: 'Выберите размер' });
  const col = color ? String(color).trim() : '';

  // Не плодим дубли: одна активная заявка на телефон+товар+размер+цвет.
  const dup = [...waitlistStore.values()].some(
    (w) => w.status === 'waiting' && w.lookId === lookId && w.size === sz && (w.color || '') === col && w.phone === tel
  );
  if (dup) return res.status(200).json({ ok: true, already: true });

  const w = {
    id: 'wl_' + crypto.randomInt(100000, 999999),
    lookId,
    productName: prod.name,
    size: sz,
    color: col,
    phone: tel,
    status: 'waiting', // waiting | available
    createdAt: new Date().toISOString().slice(0, 10),
  };
  waitlistStore.set(w.id, w);
  saveWaitlist(w);
  const parts = [col ? COLOR_RU[col] || col : '', sz ? 'размер ' + sz : ''].filter(Boolean).join(', ');
  notifyTelegram(`🔔 <b>Ждут поступление</b>: ${prod.name}${parts ? ' (' + parts + ')' : ''}\nТелефон: ${tel}`);
  res.status(201).json({ ok: true });
});

// --- Cart totals (server-side calc so pricing/promos stay consistent) ---
app.post('/api/cart/summary', (req, res) => {
  const { items = [], shippingMethod, code, promoCode, referralCode, userPhone } = req.body || {};
  res.json(computeTotals(items, shippingMethod, { code: code || referralCode || promoCode, userPhone: normalizePhone(userPhone) }));
});

app.post('/api/promo/validate', (req, res) => {
  const { code } = req.body || {};
  const promo = code ? PROMOS[String(code).toUpperCase()] : null;
  if (!promo) return res.status(404).json({ valid: false, error: 'Промокод не найден' });
  res.json({ valid: true, code: String(code).toUpperCase(), ...promo });
});

// Loyalty status for the account page (level + progress).
app.get('/api/loyalty', (req, res) => {
  res.json(loyaltyInfo(normalizePhone(req.query.phone)));
});

// --- Orders ---
app.post('/api/orders', (req, res) => {
  const { items = [], customer = {}, shipping = {}, code, promoCode, referralCode, userPhone, paymentMethod } = req.body || {};
  if (!items.length) return res.status(400).json({ error: 'Корзина пуста' });
  if (!customer.name || !customer.phone) return res.status(400).json({ error: 'Заполните контактные данные' });

  // Per-(colour × size) stock: check availability for every line, then write it off.
  for (const it of items) {
    const prod = catalog.find((l) => l.id === it.lookId);
    if (!prod) return res.status(400).json({ error: `Товар не найден: ${it.name || it.lookId}` });
    const ck = variantColorKey(prod, it.color);
    const avail = normStockByVariant(prod)[ck]?.[it.size] ?? 0;
    if (avail < (it.quantity || 1)) {
      const parts = [it.color ? COLOR_RU[it.color] || it.color : '', it.size ? 'размер ' + it.size : ''].filter(Boolean).join(', ');
      return res.status(409).json({
        error: `Недостаточно на складе: ${prod.name}${parts ? ' (' + parts + ')' : ''}. Осталось: ${avail}`,
      });
    }
  }
  for (const it of items) {
    const prod = catalog.find((l) => l.id === it.lookId);
    const sizes = sizesOf(prod);
    prod.stockByVariant = normStockByVariant(prod);
    const ck = variantColorKey(prod, it.color);
    prod.stockByVariant[ck][it.size] = Math.max(0, (prod.stockByVariant[ck][it.size] || 0) - (it.quantity || 1));
    prod.stockBySize = variantToBySize(prod.stockByVariant, sizes);
    prod.stock = sumVariant(prod.stockByVariant);
  }
  saveCatalog();

  // Fixed-price / same-day delivery is Tashkent-only — force post for other cities.
  // Проверяем и выбранный город, и текст адреса (вдруг регион указан там).
  const REGION_HINTS = ['самарканд', 'бухара', 'наманган', 'андижан', 'фергана', 'ферган', 'нукус', 'карши', 'коканд', 'ургенч', 'навои', 'джизак', 'термез', 'гулистан', 'хорезм', 'сырдар', 'samarqand', 'buxoro', 'namangan', 'andijon', 'farg', 'nukus', 'qarshi', 'qoqon', 'urganch', 'navoiy', 'jizzax', 'termiz', 'guliston', 'xorazm', 'sirdaryo'];
  const addrLower = String(shipping.address || '').toLowerCase();
  const outsideTashkent = (shipping.city && shipping.city !== 'Ташкент') || REGION_HINTS.some((k) => addrLower.includes(k));
  if (outsideTashkent && (shipping.method === 'standart' || shipping.method === 'yandex')) {
    shipping.method = 'pochta';
  }

  const acct = normalizePhone(userPhone || customer.phone);
  const totals = computeTotals(items, shipping.method, { code: code || referralCode || promoCode, userPhone: acct });
  const isReferral = totals.applied && totals.applied.type === 'referral';
  const id = 'order_' + crypto.randomInt(100000, 999999);
  const order = {
    id,
    userPhone: acct,
    items,
    ...totals,
    referralCode: isReferral ? totals.applied.code : null,
    referralCommission: totals.commission ? totals.commission.amount : 0,
    status: 'processing', // processing | shipped | delivered | cancelled
    shipping: {
      method: shipping.method || 'standart',
      ...(SHIPPING[shipping.method] || SHIPPING.standart),
      trackNumber: null,
      address: shipping.address || null,
      city: shipping.city || null,
      geo: shipping.geo || null,
    },
    customer,
    payment:
      paymentMethod === 'card_transfer'
        ? { method: 'card_transfer', status: 'awaiting_transfer', paidAt: null }
        : { method: 'cash', status: 'cash_on_delivery', paidAt: null },
    createdAt: new Date().toISOString(),
  };
  orders.set(id, order);
  saveOrder(order);

  // Referral is one-time per account — mark the buyer as having used it.
  if (isReferral && acct) {
    const u = users.get(acct);
    if (u && !u.referralUsed) {
      u.referralUsed = true;
      u.referredBy = totals.applied.code;
      users.set(acct, u);
      saveUser(acct, u);
    }
  }

  // Telegram alert (if configured)
  const itemsTxt = order.items
    .map((i) => {
      const extra = [i.color ? COLOR_RU[i.color] || i.color : '', i.size ? 'разм. ' + i.size : ''].filter(Boolean).join(', ');
      return `• ${i.name}${extra ? ` (${extra})` : ''} ×${i.quantity}`;
    })
    .join('\n');
  const geoLink = order.shipping.geo ? `\n📍 https://maps.google.com/?q=${order.shipping.geo.lat},${order.shipping.geo.lng}` : '';
  notifyTelegram(
    `🛍 <b>Новый заказ ${order.id}</b>\n` +
    `${order.customer.name} · ${order.customer.phone}\n\n` +
    `${itemsTxt}\n\n` +
    `Итого: <b>${order.total.toLocaleString('ru-RU')} сум</b>\n` +
    `Оплата: ${order.payment.method === 'cash' ? 'наличные при получении' : 'перевод на карту'}\n` +
    `${[order.shipping.city, order.shipping.address].filter(Boolean).join(', ')}${geoLink}`
  );

  res.status(201).json({ order });
});

// Card-transfer details for the buyer (lite payment — no acquiring yet).
app.get('/api/payment/card', (_req, res) => res.json(PAYMENT_CARD));

app.get('/api/orders/:id', (req, res) => {
  const order = orders.get(req.params.id);
  if (!order) return res.status(404).json({ error: 'Заказ не найден' });
  res.json({ order });
});

app.get('/api/orders', (req, res) => {
  const phone = normalizePhone(req.query.phone);
  let list = [...orders.values()];
  if (phone) list = list.filter((o) => o.userPhone === phone);
  list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  res.json({ orders: list });
});

// --- Demo auth (NOT secure — prototype only) ---
app.post('/api/auth/register', (req, res) => {
  const { name, password } = req.body || {};
  const phone = normalizePhone((req.body || {}).phone);
  if (!phone || !password) return res.status(400).json({ error: 'Телефон и пароль обязательны' });
  if (users.has(phone)) return res.status(409).json({ error: 'Пользователь с таким номером уже есть' });
  const user = { id: 'user_' + crypto.randomInt(1000, 9999), name: name || 'Гость', phone };
  const record = { ...user, pass: hashPassword(password) };
  users.set(phone, record);
  saveUser(phone, record);
  res.status(201).json({ user, token: newToken() });
});

app.post('/api/auth/login', (req, res) => {
  const { password } = req.body || {};
  const phone = normalizePhone((req.body || {}).phone);
  const stored = users.get(phone);
  if (!stored) return res.status(401).json({ error: 'Пользователь не найден. Зарегистрируйтесь.' });
  if (!verifyPassword(password, stored.pass)) return res.status(401).json({ error: 'Неверный пароль' });
  const { pass, password: _legacy, ...user } = stored;
  res.json({ user, token: newToken() });
});

// --- Admin (store dashboard) ---
// Light protection: requests must send header x-admin-key === ADMIN_KEY.
// ===== Admin auth + roles (RBAC) =====
const ALL_PERMS = ['dashboard', 'products', 'orders', 'support', 'referrals', 'roles'];
const ownerLogin = () => getSetting('admin_login') || process.env.ADMIN_LOGIN || 'Samandar';
const staff = new Map(getAllStaff().map((s) => [s.login.toLowerCase(), s])); // login -> account
const adminTokens = new Map(); // token -> { login, name, role, perms[], owner }

function verifyOwnerPassword(pw) {
  const h = getSetting('admin_pass_hash');
  return h ? verifyPassword(pw, h) : String(pw) === ADMIN_KEY; // default password until changed
}
// which admin section a path belongs to (for permission checks)
function sectionOf(p) {
  if (p.startsWith('/api/admin/dashboard')) return 'dashboard';
  if (p.startsWith('/api/admin/looks') || p.startsWith('/api/admin/catalog') || p.startsWith('/api/admin/upload') || p.startsWith('/api/admin/waitlist')) return 'products';
  if (p.startsWith('/api/admin/orders')) return 'orders';
  if (p.startsWith('/api/admin/reviews')) return 'support';
  if (p.startsWith('/api/admin/support')) return 'support';
  if (p.startsWith('/api/admin/referrals')) return 'referrals';
  if (p.startsWith('/api/admin/staff')) return 'roles';
  return null; // /me, /password — доступно любому вошедшему
}
function requireAdmin(req, res, next) {
  const s = adminTokens.get(req.get('x-admin-key') || '');
  if (!s) return res.status(401).json({ error: 'Требуется вход администратора' });
  req.admin = s;
  const section = sectionOf(req.path);
  if (section && !s.owner && !(s.perms || []).includes(section)) {
    return res.status(403).json({ error: 'Нет доступа к этому разделу' });
  }
  next();
}

app.post('/api/admin/login', (req, res) => {
  const login = String((req.body && req.body.login) || '').trim();
  const password = (req.body && req.body.password) || '';
  let session = null;
  if (login.toLowerCase() === ownerLogin().toLowerCase() && verifyOwnerPassword(password)) {
    session = { login: ownerLogin(), name: ownerLogin(), role: 'Владелец', perms: ALL_PERMS.slice(), owner: true };
  } else {
    const st = staff.get(login.toLowerCase());
    if (st && st.active !== false && st.passHash && verifyPassword(password, st.passHash)) {
      session = { login: st.login, name: st.name || st.login, role: st.role || 'Сотрудник', perms: st.perms || [], owner: false };
    }
  }
  if (!session) return res.status(401).json({ error: 'Неверный логин или пароль' });
  const token = newToken();
  adminTokens.set(token, session);
  res.json({ token, name: session.name, role: session.role, perms: session.perms, owner: session.owner });
});

app.get('/api/admin/me', requireAdmin, (req, res) => {
  const s = req.admin;
  res.json({ login: s.login, name: s.name, role: s.role, perms: s.perms, owner: s.owner });
});

app.post('/api/admin/password', requireAdmin, (req, res) => {
  const { current, next: nextPw } = req.body || {};
  if (!nextPw || String(nextPw).length < 4) return res.status(400).json({ error: 'Новый пароль слишком короткий (мин. 4 символа)' });
  if (req.admin.owner) {
    if (!verifyOwnerPassword(current || '')) return res.status(401).json({ error: 'Текущий пароль неверный' });
    setSetting('admin_pass_hash', hashPassword(String(nextPw)));
  } else {
    const st = staff.get(req.admin.login.toLowerCase());
    if (!st || !verifyPassword(current || '', st.passHash)) return res.status(401).json({ error: 'Текущий пароль неверный' });
    st.passHash = hashPassword(String(nextPw));
    staff.set(st.login.toLowerCase(), st);
    saveStaff(st);
  }
  res.json({ ok: true });
});

// --- Staff / roles management (требует доступ к разделу «roles») ---
app.get('/api/admin/staff', requireAdmin, (_req, res) => {
  res.json({ staff: [...staff.values()].map(({ passHash, ...s }) => s), sections: ALL_PERMS });
});
app.post('/api/admin/staff', requireAdmin, (req, res) => {
  const login = String((req.body && req.body.login) || '').trim();
  if (!login) return res.status(400).json({ error: 'Укажите логин' });
  if (login.toLowerCase() === ownerLogin().toLowerCase()) return res.status(409).json({ error: 'Этот логин занят владельцем' });
  if (staff.has(login.toLowerCase())) return res.status(409).json({ error: 'Такой логин уже существует' });
  const password = String((req.body && req.body.password) || '');
  if (password.length < 4) return res.status(400).json({ error: 'Пароль слишком короткий (мин. 4 символа)' });
  const perms = (Array.isArray(req.body.perms) ? req.body.perms : []).filter((p) => ALL_PERMS.includes(p));
  const rec = {
    login,
    name: String(req.body.name || login).trim(),
    role: String(req.body.role || 'Сотрудник').trim(),
    perms,
    active: true,
    passHash: hashPassword(password),
    createdAt: new Date().toISOString().slice(0, 10),
  };
  staff.set(login.toLowerCase(), rec);
  saveStaff(rec);
  const { passHash, ...pub } = rec;
  res.status(201).json({ staff: pub });
});
app.put('/api/admin/staff/:login', requireAdmin, (req, res) => {
  const st = staff.get(String(req.params.login).toLowerCase());
  if (!st) return res.status(404).json({ error: 'Сотрудник не найден' });
  if (req.body.name != null) st.name = String(req.body.name).trim() || st.name;
  if (req.body.role != null) st.role = String(req.body.role).trim() || st.role;
  if (Array.isArray(req.body.perms)) st.perms = req.body.perms.filter((p) => ALL_PERMS.includes(p));
  if (req.body.active != null) st.active = !!req.body.active;
  if (req.body.password) {
    if (String(req.body.password).length < 4) return res.status(400).json({ error: 'Пароль слишком короткий' });
    st.passHash = hashPassword(String(req.body.password));
  }
  staff.set(st.login.toLowerCase(), st);
  saveStaff(st);
  const { passHash, ...pub } = st;
  res.json({ staff: pub });
});
app.delete('/api/admin/staff/:login', requireAdmin, (req, res) => {
  const st = staff.get(String(req.params.login).toLowerCase());
  if (!st) return res.status(404).json({ error: 'Не найден' });
  staff.delete(st.login.toLowerCase());
  deleteStaff(st.login);
  res.json({ removed: st.login });
});

const asArray = (v) =>
  Array.isArray(v)
    ? v.map((x) => String(x).trim()).filter(Boolean)
    : v
      ? String(v).split(',').map((x) => x.trim()).filter(Boolean)
      : [];

const toLoc = (v) => {
  if (!v) return { ru: '', uz: '' };
  if (typeof v === 'string') return { ru: v, uz: v };
  return { ru: v.ru || v.uz || '', uz: v.uz || v.ru || '' };
};

// Composition for bundles: accept ["Футболка", ...] or [{name},{...}].
const normItems = (v) =>
  (Array.isArray(v) ? v : [])
    .map((it) => (typeof it === 'string' ? { name: toLoc(it), type: '', color: '' } : { name: toLoc(it.name), type: it.type || '', color: it.color || '' }))
    .filter((it) => it.name.ru);

const num = (v, d) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : d;
};

function normalizeProduct(input, existing) {
  const kind = input.kind === 'item' ? 'item' : 'look';
  const id = existing?.id || (kind === 'item' ? 'item_' : 'look_') + crypto.randomInt(1000, 999999);

  // Multiple categories / seasons (fall back to legacy single fields).
  const categories = asArray(input.categories?.length ? input.categories : input.category);
  const seasons = asArray(input.seasons?.length ? input.seasons : input.season);
  const category = categories[0] || 'casual';
  const season = seasons[0] || 'all';

  // Looks are composed from existing items (componentIds). Derive their
  // composition, suggested price and cover photo from those items.
  let componentIds = [];
  let items = normItems(input.items);
  let derivedImages = null;
  let derivedSum = 0;
  if (kind === 'look') {
    componentIds = asArray(input.componentIds);
    if (componentIds.length) {
      const comps = componentIds.map((cid) => catalog.find((c) => c.id === cid)).filter(Boolean);
      items = comps.map((c) => ({ name: c.name, type: c.slot || '', color: (c.colors && c.colors[0]) || '' }));
      derivedSum = comps.reduce((s, c) => s + (c.price || 0), 0);
      const imgs = comps.map((c) => c.images && c.images[0]).filter(Boolean);
      if (imgs.length) derivedImages = imgs;
    }
  }

  const price = num(input.price, derivedSum || 0);
  const originalPrice = Math.max(price, num(input.originalPrice, derivedSum || price));
  const discount = originalPrice > price ? Math.round((1 - price / originalPrice) * 100) : 0;

  const imgsInput = asArray(input.images);
  const images = imgsInput.length
    ? imgsInput
    : derivedImages && derivedImages.length
      ? derivedImages
      : [1, 2, 3].map((i) => `https://picsum.photos/seed/${id}-${i}/800/1000`);

  const sizes = asArray(input.sizes);
  if (!sizes.length) sizes.push('S', 'M', 'L', 'XL');

  const colors = asArray(input.colors);

  // Per-(colour × size) stock. Prefer the explicit matrix from the form; else the
  // legacy per-size map; else the product's existing stock; else split a flat total.
  const stockByVariant = normStockByVariant({
    sizes,
    colors,
    stockByVariant:
      input.stockByVariant && typeof input.stockByVariant === 'object'
        ? input.stockByVariant
        : existing && input.stockBySize == null && (input.stock == null || input.stock === '')
          ? existing.stockByVariant
          : null,
    stockBySize:
      input.stockBySize && typeof input.stockBySize === 'object'
        ? input.stockBySize
        : existing && (input.stock == null || input.stock === '')
          ? existing.stockBySize
          : null,
    stock: input.stock != null && input.stock !== '' ? Math.max(0, num(input.stock, 0)) : existing?.stock ?? 10,
  });
  const stockBySize = variantToBySize(stockByVariant, sizes);

  return {
    id,
    kind,
    name: (input.name || '').trim() || 'Без названия',
    price,
    originalPrice,
    discount,
    categories,
    seasons,
    category, // first, for legacy display
    season,
    sizes,
    colors,
    rating: existing?.rating ?? num(input.rating, 0),
    reviewsCount: existing?.reviewsCount ?? 0,
    stock: sumVariant(stockByVariant),
    stockBySize,
    stockByVariant,
    images,
    description: toLoc(input.description),
    stylistNote: toLoc(input.stylistNote),
    materials: toLoc(input.materials),
    care: toLoc(input.care),
    items,
    componentIds: kind === 'look' ? componentIds : undefined,
    slot: kind === 'item' ? input.slot || 'top' : undefined,
    // Manually curated "goes well with" item ids (for the outfit carousel).
    // Preserve existing when the form doesn't send them.
    matches: Array.isArray(input.matches)
      ? input.matches.filter((x) => typeof x === 'string' && x !== id)
      : existing?.matches || [],
    tags: asArray(input.tags),
    createdAt: existing?.createdAt || new Date().toISOString().slice(0, 10),
    popularity: existing?.popularity ?? num(input.popularity, 50),
  };
}

app.get('/api/admin/catalog', requireAdmin, (_req, res) => {
  res.json({ catalog });
});

// Upload product photos from the admin's computer (jpg/png/webp/gif/…).
// Returns absolute URLs so both the shop (:3000) and admin (:4000) can load them.
app.post('/api/admin/upload', requireAdmin, upload.array('photos', 8), async (req, res) => {
  if (!req.files || !req.files.length) {
    return res.status(400).json({ error: 'Файлы не получены (нужны изображения: jpg, png, webp, gif)' });
  }
  const base = `${req.protocol}://${req.get('host')}`;
  try {
    const names = await Promise.all(req.files.map((f) => saveProcessedImage(f, { maxW: 1400, quality: 80 })));
    res.json({ urls: names.map((n) => `${base}/uploads/${n}`) });
  } catch {
    res.status(500).json({ error: 'Не удалось обработать изображения' });
  }
});

// Serve uploaded images.
app.use('/uploads', express.static(UPLOADS_DIR));

app.post('/api/admin/looks', requireAdmin, (req, res) => {
  if (!req.body?.name) return res.status(400).json({ error: 'Укажите название' });
  const product = normalizeProduct(req.body);
  catalog.push(product);
  saveCatalog();
  notifyWaitlistForProduct(product);
  res.status(201).json({ product });
});

app.put('/api/admin/looks/:id', requireAdmin, (req, res) => {
  const idx = catalog.findIndex((l) => l.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Товар не найден' });
  const updated = normalizeProduct(req.body, catalog[idx]);
  catalog[idx] = updated;
  saveCatalog();
  notifyWaitlistForProduct(updated);
  res.json({ product: updated });
});

app.delete('/api/admin/looks/:id', requireAdmin, (req, res) => {
  const idx = catalog.findIndex((l) => l.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Товар не найден' });
  const [removed] = catalog.splice(idx, 1);
  saveCatalog();
  res.json({ removed: removed.id });
});

// Quick per-product discount: set a % off (0 disables it). Keeps the pre-discount
// price in `originalPrice` so it can be restored exactly when the discount is removed.
app.post('/api/admin/looks/:id/discount', requireAdmin, (req, res) => {
  const prod = catalog.find((l) => l.id === req.params.id);
  if (!prod) return res.status(404).json({ error: 'Товар не найден' });
  let percent = Math.round(num(req.body?.percent, 0));
  percent = Math.max(0, Math.min(90, percent));
  // Recover the true base price even if a discount is already active.
  const base = prod.discount > 0 && prod.originalPrice > prod.price ? prod.originalPrice : prod.price;
  if (percent > 0) {
    prod.originalPrice = base;
    prod.price = Math.round(base * (1 - percent / 100));
    prod.discount = percent;
  } else {
    prod.price = base;
    prod.originalPrice = base;
    prod.discount = 0;
  }
  saveCatalog();
  res.json({ product: prod });
});

// Manually set which items "go well with" this product (outfit carousel).
app.post('/api/admin/looks/:id/matches', requireAdmin, (req, res) => {
  const prod = catalog.find((l) => l.id === req.params.id);
  if (!prod) return res.status(404).json({ error: 'Товар не найден' });
  const ids = Array.isArray(req.body?.matches) ? req.body.matches : [];
  const valid = new Set(catalog.filter((l) => l.id !== prod.id).map((l) => l.id));
  prod.matches = [...new Set(ids)].filter((x) => typeof x === 'string' && valid.has(x));
  saveCatalog();
  res.json({ product: prod });
});

// --- Admin: orders (view incoming orders + update their status) ---
const ORDER_STATUSES = ['processing', 'shipped', 'delivered', 'cancelled'];

app.get('/api/admin/orders', requireAdmin, (_req, res) => {
  const list = [...orders.values()].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  res.json({ orders: list });
});

app.put('/api/admin/orders/:id', requireAdmin, (req, res) => {
  const order = orders.get(req.params.id);
  if (!order) return res.status(404).json({ error: 'Заказ не найден' });
  const { status, paid } = req.body || {};
  if (status && ORDER_STATUSES.includes(status)) {
    const prev = order.status;
    if (status === 'cancelled' && prev !== 'cancelled' && !order.restocked) {
      applyOrderStock(order, +1); // отмена → вернуть товары на склад
      order.restocked = true;
      saveCatalog();
      for (const it of order.items || []) notifyWaitlistForProduct(catalog.find((l) => l.id === it.lookId));
    } else if (status !== 'cancelled' && prev === 'cancelled' && order.restocked) {
      applyOrderStock(order, -1); // снятие отмены → снова списать
      order.restocked = false;
      saveCatalog();
    }
    order.status = status;
  }
  if (paid === true) order.payment = { ...order.payment, status: 'paid', paidAt: new Date().toISOString() };
  if (paid === false)
    order.payment = {
      ...order.payment,
      status: order.payment.method === 'cash' ? 'cash_on_delivery' : 'awaiting_transfer',
      paidAt: null,
    };
  orders.set(order.id, order);
  saveOrder(order);
  res.json({ order });
});

// --- Support: review moderation ---
app.get('/api/admin/reviews', requireAdmin, (req, res) => {
  const nameOf = (id) => { const l = catalog.find((x) => x.id === id); return l ? l.name : id; };
  let list = [...reviewsStore.values()];
  if (req.query.status) list = list.filter((r) => r.status === req.query.status);
  const rank = (s) => (s === 'pending' ? 0 : s === 'approved' ? 1 : 2);
  list.sort((a, b) => rank(a.status) - rank(b.status) || (b.createdAt || '').localeCompare(a.createdAt || ''));
  res.json({ reviews: list.map((r) => ({ ...r, product: nameOf(r.lookId) })) });
});
app.put('/api/admin/reviews/:id', requireAdmin, (req, res) => {
  const r = reviewsStore.get(req.params.id);
  if (!r) return res.status(404).json({ error: 'Отзыв не найден' });
  const st = req.body && req.body.status;
  if (['approved', 'rejected', 'pending'].includes(st)) r.status = st;
  reviewsStore.set(r.id, r);
  saveReview(r);
  res.json({ review: r });
});
app.delete('/api/admin/reviews/:id', requireAdmin, (req, res) => {
  const r = reviewsStore.get(req.params.id);
  if (!r) return res.status(404).json({ error: 'Не найден' });
  reviewsStore.delete(r.id);
  deleteReview(r.id);
  res.json({ removed: r.id });
});

// --- Waitlist: заявки «сообщить о поступлении» (раздел «Товары») ---
app.get('/api/admin/waitlist', requireAdmin, (_req, res) => {
  const nameOf = (id) => { const l = catalog.find((x) => x.id === id); return l ? l.name : id; };
  const list = [...waitlistStore.values()]
    .map((w) => ({ ...w, product: nameOf(w.lookId) }))
    .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
  res.json({ waitlist: list, waiting: list.filter((w) => w.status === 'waiting').length });
});
app.delete('/api/admin/waitlist/:id', requireAdmin, (req, res) => {
  const w = waitlistStore.get(req.params.id);
  if (!w) return res.status(404).json({ error: 'Не найдено' });
  waitlistStore.delete(w.id);
  deleteWaitlist(w.id);
  res.json({ removed: w.id });
});

// --- Support tickets moderation ---
app.get('/api/admin/support', requireAdmin, (req, res) => {
  let list = [...supportStore.values()];
  if (req.query.status) list = list.filter((t) => t.status === req.query.status);
  const rank = (s) => (s === 'new' ? 0 : 1);
  list.sort((a, b) => rank(a.status) - rank(b.status) || (b.createdAt || '').localeCompare(a.createdAt || ''));
  res.json({ tickets: list });
});
app.put('/api/admin/support/:id', requireAdmin, (req, res) => {
  const t = supportStore.get(req.params.id);
  if (!t) return res.status(404).json({ error: 'Обращение не найдено' });
  const st = req.body && req.body.status;
  if (['new', 'done'].includes(st)) t.status = st;
  supportStore.set(t.id, t);
  saveSupport(t);
  res.json({ ticket: t });
});
app.delete('/api/admin/support/:id', requireAdmin, (req, res) => {
  const t = supportStore.get(req.params.id);
  if (!t) return res.status(404).json({ error: 'Не найдено' });
  supportStore.delete(t.id);
  deleteSupport(t.id);
  res.json({ removed: t.id });
});

// --- Referral program (blogger affiliate codes) ---
function referralStats(code) {
  let uses = 0, salesTotal = 0, commissionTotal = 0, commissionConfirmed = 0;
  for (const o of orders.values()) {
    if (o.referralCode !== code) continue;
    uses++;
    salesTotal += o.subtotal || 0;
    const c = o.referralCommission || 0;
    commissionTotal += c;
    if (o.payment && o.payment.status === 'paid') commissionConfirmed += c;
  }
  return { uses, salesTotal, commissionTotal, commissionConfirmed };
}

app.get('/api/admin/referrals', requireAdmin, (_req, res) => {
  const list = [...referrals.values()].map(({ passHash, ...r }) => ({ ...r, hasLogin: !!passHash, stats: referralStats(r.code) }));
  res.json({ referrals: list });
});

// Detail: a code with the list of orders placed using it.
app.get('/api/admin/referrals/:code', requireAdmin, (req, res) => {
  const code = String(req.params.code).toUpperCase();
  const ref = referrals.get(code);
  if (!ref) return res.status(404).json({ error: 'Код не найден' });
  const list = [...orders.values()]
    .filter((o) => o.referralCode === code)
    .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''))
    .map((o) => ({
      id: o.id,
      createdAt: o.createdAt,
      customer: (o.customer && o.customer.name) || '—',
      total: o.total,
      subtotal: o.subtotal,
      status: o.status,
      paymentStatus: o.payment && o.payment.status,
      commission: o.referralCommission || 0,
    }));
  const { passHash, ...pub } = ref;
  res.json({ referral: { ...pub, stats: referralStats(code) }, orders: list });
});

app.post('/api/admin/referrals', requireAdmin, (req, res) => {
  const code = String(req.body?.code || '').trim().toUpperCase();
  if (!code) return res.status(400).json({ error: 'Укажите код' });
  if (referrals.has(code)) return res.status(409).json({ error: 'Такой код уже существует' });
  const ref = {
    code,
    blogger: String(req.body.blogger || '').trim() || code,
    discountPercent: Math.min(90, Math.max(0, num(req.body.discountPercent, 5))),
    commissionPercent: Math.min(90, Math.max(0, num(req.body.commissionPercent, 5))),
    active: req.body.active !== false,
    createdAt: new Date().toISOString().slice(0, 10),
    login: String(req.body.login || code).trim(),
    passHash: req.body.password ? hashPassword(String(req.body.password)) : null,
  };
  referrals.set(code, ref);
  saveReferral(ref);
  const { passHash, ...pub } = ref;
  res.status(201).json({ referral: pub });
});

app.put('/api/admin/referrals/:code', requireAdmin, (req, res) => {
  const ref = referrals.get(String(req.params.code).toUpperCase());
  if (!ref) return res.status(404).json({ error: 'Код не найден' });
  if (req.body.blogger != null) ref.blogger = String(req.body.blogger).trim() || ref.blogger;
  if (req.body.discountPercent != null) ref.discountPercent = Math.min(90, Math.max(0, num(req.body.discountPercent, ref.discountPercent)));
  if (req.body.commissionPercent != null) ref.commissionPercent = Math.min(90, Math.max(0, num(req.body.commissionPercent, ref.commissionPercent)));
  if (req.body.active != null) ref.active = !!req.body.active;
  if (req.body.login != null) ref.login = String(req.body.login).trim() || ref.login;
  if (req.body.password) ref.passHash = hashPassword(String(req.body.password));
  referrals.set(ref.code, ref);
  saveReferral(ref);
  const { passHash, ...pub } = ref;
  res.json({ referral: pub });
});

app.delete('/api/admin/referrals/:code', requireAdmin, (req, res) => {
  const code = String(req.params.code).toUpperCase();
  if (!referrals.has(code)) return res.status(404).json({ error: 'Код не найден' });
  referrals.delete(code);
  deleteReferral(code);
  res.json({ removed: code });
});

// Public: validate a referral code at checkout (only the buyer's discount is exposed).
app.get('/api/referral/:code', (req, res) => {
  const ref = referrals.get(String(req.params.code).toUpperCase());
  if (!ref || !ref.active) return res.status(404).json({ valid: false, error: 'Код не найден' });
  res.json({ valid: true, code: ref.code, blogger: ref.blogger, discountPercent: ref.discountPercent });
});

// Blogger self-service: single login for all bloggers → their own dashboard.
app.post('/api/partner/login', (req, res) => {
  const { login, password } = req.body || {};
  const ref = [...referrals.values()].find(
    (r) => r.login && r.login.toLowerCase() === String(login || '').trim().toLowerCase()
  );
  if (!ref || !ref.passHash || !verifyPassword(password, ref.passHash)) {
    return res.status(401).json({ error: 'Неверный логин или пароль' });
  }
  const list = [...orders.values()]
    .filter((o) => o.referralCode === ref.code)
    .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''))
    .map((o) => ({
      id: o.id,
      createdAt: o.createdAt,
      total: o.total,
      status: o.status,
      paymentStatus: o.payment && o.payment.status,
      commission: o.referralCommission || 0,
    }));
  res.json({
    code: ref.code,
    blogger: ref.blogger,
    discountPercent: ref.discountPercent,
    commissionPercent: ref.commissionPercent,
    stats: referralStats(ref.code),
    orders: list,
  });
});

// Export all orders as CSV (UTF-8 with BOM so Excel shows Cyrillic correctly).
app.get('/api/admin/orders/export', requireAdmin, (_req, res) => {
  const rows = [...orders.values()].sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
  const q = (v) => `"${String(v == null ? '' : v).replace(/"/g, '""')}"`;
  const header = ['ID', 'Дата', 'Клиент', 'Телефон', 'Город', 'Адрес', 'Товары', 'Подытог', 'Скидка', 'Итого', 'Оплата', 'Статус оплаты', 'Статус заказа', 'Код блогера', 'Комиссия'];
  const lines = [header.map(q).join(',')];
  for (const o of rows) {
    const items = (o.items || []).map((i) => `${i.name} x${i.quantity}`).join('; ');
    lines.push([
      o.id, (o.createdAt || '').slice(0, 10), o.customer && o.customer.name, o.customer && o.customer.phone,
      o.shipping && o.shipping.city, o.shipping && o.shipping.address, items,
      o.subtotal, o.discount, o.total,
      o.payment && o.payment.method, o.payment && o.payment.status, o.status,
      o.referralCode || '', o.referralCommission || 0,
    ].map(q).join(','));
  }
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="jojo-orders.csv"');
  res.send('﻿' + lines.join('\r\n'));
});

// --- Admin dashboard: sales overview (with period filter + comparison) ---
app.get('/api/admin/dashboard', requireAdmin, (req, res) => {
  const all = [...orders.values()];
  const isDone = (o) => (o.payment && o.payment.status === 'paid') || o.status === 'delivered';
  const DAY = 24 * 60 * 60 * 1000;
  const now = Date.now();
  const ts = (o) => Date.parse(o.createdAt || '') || 0;

  const period = ['today', '7d', '30d', 'all'].includes(req.query.period) ? req.query.period : '30d';
  const spanDays = period === 'today' ? 1 : period === '7d' ? 7 : period === '30d' ? 30 : null; // null = all time
  const start = spanDays ? now - spanDays * DAY : 0;
  const prevStart = spanDays ? start - spanDays * DAY : 0;

  const cur = spanDays ? all.filter((o) => ts(o) >= start) : all;
  const prev = spanDays ? all.filter((o) => ts(o) >= prevStart && ts(o) < start) : [];

  const revOf = (list) => list.filter(isDone).reduce((s, o) => s + (o.total || 0), 0);
  const revenue = revOf(cur);
  const prevRevenue = revOf(prev);
  const doneCur = cur.filter(isDone);
  const avgCheck = doneCur.length ? Math.round(revenue / doneCur.length) : 0;
  const pending = cur.filter((o) => o.status !== 'cancelled' && !isDone(o)).reduce((s, o) => s + (o.total || 0), 0);
  const commissionsOwed = doneCur.reduce((s, o) => s + (o.referralCommission || 0), 0);
  const pct = (c, p) => (p > 0 ? Math.round(((c - p) / p) * 100) : c > 0 ? 100 : 0);

  // Needs attention (global open items, not tied to the period)
  const attention = {
    newOrders: all.filter((o) => o.status === 'processing').length,
    awaitingTransfer: all.filter((o) => o.payment && o.payment.status === 'awaiting_transfer').length,
  };

  // Revenue chart (last 7 or 30 days depending on the period)
  const chartDays = period === '30d' || period === 'all' ? 30 : 7;
  const days = [];
  for (let i = chartDays - 1; i >= 0; i--) days.push({ date: new Date(now - i * DAY).toISOString().slice(0, 10), revenue: 0 });
  const dayMap = Object.fromEntries(days.map((d) => [d.date, d]));
  all.filter(isDone).forEach((o) => { const d = (o.createdAt || '').slice(0, 10); if (dayMap[d]) dayMap[d].revenue += o.total || 0; });

  const byStatus = { processing: 0, shipped: 0, delivered: 0, cancelled: 0 };
  cur.forEach((o) => { if (byStatus[o.status] != null) byStatus[o.status]++; });

  const prod = {};
  doneCur.forEach((o) => (o.items || []).forEach((it) => {
    const k = it.lookId || it.name;
    if (!prod[k]) prod[k] = { name: it.name, qty: 0, revenue: 0 };
    prod[k].qty += it.quantity || 1;
    prod[k].revenue += (it.price || 0) * (it.quantity || 1);
  }));
  const topProducts = Object.values(prod).sort((a, b) => b.qty - a.qty).slice(0, 5);

  const lowStock = catalog
    .filter((p) => (p.stock || 0) <= 3)
    .sort((a, b) => (a.stock || 0) - (b.stock || 0))
    .slice(0, 10)
    .map((p) => ({ id: p.id, name: p.name, stock: p.stock || 0 }));

  // Payment method split (completed)
  const paymentSplit = { cash: { count: 0, revenue: 0 }, card_transfer: { count: 0, revenue: 0 } };
  doneCur.forEach((o) => {
    const m = (o.payment && o.payment.method) || 'cash';
    if (paymentSplit[m]) { paymentSplit[m].count++; paymentSplit[m].revenue += o.total || 0; }
  });

  // Orders by city (current period, non-cancelled)
  const cityMap = {};
  cur.filter((o) => o.status !== 'cancelled').forEach((o) => {
    const c = (o.shipping && o.shipping.city) || '—';
    cityMap[c] = (cityMap[c] || 0) + 1;
  });
  const cities = Object.entries(cityMap).map(([city, count]) => ({ city, count })).sort((a, b) => b.count - a.count).slice(0, 8);

  // Top partners by sales (completed orders that used a referral code)
  const partMap = {};
  doneCur.forEach((o) => {
    if (!o.referralCode) return;
    const k = o.referralCode;
    if (!partMap[k]) partMap[k] = { code: k, orders: 0, sales: 0, commission: 0 };
    partMap[k].orders++;
    partMap[k].sales += o.total || 0;
    partMap[k].commission += o.referralCommission || 0;
  });
  const topPartners = Object.values(partMap).sort((a, b) => b.sales - a.sales).slice(0, 5);

  // New vs returning customers (lifetime, by phone)
  const allDone = all.filter(isDone);
  const byPhone = {};
  allDone.forEach((o) => { if (o.userPhone) byPhone[o.userPhone] = (byPhone[o.userPhone] || 0) + 1; });
  const counts = Object.values(byPhone);
  const customers = {
    total: counts.length,
    returning: counts.filter((n) => n >= 2).length,
    new: counts.filter((n) => n === 1).length,
  };
  customers.repeatRate = customers.total ? Math.round((customers.returning / customers.total) * 100) : 0;

  // Sales by style/category (current period, by product's first category)
  const prodById = Object.fromEntries(catalog.map((p) => [p.id, p]));
  const catMap = {};
  doneCur.forEach((o) => (o.items || []).forEach((it) => {
    const p = prodById[it.lookId];
    const c = (p && ((p.categories && p.categories[0]) || p.category)) || 'другое';
    if (!catMap[c]) catMap[c] = { category: c, qty: 0, revenue: 0 };
    catMap[c].qty += it.quantity || 1;
    catMap[c].revenue += (it.price || 0) * (it.quantity || 1);
  }));
  const salesByCategory = Object.values(catMap).sort((a, b) => b.revenue - a.revenue);

  res.json({
    period,
    comparable: !!spanDays,
    paymentSplit,
    cities,
    topPartners,
    customers,
    salesByCategory,
    revenue,
    prevRevenue,
    revenueChange: pct(revenue, prevRevenue),
    orders: cur.length,
    prevOrders: prev.length,
    ordersChange: pct(cur.length, prev.length),
    doneOrders: doneCur.length,
    avgCheck,
    pending,
    commissionsOwed,
    attention,
    byStatus,
    days,
    topProducts,
    lowStock,
  });
});

// Serve the admin dashboard at /admin (same origin, no extra server needed).
app.use('/admin', express.static(path.join(__dirname, 'admin')));

app.get('/api/health', (_req, res) => res.json({ ok: true }));

// --- Production: serve the built shop so ONE process serves everything ---
const CLIENT_DIST = path.join(__dirname, '..', 'client', 'dist');
if (fs.existsSync(CLIENT_DIST)) {
  app.use(express.static(CLIENT_DIST));
  // SPA fallback: any non-API/non-admin/non-uploads GET returns the shop shell
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api') || req.path.startsWith('/uploads') || req.path.startsWith('/admin')) return next();
    res.sendFile(path.join(CLIENT_DIST, 'index.html'));
  });
}

// Turn upload / body errors (e.g. file too large) into clean JSON responses.
app.use((err, _req, res, _next) => {
  const msg = err?.code === 'LIMIT_FILE_SIZE' ? 'Файл слишком большой (макс. 8 МБ)' : err?.message || 'Ошибка сервера';
  res.status(400).json({ error: msg });
});

app.listen(PORT, () => {
  console.log(`\n  JOJO Looks API → http://localhost:${PORT}`);
  console.log(`  Админ-панель  → http://localhost:${PORT}/admin  (пароль по умолчанию: ${ADMIN_KEY})`);
  console.log(`  Промокоды: JOJO10, FREESHIP, SALOM50`);
  console.log(`  Бесплатная доставка от ${FREE_SHIPPING_THRESHOLD} сум\n`);
});
