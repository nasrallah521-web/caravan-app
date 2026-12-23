/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { DEFAULT_SETTINGS as S } from '../config/defaults.ts';
import { cairoLabel, cairoToIso } from './cairoTime.ts';
import { fleetOptions, splitGroup } from './fleet.ts';
import { normalizeFlight } from './flight.ts';
import { quote } from './pricing.ts';

const byKm = (id: string) => quote(S, id, { kind: 'place', placeId: 'pyramids' })!.totalEgp;
const cls = (id: string) => S.classes.find((c) => c.id === id)!;

test('30 people: a coaster and an H1 beat two coasters', () => {
  const [best] = fleetOptions(S.classes, 30, 20, byKm);
  assert.deepEqual(best.fleet, { coaster: 1, h1: 1 });
  assert.equal(best.price, byKm('coaster') + byKm('h1'));
});

test('every option carries the group, and splitting respects seats and bags', () => {
  for (const [pax, bags] of [[1, 0], [5, 9], [13, 13], [23, 5], [40, 60], [120, 240]]) {
    const options = fleetOptions(S.classes, pax, bags, byKm);
    assert.ok(options.length > 0);
    for (const o of options) {
      const cars = splitGroup(S.classes, o.fleet, pax, bags);
      assert.equal(cars.length, o.vehicles);
      assert.equal(cars.reduce((n, v) => n + v.passengers, 0), pax);
      assert.equal(cars.reduce((n, v) => n + v.bags, 0), bags);
      // The server recomputes vehicles per booking, so each part must fit one vehicle.
      for (const v of cars) assert.ok(v.passengers <= cls(v.classId).seats && v.bags <= cls(v.classId).bags);
    }
  }
});

test('without prices, fewest vehicles come first', () => {
  const options = fleetOptions(S.classes, 30, 0, () => null);
  assert.equal(options[0].vehicles, 2);
  assert.equal(options[0].price, null);
});

test('inactive classes are never offered', () => {
  const classes = S.classes.map((c) => (c.id === 'coaster' ? { ...c, active: false } : c));
  assert.ok(fleetOptions(classes, 30, 0, byKm).every((o) => !o.fleet.coaster));
});

test('trip times are Cairo time, winter and summer', () => {
  assert.equal(cairoToIso('2026-12-24', '14:30'), '2026-12-24T12:30:00.000Z');
  assert.equal(cairoToIso('2027-07-10', '14:30'), '2027-07-10T11:30:00.000Z');
  assert.equal(cairoLabel('2026-12-24T12:30:00.000Z'), '2026-12-24 14:30');
  assert.equal(cairoLabel('2026-12-24T22:00:00.000Z'), '2026-12-25 00:00');
  assert.equal(cairoToIso('2026-02-31', '10:00'), null);
  assert.equal(cairoToIso('2026-12-24', '25:00'), null);
});

test('flight numbers are cleaned up and checked', () => {
  assert.equal(normalizeFlight(' ms 986 '), 'MS986');
  assert.equal(normalizeFlight('U2-8901'), 'U28901');
  assert.equal(normalizeFlight('hello'), null);
  assert.equal(normalizeFlight('986'), null);
});
