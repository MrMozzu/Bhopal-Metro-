import type { FaresFile } from './schemas';

export type TicketType = 'single' | 'return';

/**
 * Price in paise from the published MPMRCL fare chart.
 * Return = both directions' single fares minus the published return-ticket discount.
 * Must match payment-server/pricing.mjs, which is what actually charges.
 */
export function pricePaise(fares: FaresFile, from: string, to: string, type: TicketType): number | null {
  if (fares.status !== 'PUBLISHED' || from === to) return null;
  const out = fares.matrix.find((e) => e.from === from && e.to === to);
  if (!out) return null;
  if (type === 'single') return out.fare_inr * 100;
  const back = fares.matrix.find((e) => e.from === to && e.to === from);
  if (!back) return null;
  return Math.round((out.fare_inr + back.fare_inr) * 100 * (1 - fares.discounts.return_journey_ticket_pct / 100));
}

export const formatInr = (paise: number) => `₹${(paise / 100).toFixed(paise % 100 === 0 ? 0 : 2)}`;

export interface DemoTicket {
  id: string;
  from: string;
  to: string;
  type: TicketType;
  amountPaise: number;
  issuedAt: string;
  orderId: string;
  paymentId: string;
  /** Server signature over the ticket fields. */
  sig: string;
  demo: true;
}

/** QR payload. Marked DEMO so no reader could mistake it for a real ticket. */
export function ticketQrPayload(t: DemoTicket): string {
  return JSON.stringify({ v: 1, DEMO_NOT_VALID_FOR_TRAVEL: true, id: t.id, f: t.from, t: t.to, ty: t.type, a: t.amountPaise, at: t.issuedAt, s: t.sig });
}
