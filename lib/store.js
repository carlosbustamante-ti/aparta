// Almacenamiento: Postgres si hay DATABASE_URL (persistente en Render); si no, archivo JSON local.
// Se guarda todo el estado como un documento JSON (suficiente para un negocio de demo).
import fs from 'node:fs';
import path from 'node:path';

const DEFAULT = {
  business: {
    name: 'Barbería El Compa',
    slug: 'elcompa',
    whatsapp: '525512345678',
    address: 'Av. Siempre Viva 123, CDMX',
    open: '10:00',
    close: '19:00',
    days: [1, 2, 3, 4, 5, 6], // 0=dom … 6=sáb
    holdMinutes: 15,
  },
  services: [
    { id: 'corte', name: 'Corte clásico', minutes: 45, price: 250, deposit: 50 },
    { id: 'barba', name: 'Arreglo de barba', minutes: 30, price: 180, deposit: 40 },
    { id: 'combo', name: 'Corte + barba', minutes: 75, price: 380, deposit: 80 },
  ],
  bookings: [],
  webhookIds: [],
};

const URL = process.env.DATABASE_URL;
let pool = null;
let loaded = null;

if (URL) {
  const { default: pg } = await import('pg');
  pool = new pg.Pool({ connectionString: URL, ssl: /localhost|127\.0\.0\.1/.test(URL) ? false : { rejectUnauthorized: false }, max: 3 });
  await pool.query('CREATE TABLE IF NOT EXISTS aparta_state (id int PRIMARY KEY, doc jsonb NOT NULL, updated_at timestamptz NOT NULL DEFAULT now())');
  const r = await pool.query('SELECT doc FROM aparta_state WHERE id = 1');
  loaded = r.rows[0]?.doc || null;
  console.log('[store] Postgres', loaded ? '(estado cargado)' : '(nuevo)');
} else {
  const DIR = process.env.DATA_DIR || path.resolve('data');
  fs.mkdirSync(DIR, { recursive: true });
  try { loaded = JSON.parse(fs.readFileSync(path.join(DIR, 'db.json'), 'utf8')); } catch { loaded = null; }
  console.log('[store] archivo JSON local');
}

const db = { ...structuredClone(DEFAULT), ...(loaded || {}) };
export const defaults = DEFAULT;

let timer = null, writing = Promise.resolve();
export function save() {
  clearTimeout(timer);
  timer = setTimeout(() => {
    const doc = JSON.stringify(db);
    writing = writing.then(async () => {
      try {
        if (pool) {
          await pool.query('INSERT INTO aparta_state (id, doc) VALUES (1, $1) ON CONFLICT (id) DO UPDATE SET doc = EXCLUDED.doc, updated_at = now()', [doc]);
        } else {
          const DIR = process.env.DATA_DIR || path.resolve('data');
          const file = path.join(DIR, 'db.json');
          fs.writeFileSync(file + '.tmp', doc);
          fs.renameSync(file + '.tmp', file);
        }
      } catch (e) { console.error('[store] no se pudo guardar', e.message); }
    });
  }, 150);
}

export default db;
