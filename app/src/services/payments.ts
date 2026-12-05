import type { DemoTicket, TicketType } from '@/domain/booking';

/** URL of payment-server (Razorpay TEST mode). Set in app/.env, e.g. http://192.168.1.5:4000 */
export const PAYMENT_API_URL = process.env.EXPO_PUBLIC_PAYMENT_API_URL ?? '';

export interface CreatedOrder {
  orderId: string;
  amountPaise: number;
  currency: 'INR';
  keyId: string;
  testMode: true;
}

async function post<T>(path: string, body: unknown): Promise<T> {
  if (!PAYMENT_API_URL) throw new Error('not_configured');
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 15000);
  try {
    const r = await fetch(`${PAYMENT_API_URL}${path}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
      signal: ctrl.signal,
    });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(data?.error ?? `HTTP ${r.status}`);
    return data as T;
  } catch (e) {
    if ((e as Error).name === 'AbortError' || (e as Error).message === 'Network request failed') throw new Error('unreachable');
    throw e;
  } finally {
    clearTimeout(timer);
  }
}

export function createOrder(from: string, to: string, type: TicketType) {
  return post<CreatedOrder>('/orders', { from, to, type });
}

export async function verifyPayment(orderId: string, paymentId: string, signature: string): Promise<DemoTicket> {
  const r = await post<{ verified: boolean; ticket: DemoTicket }>('/verify', { orderId, paymentId, signature });
  if (!r.verified) throw new Error('not_verified');
  return r.ticket;
}
