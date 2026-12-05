// Bhopal Metro DEMO payment server (Razorpay TEST mode).
//
// Why a server: the Razorpay key secret must never ship inside the app, the price must be
// computed here (so a modified app cannot pay Rs 1 for a Rs 40 ticket), and the payment
// signature must be verified here before a ticket is issued.
//
// Tickets issued by this server are DEMO tickets and are NOT valid for travel.
// Zero dependencies: Node 18+.
import { createHmac, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { networkInterfaces } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { pricePaise } from './pricing.mjs';

const here = dirname(fileURLToPath(import.meta.url));

// --- config: .env next to this file, or real environment variables ---
const envFile = join(here, '.env');
if (existsSync(envFile)) {
  for (const line of readFileSync(envFile, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (m && !(m[1] in process.env)) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
}
const KEY_ID = process.env.RAZORPAY_KEY_ID ?? '';
const KEY_SECRET = process.env.RAZORPAY_KEY_SECRET ?? '';
const PORT = Number(process.env.PORT || 4000);
const TICKET_SECRET = process.env.TICKET_SECRET || randomBytes(32).toString('hex');
const FARES_PATH = process.env.FARES_PATH || join(here, '..', 'data', 'fares.json');

if (!KEY_ID.startsWith('rzp_test_')) {
  console.error('RAZORPAY_KEY_ID must be a TEST key (starts with rzp_test_). This demo server refuses live keys.');
  process.exit(1);
}
if (!KEY_SECRET || KEY_SECRET.startsWith('xxxx')) {
  console.error('RAZORPAY_KEY_SECRET is missing. Copy .env.example to .env and fill in your test keys.');
  process.exit(1);
}

const fares = JSON.parse(readFileSync(FARES_PATH, 'utf8'));
/** Orders created by this server: orderId -> details. In memory only (demo). */
const orders = new Map();

// --- helpers ---
function expectedSignature(orderId, paymentId) {
  return createHmac('sha256', KEY_SECRET).update(`${orderId}|${paymentId}`).digest('hex');
}
function safeEqual(a, b) {
  const x = Buffer.from(String(a));
  const y = Buffer.from(String(b));
  return x.length === y.length && timingSafeEqual(x, y);
}
function signTicket(t) {
  const body = [t.id, t.from, t.to, t.type, t.amountPaise, t.issuedAt, 'DEMO'].join('|');
  return createHmac('sha256', TICKET_SECRET).update(body).digest('hex').slice(0, 32);
}
function send(res, [status, obj]) {
  res.writeHead(status, { 'content-type': 'application/json' });
  res.end(JSON.stringify(obj));
}
async function readJson(req) {
  let raw = '';
  for await (const chunk of req) {
    raw += chunk;
    if (raw.length > 10_000) throw new Error('body too large');
  }
  return raw ? JSON.parse(raw) : {};
}

// --- routes ---
async function createOrder({ from, to, type }) {
  const amount = pricePaise(fares, from, to, type);
  if (amount === null) return [400, { error: 'No published fare for this journey.' }];

  const r = await fetch('https://api.razorpay.com/v1/orders', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      authorization: 'Basic ' + Buffer.from(`${KEY_ID}:${KEY_SECRET}`).toString('base64'),
    },
    body: JSON.stringify({ amount, currency: 'INR', receipt: `demo-${Date.now()}`, notes: { from, to, type, demo: 'true' } }),
  });
  const data = await r.json();
  if (!r.ok) return [502, { error: 'Razorpay order creation failed', detail: data?.error?.description }];
  orders.set(data.id, { from, to, type, amount, paid: false });
  return [200, { orderId: data.id, amountPaise: amount, currency: 'INR', keyId: KEY_ID, testMode: true }];
}

function verifyPayment({ orderId, paymentId, signature }) {
  const order = orders.get(orderId);
  if (!order) return [404, { verified: false, error: 'Unknown order.' }];
  if (order.paid) return [409, { verified: false, error: 'Order already used.' }];
  // Signature is computed with OUR stored order id (Razorpay guidance), never trusted from the client alone.
  if (!signature || !safeEqual(expectedSignature(orderId, paymentId), signature)) {
    return [400, { verified: false, error: 'Signature mismatch: payment rejected.' }];
  }
  order.paid = true;
  const ticket = {
    id: randomUUID(),
    from: order.from,
    to: order.to,
    type: order.type,
    amountPaise: order.amount,
    issuedAt: new Date().toISOString(),
    orderId,
    paymentId,
    demo: true,
  };
  return [200, { verified: true, ticket: { ...ticket, sig: signTicket(ticket) } }];
}

const server = createServer(async (req, res) => {
  try {
    if (req.method === 'GET' && req.url === '/health') return send(res, [200, { ok: true, testMode: true }]);
    if (req.method === 'POST' && req.url === '/orders') return send(res, await createOrder(await readJson(req)));
    if (req.method === 'POST' && req.url === '/verify') return send(res, verifyPayment(await readJson(req)));
    send(res, [404, { error: 'Not found' }]);
  } catch (e) {
    send(res, [500, { error: 'Server error', detail: String(e?.message ?? e) }]);
  }
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`Bhopal Metro DEMO payment server (Razorpay TEST mode) on port ${PORT}`);
  const ips = Object.values(networkInterfaces())
    .flat()
    .filter((i) => i && i.family === 'IPv4' && !i.internal)
    .map((i) => i.address);
  for (const ip of ips) console.log(`  For app/.env:  EXPO_PUBLIC_PAYMENT_API_URL=http://${ip}:${PORT}`);
});
