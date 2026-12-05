// Ticket pricing from the published MPMRCL fare chart (../data/fares.json).
// Same rules as app/src/domain/booking.ts; both are tested against the real chart.

/** Price in paise. Return = both directions' single fares minus the published return-ticket discount. */
export function pricePaise(fares, from, to, type) {
  if (fares.status !== 'PUBLISHED') return null;
  if (from === to) return null;
  const out = fares.matrix.find((e) => e.from === from && e.to === to);
  if (!out) return null;
  if (type === 'single') return out.fare_inr * 100;
  if (type === 'return') {
    const back = fares.matrix.find((e) => e.from === to && e.to === from);
    if (!back) return null;
    const pct = fares.discounts.return_journey_ticket_pct;
    return Math.round((out.fare_inr + back.fare_inr) * 100 * (1 - pct / 100));
  }
  return null;
}
