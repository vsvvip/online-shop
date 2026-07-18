// JOJO Looks — prototype REST API.
// Plain Express, in-memory data. No real DB / payments — this is a prototype.
// Before production: swap the in-memory stores for a real DB, integrate
// Яндекс.Касса on the /payment endpoints, and add real auth + email.

import express from 'express';
import cors from 'cors';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import multer from 'multer';
import { looks as seedLooks, reviews } from './data/looks.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = process.env.PORT || 4000;
// Simple admin key for the store dashboard (prototype only — set ADMIN_KEY in prod).
const ADMIN_KEY = process.env.ADMIN_KEY || 'jojo-admin';

app.use(cors());
app.use(express.json({ limit: '2mb' }));

// --- Catalog store (persisted to data/catalog.json so admin edits survive restart) ---
const CATALOG_FILE = path.join(__dirname, 'data', 'catalog.json');
let catalog;
try {
  catalog = JSON.parse(fs.readFileSync(CATALOG_FILE, 'utf8'));
  if (!Array.isArray(catalog) || catalog.length === 0) throw new Error('empty');
} catch {
  catalog = JSON.parse(JSON.stringify(seedLooks)); // seed from the bundled mock data
}
function saveCatalog() {
  try {
    fs.writeFileSync(CATALOG_FILE, JSON.stringify(catalog, null, 2), 'utf8');
  } catch (e) {
    console.error('Не удалось сохранить каталог:', e.message);
  }
}
saveCatalog();

// --- Uploaded product photos (stored on disk, served from /uploads) ---
const UPLOADS_DIR = path.join(__dirname, 'uploads');
fs.mkdirSync(UPLOADS_DIR, { recursive: true });
const ALLOWED_IMG = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif', 'image/bmp'];
const upload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, UPLOADS_DIR),
    filename: (_req, file, cb) => {
      const ext = (path.extname(file.originalname) || '').toLowerCase() || '.jpg';
      cb(null, `${Date.now()}-${crypto.randomBytes(4).toString('hex')}${ext}`);
    },
  }),
  limits: { fileSize: 8 * 1024 * 1024, files: 8 }, // up to 8 MB per file, 8 files
  fileFilter: (_req, file, cb) => cb(null, ALLOWED_IMG.includes(file.mimetype)),
});

// --- In-memory stores (reset on restart) ---
const orders = new Map(); // id -> order
const users = new Map(); // email -> user (demo auth)

// Demo promo codes
const PROMOS = {
  JOJO10: { type: 'percent', value: 10, label: '-10%' },
  FREESHIP: { type: 'freeship', value: 0, label: 'Бесплатная доставка' },
  SALOM50: { type: 'fixed', value: 50000, label: '-50 000 сум' },
};

// Delivery options for Uzbekistan. Prices in so'm (UZS).
// Keys must match SHIPPING_OPTIONS on the client.
const SHIPPING = {
  express24: { label: 'Express24 (Ташкент)', days: 'в день заказа', price: 25000 },
  bts: { label: 'BTS Express (по Узбекистану)', days: '2-4 дня', price: 35000 },
  pochta: { label: 'Uzbekiston Post', days: '3-6 дней', price: 20000 },
};

const FREE_SHIPPING_THRESHOLD = 500000;

// --- Helpers ---
const publicLook = (l) => ({ ...l, inStock: l.stock > 0 });

function computeTotals(items, shippingMethod = 'express24', promoCode = null) {
  const subtotal = items.reduce((sum, it) => sum + it.price * it.quantity, 0);
  let discount = 0;
  const promo = promoCode ? PROMOS[String(promoCode).toUpperCase()] : null;
  let freeship = false;

  if (promo) {
    if (promo.type === 'percent') discount = Math.round((subtotal * promo.value) / 100);
    else if (promo.type === 'fixed') discount = Math.min(promo.value, subtotal);
    else if (promo.type === 'freeship') freeship = true;
  }

  const ship = SHIPPING[shippingMethod] || SHIPPING.express24;
  let shipping = ship.price;
  if (freeship || subtotal - discount >= FREE_SHIPPING_THRESHOLD) shipping = 0;

  const total = Math.max(0, subtotal - discount) + shipping;
  return { subtotal, discount, shipping, total, promo: promo ? { code: String(promoCode).toUpperCase(), ...promo } : null };
}

