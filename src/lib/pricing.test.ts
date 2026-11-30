/// <reference types="node" />
// Run with: npm test   (uses Node's built-in test runner, no extra packages)
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { DEFAULT_SETTINGS as S } from '../config/defaults.ts';
import {
  captainProblems,
  convert,
  quote,
  quoteByKm,
  quoteFixed,
  recommendClass,
  scaleQuote,
  vehiclesNeeded,
} from './pricing.ts';

test('km price = opening + km × rate + tolls + parking', () => {
  const q = quoteByKm(S, 'sedan', 48, 30)!;
  // 100 + 48*12 = 676 fare, +30 tolls, +50 parking
  assert.equal(q.totalEgp, 756);
  assert.equal(q.commissionEgp, 101.4); // 15% of 676
  assert.equal(q.vehicleEgp, 654.6);
  assert.equal(q.fixed, false);
});

test('short trips are lifted to the minimum fare', () => {
  const q = quoteByKm(S, 'sedan', 9, 0)!;
  // 100 + 108 = 208 < 400 min
  assert.equal(q.breakdown.minFareTopUp, 192);
  assert.equal(q.totalEgp, 450);
});

test('commission can differ per class', () => {
  const s = { ...S, commission: { defaultPct: 15, byClass: { coaster: 10 } } };
  const q = quoteByKm(s, 'coaster', 50, 0)!;
  assert.equal(q.commissionEgp, 215); // 10% of 400+1750
});

test('fixed route uses the customer and vehicle prices from the list', () => {
  const q = quoteFixed(S, 'h1', 'alexandria')!;
  assert.deepEqual([q.totalEgp, q.vehicleEgp, q.commissionEgp, q.fixed], [4800, 4100, 700, true]);
});

test('unlisted address has no instant price', () => {
  assert.equal(quote(S, 'sedan', { kind: 'other', address: 'x' }), null);
});

test('currency conversion rounds up', () => {
  const usd = S.currencies.find((c) => c.code === 'USD')!;
  assert.equal(convert(756, usd), 16); // 15.12 -> 16
  assert.equal(convert(100, usd), 2);
  const egp = S.currencies.find((c) => c.code === 'EGP')!;
  assert.equal(convert(755.5, egp), 756);
});

test('recommends the smallest class that fits people and bags', () => {
  assert.equal(recommendClass(S.classes, 3, 2)!.id, 'sedan');
  assert.equal(recommendClass(S.classes, 3, 6)!.id, 'h1');
  assert.equal(recommendClass(S.classes, 10, 4)!.id, 'hiace');
  assert.equal(recommendClass(S.classes, 22, 10)!.id, 'coaster');
  assert.equal(recommendClass(S.classes, 40, 10)!.id, 'coaster');
});

test('big groups need several vehicles', () => {
  const coaster = S.classes.find((c) => c.id === 'coaster')!;
  assert.equal(vehiclesNeeded(coaster, 40, 10), 2);
  const sedan = S.classes.find((c) => c.id === 'sedan')!;
  assert.equal(vehiclesNeeded(sedan, 4, 7), 3);
  const q = scaleQuote(quoteFixed(S, 'coaster', 'sokhna')!, 2);
  assert.equal(q.totalEgp, 12000);
});

test('captain must meet the admin rules', () => {
  assert.deepEqual(
    captainProblems(S, { classId: 'h1', modelYear: 2012, tourismLicenseNo: '', tourismCardNo: 'A1' }),
    ['modelYear', 'tourismLicense'],
  );
  assert.deepEqual(
    captainProblems(S, { classId: 'h1', modelYear: 2020, tourismLicenseNo: 'L', tourismCardNo: 'C' }),
    [],
  );
});
