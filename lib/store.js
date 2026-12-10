// Almacenamiento simple en archivo JSON (suficiente para el hackatón).
import fs from 'node:fs';
import path from 'node:path';

const DIR = process.env.DATA_DIR || path.resolve('data');
const FILE = path.join(DIR, 'db.json');
fs.mkdirSync(DIR, { recursive: true });

const DEFAULT = {
  business: {
    name: 'Barbería El Compa',
    slug: 'elcompa',
    whatsapp: '5215500000000',
    address: 'Av. Siempre Viva 123, CDMX',
    open: '10:00',
    close: '19:00',
    days: [1, 2, 3, 4, 5, 6], // lun–sáb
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

let db;
try { db = JSON.parse(fs.readFileSync(FILE, 'utf8')); } catch { db = structuredClone(DEFAULT); }
db = { ...structuredClone(DEFAULT), ...db };

let timer = null;
export function save() {
  clearTimeout(timer);
  timer = setTimeout(() => {
    const tmp = FILE + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(db, null, 2));
    fs.renameSync(tmp, FILE);
  }, 50);
}

export default db;
