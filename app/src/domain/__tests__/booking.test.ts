import { formatInr, pricePaise, ticketQrPayload, type DemoTicket } from '../booking';
import { fares } from '../data';

describe('booking prices (must match payment-server/pricing.mjs)', () => {
  test('single = published fare in paise', () => {
    const e = fares.matrix.find((x) => x.from === 'aiims' && x.to === 'mp-nagar')!;
    expect(pricePaise(fares, 'aiims', 'mp-nagar', 'single')).toBe(e.fare_inr * 100);
  });

  test('return applies the published discount to both directions (incl. the asymmetric pair)', () => {
    const a = fares.matrix.find((x) => x.from === 'mp-nagar' && x.to === 'drm-office')!.fare_inr;
    const b = fares.matrix.find((x) => x.from === 'drm-office' && x.to === 'mp-nagar')!.fare_inr;
    const pct = fares.discounts.return_journey_ticket_pct;
    expect(pricePaise(fares, 'mp-nagar', 'drm-office', 'return')).toBe(Math.round((a + b) * 100 * (1 - pct / 100)));
  });

  test('no price for closed stations or the same station', () => {
    expect(pricePaise(fares, 'aiims', 'piplani', 'single')).toBeNull();
    expect(pricePaise(fares, 'aiims', 'aiims', 'single')).toBeNull();
  });

  test('rupee formatting', () => {
    expect(formatInr(3000)).toBe('₹30');
    expect(formatInr(4750)).toBe('₹47.50');
  });

  test('QR payload is always marked as demo', () => {
    const t: DemoTicket = { id: 'x', from: 'aiims', to: 'mp-nagar', type: 'single', amountPaise: 3000, issuedAt: '2026-11-30T10:00:00Z', orderId: 'o', paymentId: 'p', sig: 's', demo: true };
    expect(JSON.parse(ticketQrPayload(t)).DEMO_NOT_VALID_FOR_TRAVEL).toBe(true);
  });
});
