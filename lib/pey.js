// Cliente mínimo del API de pey (https://api.pey.mx).
// Montos en pesos decimales. Autenticación Bearer. Sin sandbox: producción real.
// Si no hay PEY_API_KEY, funciona en modo MOCK para desarrollo local (no válido para la entrega).

const BASE = process.env.PEY_BASE_URL || 'https://api.pey.mx';
const KEY = process.env.PEY_API_KEY || '';
export const MOCK = !KEY;

class PeyError extends Error {
  constructor(status, body) {
    const e = body?.error || {};
    super(`pey ${status}: ${e.type || 'ERROR'} ${e.message || ''}`.trim());
    this.status = status;
    this.type = e.type;
    this.requestId = e.requestId;
  }
}

async function call(method, path, body) {
  const res = await fetch(BASE + path, {
    method,
    headers: {
      Authorization: `Bearer ${KEY}`,
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(15000),
  });
  const text = await res.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = { raw: text }; }
  if (!res.ok) {
    const err = new PeyError(res.status, data);
    console.error('[pey]', method, path, err.message, 'requestId=', err.requestId);
    throw err;
  }
  return data;
}

// ---- Mock en memoria (solo desarrollo) ----
const mockTx = new Map();
function mockId(n = 10) { return [...crypto.getRandomValues(new Uint8Array(n))].map(b => (b % 16).toString(16)).join(''); }

/** Cobro CoDi por QR. Devuelve { id (IDC), qrString, qrImage } */
export async function createQr({ amount, concept, expiration = 900, numRef, metadata }) {
  if (MOCK) {
    const id = mockId();
    mockTx.set(id, { id: 'tx_' + id, status: 'PENDING', amount, payableType: 'API_CODI_QR', payableId: id, metadata });
    return { id, qrString: JSON.stringify({ TYP: 20, v: { DEV: 'MOCK' }, ic: { IDC: id, MONTO: amount } }), qrImage: null };
  }
  return call('POST', '/codi/qr', {
    amount, concept, expiration, numRef, generateImage: true, metadata,
    ...(process.env.PEY_BANK_ACCOUNT_ID ? { bankAccountId: process.env.PEY_BANK_ACCOUNT_ID } : {}),
  });
}

/** Cobro CoDi por notificación push al celular (10 dígitos). Devuelve { transactionId, codiId } */
export async function createPush({ amount, phoneNumber, concept, expiration = 900, numRef, metadata }) {
  if (MOCK) {
    const transactionId = 'tx_' + mockId(13);
    mockTx.set(transactionId, { id: transactionId, status: 'PENDING', amount, payableType: 'API_CODI_PN', metadata });
    return { transactionId, codiId: mockId(10) };
  }
  return call('POST', '/codi/pn', {
    amount, phoneNumber, concept, expiration, numRef, metadata,
    ...(process.env.PEY_BANK_ACCOUNT_ID ? { bankAccountId: process.env.PEY_BANK_ACCOUNT_ID } : {}),
  });
}

/** Transacciones de un QR (PENDING o PAID) */
export async function qrTransactions(idc) {
  if (MOCK) { const t = mockTx.get(idc); return { items: t ? [t] : [], nextToken: null }; }
  return call('GET', `/transaction/codi/qr/${encodeURIComponent(idc)}`);
}

/** Una transacción por id */
export async function getTransaction(id) {
  if (MOCK) return mockTx.get(id) || null;
  return call('GET', `/transaction/${encodeURIComponent(id)}`);
}

/** Todas las transacciones de la API key (para conciliar) */
export async function listTransactions(nextToken) {
  if (MOCK) return { items: [...mockTx.values()], nextToken: null };
  return call('GET', '/transaction/api-key' + (nextToken ? `?nextToken=${encodeURIComponent(nextToken)}` : ''));
}

/** Solo MOCK: marca pagado un cobro para probar el flujo local */
export function mockPay(key) {
  const t = mockTx.get(key);
  if (t) { t.status = 'PAID'; t.datePaid = Math.floor(Date.now() / 1000); }
  return t;
}

/** Normaliza la forma de listas (items / data / transactions) */
export function itemsOf(resp) {
  if (!resp) return [];
  if (Array.isArray(resp)) return resp;
  return resp.items || resp.data || resp.transactions || [];
}
