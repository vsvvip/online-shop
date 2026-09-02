// JOJO — persistent storage on SQLite (single-file database).
// Products / orders / users are stored as rows so nothing is lost on restart.
// Each record keeps its full flexible object in a JSON `data` column, plus a
// couple of plain columns for ordering — this keeps the existing rich shape
// (bilingual fields, arrays) without a rigid schema.

import Database from 'better-sqlite3';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.join(__dirname, 'data');
fs.mkdirSync(DATA_DIR, { recursive: true });
const DB_FILE = path.join(DATA_DIR, 'jojo.db');

const db = new Database(DB_FILE);
db.pragma('journal_mode = WAL'); // safer concurrent reads/writes

db.exec(`
  CREATE TABLE IF NOT EXISTS products  (id TEXT PRIMARY KEY, data TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS orders    (id TEXT PRIMARY KEY, created_at TEXT, data TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS users     (email TEXT PRIMARY KEY, data TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS referrals (code TEXT PRIMARY KEY, data TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS settings  (key TEXT PRIMARY KEY, value TEXT);
  CREATE TABLE IF NOT EXISTS staff     (login TEXT PRIMARY KEY, data TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS reviews   (id TEXT PRIMARY KEY, data TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS support   (id TEXT PRIMARY KEY, data TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS waitlist  (id TEXT PRIMARY KEY, data TEXT NOT NULL);
`);

// --- Products ---
const _allProducts = db.prepare('SELECT data FROM products');
const _insProduct = db.prepare('INSERT INTO products (id, data) VALUES (?, ?)');
const _delAllProducts = db.prepare('DELETE FROM products');

export function getAllProducts() {
  return _allProducts.all().map((r) => JSON.parse(r.data));
}
// The server keeps `catalog` as the working array and calls this after any change.
export const replaceAllProducts = db.transaction((list) => {
  _delAllProducts.run();
  for (const p of list) _insProduct.run(p.id, JSON.stringify(p));
});

// --- Orders ---
const _allOrders = db.prepare('SELECT data FROM orders ORDER BY created_at DESC');
const _upsertOrder = db.prepare(
  'INSERT INTO orders (id, created_at, data) VALUES (@id, @created_at, @data) ON CONFLICT(id) DO UPDATE SET data=excluded.data, created_at=excluded.created_at'
);
export function getAllOrders() {
  return _allOrders.all().map((r) => JSON.parse(r.data));
}
export function saveOrder(order) {
  _upsertOrder.run({ id: order.id, created_at: order.createdAt || '', data: JSON.stringify(order) });
}

// --- Users ---
const _allUsers = db.prepare('SELECT data FROM users');
const _upsertUser = db.prepare(
  'INSERT INTO users (email, data) VALUES (@email, @data) ON CONFLICT(email) DO UPDATE SET data=excluded.data'
);
export function getAllUsers() {
  return _allUsers.all().map((r) => JSON.parse(r.data));
}
export function saveUser(email, record) {
  _upsertUser.run({ email, data: JSON.stringify(record) });
}

// --- Referral codes (blogger affiliate program) ---
const _allReferrals = db.prepare('SELECT data FROM referrals');
const _upsertReferral = db.prepare(
  'INSERT INTO referrals (code, data) VALUES (@code, @data) ON CONFLICT(code) DO UPDATE SET data=excluded.data'
);
const _delReferral = db.prepare('DELETE FROM referrals WHERE code = ?');
export function getAllReferrals() {
  return _allReferrals.all().map((r) => JSON.parse(r.data));
}
export function saveReferral(ref) {
  _upsertReferral.run({ code: ref.code, data: JSON.stringify(ref) });
}
export function deleteReferral(code) {
  _delReferral.run(code);
}

// --- Staff accounts (roles / access control) ---
const _allStaff = db.prepare('SELECT data FROM staff');
const _upStaff = db.prepare('INSERT INTO staff (login, data) VALUES (@login, @data) ON CONFLICT(login) DO UPDATE SET data=excluded.data');
const _delStaff = db.prepare('DELETE FROM staff WHERE login = ?');
export function getAllStaff() {
  return _allStaff.all().map((r) => JSON.parse(r.data));
}
export function saveStaff(s) {
  _upStaff.run({ login: s.login, data: JSON.stringify(s) });
}
export function deleteStaff(login) {
  _delStaff.run(login);
}

// --- Product reviews (moderated) ---
const _allReviews = db.prepare('SELECT data FROM reviews');
const _upReview = db.prepare('INSERT INTO reviews (id, data) VALUES (@id, @data) ON CONFLICT(id) DO UPDATE SET data=excluded.data');
const _delReview = db.prepare('DELETE FROM reviews WHERE id = ?');
export function getAllReviews() {
  return _allReviews.all().map((r) => JSON.parse(r.data));
}
export function saveReview(r) {
  _upReview.run({ id: r.id, data: JSON.stringify(r) });
}
export function deleteReview(id) {
  _delReview.run(id);
}

// --- Support tickets (customer messages) ---
const _allSupport = db.prepare('SELECT data FROM support');
const _upSupport = db.prepare('INSERT INTO support (id, data) VALUES (@id, @data) ON CONFLICT(id) DO UPDATE SET data=excluded.data');
const _delSupport = db.prepare('DELETE FROM support WHERE id = ?');
export function getAllSupport() {
  return _allSupport.all().map((r) => JSON.parse(r.data));
}
export function saveSupport(t) {
  _upSupport.run({ id: t.id, data: JSON.stringify(t) });
}
export function deleteSupport(id) {
  _delSupport.run(id);
}

// --- Waitlist («сообщить о поступлении»: заявки на распроданные варианты) ---
const _allWaitlist = db.prepare('SELECT data FROM waitlist');
const _upWaitlist = db.prepare('INSERT INTO waitlist (id, data) VALUES (@id, @data) ON CONFLICT(id) DO UPDATE SET data=excluded.data');
const _delWaitlist = db.prepare('DELETE FROM waitlist WHERE id = ?');
export function getAllWaitlist() {
  return _allWaitlist.all().map((r) => JSON.parse(r.data));
}
export function saveWaitlist(w) {
  _upWaitlist.run({ id: w.id, data: JSON.stringify(w) });
}
export function deleteWaitlist(id) {
  _delWaitlist.run(id);
}

// --- Settings (key/value: admin password hash, etc.) ---
const _getSetting = db.prepare('SELECT value FROM settings WHERE key = ?');
const _setSetting = db.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value');
export function getSetting(key) {
  const r = _getSetting.get(key);
  return r ? r.value : null;
}
export function setSetting(key, value) {
  _setSetting.run(key, String(value));
}

export default db;