// --- Catalog ---
app.get('/api/looks', (req, res) => {
  const { kind, category, season, size, color, minPrice, maxPrice, sort, q } = req.query;
  let result = catalog.map(publicLook);

  if (kind === 'look' || kind === 'item') result = result.filter((l) => l.kind === kind);

  const csv = (v) => (v ? String(v).split(',').map((s) => s.trim().toLowerCase()) : null);
  const cats = csv(category);
  const seasons = csv(season);
  const sizes = csv(size);
  const colors = csv(color);

  if (cats) result = result.filter((l) => cats.includes(l.category));
  if (seasons) result = result.filter((l) => seasons.includes(l.season));
  if (sizes) result = result.filter((l) => l.sizes.some((s) => sizes.includes(s.toLowerCase())));
  if (colors) result = result.filter((l) => l.colors.some((c) => colors.includes(c)));
  if (minPrice) result = result.filter((l) => l.price >= Number(minPrice));
  if (maxPrice) result = result.filter((l) => l.price <= Number(maxPrice));
  if (q && q.length >= 3) {
    const term = String(q).toLowerCase();
    result = result.filter(
      (l) => l.name.toLowerCase().includes(term) || l.tags.some((t) => t.includes(term))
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

  res.json({ count: result.length, looks: result });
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
  res.json({ look: publicLook(look), reviews: reviews[look.id] || [] });
});

// --- Cart totals (server-side calc so pricing/promos stay consistent) ---
app.post('/api/cart/summary', (req, res) => {
  const { items = [], shippingMethod, promoCode } = req.body || {};
  res.json(computeTotals(items, shippingMethod, promoCode));
});

app.post('/api/promo/validate', (req, res) => {
  const { code } = req.body || {};
  const promo = code ? PROMOS[String(code).toUpperCase()] : null;
  if (!promo) return res.status(404).json({ valid: false, error: 'Промокод не найден' });
  res.json({ valid: true, code: String(code).toUpperCase(), ...promo });
});

// --- Orders ---
app.post('/api/orders', (req, res) => {
  const { items = [], customer = {}, shipping = {}, promoCode, userEmail } = req.body || {};
  if (!items.length) return res.status(400).json({ error: 'Корзина пуста' });
  if (!customer.name || !customer.phone) return res.status(400).json({ error: 'Заполните контактные данные' });

  const totals = computeTotals(items, shipping.method, promoCode);
  const id = 'order_' + crypto.randomInt(100000, 999999);
  const order = {
    id,
    userEmail: userEmail || customer.email || null,
    items,
    ...totals,
    status: 'processing', // processing | shipped | delivered | cancelled
    shipping: {
      method: shipping.method || 'express24',
      ...(SHIPPING[shipping.method] || SHIPPING.express24),
      trackNumber: null,
      address: shipping.address || null,
      city: shipping.city || null,
    },
    customer,
    payment: { method: 'card', status: 'pending', paidAt: null },
    createdAt: new Date().toISOString(),
  };
  orders.set(id, order);
  res.status(201).json({ order });
});

// Payment stub — pretend redirect to Яндекс.Касса then confirm.
app.post('/api/payment/create', (req, res) => {
  const { orderId } = req.body || {};
  const order = orders.get(orderId);
  if (!order) return res.status(404).json({ error: 'Заказ не найден' });
  // In production: create a payment in Яндекс.Касса and return confirmation_url.
  res.json({
    paymentId: 'pay_' + crypto.randomInt(100000, 999999),
    confirmationUrl: `/checkout/confirm?orderId=${orderId}`,
  });
});

app.post('/api/payment/confirm', (req, res) => {
  const { orderId } = req.body || {};
  const order = orders.get(orderId);
  if (!order) return res.status(404).json({ error: 'Заказ не найден' });
  order.payment = { method: 'card', status: 'paid', paidAt: new Date().toISOString() };
  order.status = 'processing';
  order.shipping.trackNumber = String(crypto.randomInt(1000000000, 9999999999));
  orders.set(orderId, order);
  res.json({ order });
});

app.get('/api/orders/:id', (req, res) => {
  const order = orders.get(req.params.id);
  if (!order) return res.status(404).json({ error: 'Заказ не найден' });
  res.json({ order });
});

app.get('/api/orders', (req, res) => {
  const { email } = req.query;
  let list = [...orders.values()];
  if (email) list = list.filter((o) => o.userEmail === email);
  list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  res.json({ orders: list });
});

// --- Demo auth (NOT secure — prototype only) ---
app.post('/api/auth/register', (req, res) => {
  const { name, email, password } = req.body || {};
  if (!email || !password) return res.status(400).json({ error: 'Email и пароль обязательны' });
  if (users.has(email)) return res.status(409).json({ error: 'Пользователь уже существует' });
  const user = { id: 'user_' + crypto.randomInt(1000, 9999), name: name || 'Гость', email };
  users.set(email, { ...user, password }); // never store plaintext in production
  res.status(201).json({ user, token: 'demo-' + user.id });
});

app.post('/api/auth/login', (req, res) => {
  const { email, password } = req.body || {};
  const stored = users.get(email);
  if (!stored || stored.password !== password) {
    // Auto-provision demo accounts so the prototype is easy to try.
    const user = { id: 'user_' + crypto.randomInt(1000, 9999), name: (email || 'Гость').split('@')[0], email };
    users.set(email, { ...user, password });
    return res.json({ user, token: 'demo-' + user.id });
  }
  const { password: _pw, ...user } = stored;
  res.json({ user, token: 'demo-' + user.id });
});

// --- Admin (store dashboard) ---
// Light protection: requests must send header x-admin-key === ADMIN_KEY.
function requireAdmin(req, res, next) {
  if ((req.get('x-admin-key') || '') !== ADMIN_KEY) {
    return res.status(401).json({ error: 'Неверный ключ администратора' });
  }
  next();
}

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
  const price = Math.max(0, Number(input.price) || 0);
  const originalPrice = Math.max(price, Number(input.originalPrice) || price);
  const discount = originalPrice > price ? Math.round((1 - price / originalPrice) * 100) : 0;
  const imgs = asArray(input.images);
  const images = imgs.length ? imgs : [1, 2, 3].map((i) => `https://picsum.photos/seed/${id}-${i}/800/1000`);
  return {
    id,
    kind,
    name: (input.name || '').trim() || 'Без названия',
    price,
    originalPrice,
    discount,
    category: input.category || 'casual',
    season: input.season || 'all',
    sizes: asArray(input.sizes),
    colors: asArray(input.colors),
    rating: existing?.rating ?? num(input.rating, 0),
    reviewsCount: existing?.reviewsCount ?? 0,
    stock: input.stock != null && input.stock !== '' ? Math.max(0, num(input.stock, 0)) : (existing?.stock ?? 10),
    images,
    description: toLoc(input.description),
    stylistNote: toLoc(input.stylistNote),
    materials: toLoc(input.materials),
    care: toLoc(input.care),
    items: kind === 'item' ? [] : normItems(input.items),
    slot: kind === 'item' ? input.slot || 'top' : undefined,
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
app.post('/api/admin/upload', requireAdmin, upload.array('photos', 8), (req, res) => {
  if (!req.files || !req.files.length) {
    return res.status(400).json({ error: 'Файлы не получены (нужны изображения: jpg, png, webp, gif)' });
  }
  const base = `${req.protocol}://${req.get('host')}`;
  const urls = req.files.map((f) => `${base}/uploads/${f.filename}`);
  res.json({ urls });
});

// Serve uploaded images.
app.use('/uploads', express.static(UPLOADS_DIR));

app.post('/api/admin/looks', requireAdmin, (req, res) => {
  if (!req.body?.name) return res.status(400).json({ error: 'Укажите название' });
  const product = normalizeProduct(req.body);
  catalog.push(product);
  saveCatalog();
  res.status(201).json({ product });
});

app.put('/api/admin/looks/:id', requireAdmin, (req, res) => {
  const idx = catalog.findIndex((l) => l.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Товар не найден' });
  const updated = normalizeProduct(req.body, catalog[idx]);
  catalog[idx] = updated;
  saveCatalog();
  res.json({ product: updated });
});

app.delete('/api/admin/looks/:id', requireAdmin, (req, res) => {
  const idx = catalog.findIndex((l) => l.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Товар не найден' });
  const [removed] = catalog.splice(idx, 1);
  saveCatalog();
  res.json({ removed: removed.id });
});

// Serve the admin dashboard at /admin (same origin, no extra server needed).
app.use('/admin', express.static(path.join(__dirname, 'admin')));

app.get('/api/health', (_req, res) => res.json({ ok: true }));

// Turn upload / body errors (e.g. file too large) into clean JSON responses.
app.use((err, _req, res, _next) => {
  const msg = err?.code === 'LIMIT_FILE_SIZE' ? 'Файл слишком большой (макс. 8 МБ)' : err?.message || 'Ошибка сервера';
  res.status(400).json({ error: msg });
});

app.listen(PORT, () => {
  console.log(`\n  JOJO Looks API → http://localhost:${PORT}`);
  console.log(`  Админ-панель  → http://localhost:${PORT}/admin  (ключ: ${ADMIN_KEY})`);
  console.log(`  Промокоды: JOJO10, FREESHIP, SALOM50`);
  console.log(`  Бесплатная доставка от ${FREE_SHIPPING_THRESHOLD} сум\n`);
});
