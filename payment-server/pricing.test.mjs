import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { pricePaise } from './pricing.mjs';

const fares = JSON.parse(readFileSync(new URL('../data/fares.json', import.meta.url), 'utf8'));

test('single fare comes straight from the chart, in paise', () => {
  const e = fares.matrix.find((x) => x.from !== x.to);
  assert.equal(pricePaise(fares, e.from, e.to, 'single'), e.fare_inr * 100);
});

test('return = both directions minus the published discount', () => {
  const out = fares.matrix.find((x) => x.from === 'aiims' && x.to === 'subhash-nagar');
  const back = fares.matrix.find((x) => x.from === 'subhash-nagar' && x.to === 'aiims');
  const pct = fares.discounts.return_journey_ticket_pct;
  assert.equal(pricePaise(fares, 'aiims', 'subhash-nagar', 'return'), Math.round((out.fare_inr + back.fare_inr) * 100 * (1 - pct / 100)));
});

test('no price for closed or identical stations, or unknown ticket types', () => {
  assert.equal(pricePaise(fares, 'aiims', 'piplani', 'single'), null);
  assert.equal(pricePaise(fares, 'aiims', 'aiims', 'single'), null);
  assert.equal(pricePaise(fares, 'aiims', 'subhash-nagar', 'monthly'), null);
});
