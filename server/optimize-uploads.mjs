// One-time (re-runnable) optimiser for already-uploaded product/review photos.
//
// Shrinks every image in /uploads to WebP (width capped at MAX_W), then rewrites
// all /uploads/<name> references in the DB (products, reviews, orders) to the new
// filenames so nothing breaks. Safe to run more than once — already-optimised
// WebP files that are small enough are skipped.
//
//   node optimize-uploads.mjs            # convert + rewrite DB + delete originals
//   node optimize-uploads.mjs --dry-run  # report only, change nothing
//
// On the live server: stop the app first so files aren't in flux —
//   systemctl stop jojo && node /opt/jojo/server/optimize-uploads.mjs && systemctl start jojo
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import sharp from 'sharp';
import Database from 'better-sqlite3';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const UPLOADS_DIR = path.join(__dirname, 'uploads');
const DB_PATH = path.join(__dirname, 'data', 'jojo.db');
const MAX_W = 1400;
const QUALITY = 80;
const DRY = process.argv.includes('--dry-run');
const RASTER = new Set(['.jpg', '.jpeg', '.png', '.webp', '.gif', '.avif', '.bmp', '.tiff']);

const kb = (n) => (n / 1024).toFixed(0) + ' KB';

async function run() {
  if (!fs.existsSync(UPLOADS_DIR)) { console.log('Нет папки uploads — нечего оптимизировать.'); return; }
  const files = fs.readdirSync(UPLOADS_DIR).filter((f) => RASTER.has(path.extname(f).toLowerCase()));
  if (!files.length) { console.log('В uploads нет изображений.'); return; }

  const rename = {};            // oldName -> newName (when the file name changes)
  const toDelete = [];          // original files to remove after a successful convert
  let before = 0, after = 0, converted = 0, skipped = 0, failed = 0;

  for (const name of files) {
    const src = path.join(UPLOADS_DIR, name);
    const ext = path.extname(name).toLowerCase();
    let stat;
    try { stat = fs.statSync(src); } catch { continue; }
    before += stat.size;

    try {
      const animated = ext === '.gif';
      const meta = await sharp(src, animated ? { animated: true } : {}).metadata();
      const needsResize = meta.width && meta.width > MAX_W;

      // Already a reasonably-sized webp → leave it as is.
      if (ext === '.webp' && !needsResize) { skipped++; after += stat.size; continue; }

      const base = name.slice(0, -ext.length);
      const newName = ext === '.webp' ? name : `${base}.webp`;
      const tmp = path.join(UPLOADS_DIR, `.tmp-${newName}`);

      if (DRY) {
        console.log(`[dry] ${name}${needsResize ? ` (${meta.width}px→${MAX_W}px)` : ''} → ${newName}`);
        converted++; continue;
      }

      let img = sharp(src, animated ? { animated: true } : {}).rotate();
      if (needsResize) img = img.resize({ width: MAX_W, withoutEnlargement: true });
      await img.webp({ quality: QUALITY }).toFile(tmp);
      const newSize = fs.statSync(tmp).size;

      // Don't bloat: if a same-name webp got bigger, keep the original.
      if (newName === name && newSize >= stat.size) { fs.unlinkSync(tmp); skipped++; after += stat.size; continue; }

      fs.renameSync(tmp, path.join(UPLOADS_DIR, newName));
      after += newSize;
      converted++;
      if (newName !== name) { rename[name] = newName; toDelete.push(src); }
      console.log(`${name} ${kb(stat.size)} → ${newName} ${kb(newSize)}`);
    } catch (e) {
      failed++; after += stat.size;
      console.warn(`! пропущен ${name}: ${e.message}`);
    }
  }

  // Rewrite every /uploads/<old> reference in the DB to its new filename.
  let rowsChanged = 0;
  const renames = Object.keys(rename).length;
  if (renames && !DRY) {
    const db = new Database(DB_PATH);
    const rewrite = (val) =>
      val.replace(/\/uploads\/([A-Za-z0-9._-]+)/g, (m, fn) => (rename[fn] ? '/uploads/' + rename[fn] : m));
    for (const table of ['products', 'reviews', 'orders']) {
      const rows = db.prepare(`SELECT rowid, data FROM ${table}`).all();
      const upd = db.prepare(`UPDATE ${table} SET data = ? WHERE rowid = ?`);
      const tx = db.transaction((rs) => {
        for (const r of rs) {
          const next = rewrite(r.data);
          if (next !== r.data) { upd.run(next, r.rowid); rowsChanged++; }
        }
      });
      tx(rows);
    }
    db.close();
    // Remove the now-unreferenced originals.
    for (const f of toDelete) { try { fs.unlinkSync(f); } catch {} }
  }

  console.log('\n— Итог —');
  console.log(`Файлов: ${files.length} · сжато: ${converted} · пропущено: ${skipped} · ошибок: ${failed}`);
  console.log(`Размер: ${kb(before)} → ${kb(after)} (${before ? Math.round((1 - after / before) * 100) : 0}% меньше)`);
  if (renames) console.log(`Ссылок в БД обновлено: ${rowsChanged}${DRY ? ' (dry-run — не записано)' : ''}`);
  if (DRY) console.log('Это был dry-run — файлы и БД не изменены.');
}

run().catch((e) => { console.error(e); process.exit(1); });
