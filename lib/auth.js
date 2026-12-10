// Sesión del panel: cookie firmada (HMAC), HttpOnly, con expiración; contraseña con scrypt.
import crypto from 'node:crypto';
import db, { save } from './store.js';

const COOKIE = 'aparta_s';
const TTL_MS = 12 * 60 * 60 * 1000; // 12 h
const ENV_PASSWORD = process.env.ADMIN_PASSWORD || 'demo1234';
export const PASSWORD_LOCKED = process.env.DEMO_LOCK_PASSWORD === '1';

// Secreto de firma: SESSION_SECRET o uno aleatorio guardado en la base
if (!db.auth) db.auth = {};
if (!db.auth.secret) { db.auth.secret = crypto.randomBytes(32).toString('hex'); save(); }
const SECRET = process.env.SESSION_SECRET || db.auth.secret;
const ver = () => db.auth.ver || 1;

function hashPw(pw, salt = crypto.randomBytes(16).toString('hex')) {
  return { salt, hash: crypto.scryptSync(pw, salt, 32).toString('hex') };
}
export function checkPassword(pw) {
  pw = String(pw || '');
  if (db.auth.hash) {
    const h = crypto.scryptSync(pw, db.auth.salt, 32);
    return crypto.timingSafeEqual(h, Buffer.from(db.auth.hash, 'hex'));
  }
  const a = Buffer.from(pw), b = Buffer.from(ENV_PASSWORD);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
export function setPassword(pw) {
  Object.assign(db.auth, hashPw(pw), { ver: ver() + 1 }); // invalida sesiones anteriores
  save();
}

const sign = (data) => crypto.createHmac('sha256', SECRET).update(data).digest('base64url');
function makeToken() {
  const payload = Buffer.from(JSON.stringify({ exp: Date.now() + TTL_MS, v: ver() })).toString('base64url');
  return `${payload}.${sign(payload)}`;
}
function readToken(tok) {
  if (!tok || !tok.includes('.')) return null;
  const [payload, sig] = tok.split('.');
  const good = sign(payload);
  if (sig.length !== good.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(good))) return null;
  try {
    const p = JSON.parse(Buffer.from(payload, 'base64url').toString());
    return p.exp > Date.now() && p.v === ver() ? p : null;
  } catch { return null; }
}
const cookies = (req) => Object.fromEntries((req.get('cookie') || '').split(';').map(c => c.trim().split('=')).filter(x => x[0]).map(([k, ...v]) => [k, decodeURIComponent(v.join('='))]));
const secure = (req) => req.secure || req.get('x-forwarded-proto') === 'https';

export function startSession(req, res) {
  res.append('Set-Cookie', `${COOKIE}=${makeToken()}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${TTL_MS / 1000}${secure(req) ? '; Secure' : ''}`);
}
export function endSession(req, res) {
  res.append('Set-Cookie', `${COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure(req) ? '; Secure' : ''}`);
}
export function requireAdmin(req, res, next) {
  if (readToken(cookies(req)[COOKIE])) return next();
  res.status(401).json({ error: 'Tu sesión terminó. Vuelve a entrar.' });
}

// Límite de intentos: por IP, ventana deslizante
const hits = new Map();
export function rateLimit(key, max, windowMs) {
  const now = Date.now();
  const arr = (hits.get(key) || []).filter(t => now - t < windowMs);
  if (arr.length >= max) { hits.set(key, arr); return Math.ceil((windowMs - (now - arr[0])) / 60000); }
  arr.push(now); hits.set(key, arr);
  return 0;
}
export function clearLimit(key) { hits.delete(key); }
