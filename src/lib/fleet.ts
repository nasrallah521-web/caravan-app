/**
 * Which vehicles carry a group, when one isn't enough or a mix is better
 * (e.g. 30 people = 1 coaster + 1 H1). Pure logic, unit-tested.
 */
import type { VehicleClass } from './types';

/** How many vehicles of each class: { coaster: 1, h1: 1 }. */
export type Fleet = Record<string, number>;

/** One vehicle and the share of the group riding in it. */
export type FleetVehicle = { classId: string; passengers: number; bags: number };

export type FleetOption = { fleet: Fleet; vehicles: number; seats: number; price: number | null };

const count = (fleet: Fleet) => Object.values(fleet).reduce((a, b) => a + b, 0);

export const isMixed = (fleet: Fleet) => Object.values(fleet).filter((n) => n > 0).length > 1;

export const sameFleet = (a: Fleet, b: Fleet) =>
  [...new Set([...Object.keys(a), ...Object.keys(b)])].every((k) => (a[k] ?? 0) === (b[k] ?? 0));

/**
 * Every sensible combination: it carries the group, no vehicle in it is
 * unnecessary, and it uses at most one vehicle more than the minimum.
 * Cheapest first; without prices, fewest vehicles then fewest empty seats.
 */
export function fleetOptions(
  classes: VehicleClass[],
  pax: number,
  bags: number,
  /** Price of one vehicle of a class, or null when unknown. */
  priceOf: (classId: string) => number | null,
): FleetOption[] {
  const list = classes.filter((c) => c.active && c.seats > 0).sort((a, b) => b.seats - a.seats);
  if (!list.length) return [];
  const maxSeats = Math.max(...list.map((c) => c.seats));
  const maxBags = Math.max(...list.map((c) => c.bags));
  if (bags > 0 && maxBags <= 0) return [];
  const limit = Math.max(1, Math.ceil(pax / maxSeats), bags > 0 ? Math.ceil(bags / maxBags) : 1) + 1;

  const out: FleetOption[] = [];
  const counts = list.map(() => 0);
  const walk = (i: number, used: number, seats: number, room: number) => {
    if (used > 0 && seats >= pax && room >= bags) {
      const needless = list.some((c, k) => counts[k] > 0 && used > 1 && seats - c.seats >= pax && room - c.bags >= bags);
      if (!needless) {
        const fleet: Fleet = {};
        let price: number | null = 0;
        list.forEach((c, k) => {
          if (!counts[k]) return;
          fleet[c.id] = counts[k];
          const p = priceOf(c.id);
          price = p === null || price === null ? null : price + p * counts[k];
        });
        out.push({ fleet, vehicles: used, seats, price });
      }
      return; // adding more would only be needless
    }
    if (i === list.length || used === limit) return;
    counts[i]++;
    walk(i, used + 1, seats + list[i].seats, room + list[i].bags);
    counts[i]--;
    walk(i + 1, used, seats, room);
  };
  walk(0, 0, 0, 0);

  return out.sort((a, b) => {
    if (a.price !== null && b.price !== null && a.price !== b.price) return a.price - b.price;
    return a.vehicles - b.vehicles || a.seats - b.seats;
  });
}

/** Shares the group between the vehicles, keeping each within its seats and luggage room. */
export function splitGroup(classes: VehicleClass[], fleet: Fleet, pax: number, bags: number): FleetVehicle[] {
  const cars = classes
    .filter((c) => (fleet[c.id] ?? 0) > 0)
    .sort((a, b) => b.seats - a.seats)
    .flatMap((c) => Array.from({ length: fleet[c.id] }, () => ({ c, passengers: 0, bags: 0 })));

  const share = (total: number, key: 'passengers' | 'bags', room: (c: VehicleClass) => number) => {
    for (let i = 0; i < total; i++) {
      const open = cars.filter((v) => v[key] < room(v.c));
      if (!open.length) throw new Error('group does not fit these vehicles');
      open.reduce((a, b) => (b[key] / room(b.c) < a[key] / room(a.c) ? b : a))[key]++;
    }
  };
  share(pax, 'passengers', (c) => c.seats);
  share(bags, 'bags', (c) => c.bags);
  return cars.map((v) => ({ classId: v.c.id, passengers: v.passengers, bags: v.bags }));
}

export { count as fleetCount };
