/**
 * A trip can need several bookings: one per vehicle, and one more set for the
 * way back. Each vehicle is its own booking so each gets its own captain.
 * They share a `groupId`.
 */
import { store } from './store';
import type { Booking } from './types';

export type NewBooking = Omit<Booking, 'id' | 'createdAt' | 'captain'>;

export async function createTrip(parts: NewBooking[]): Promise<Booking[]> {
  const groupId = parts.length > 1 ? `G${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}` : undefined;
  const made: Booking[] = [];
  try {
    for (const p of parts) made.push(await store.createBooking({ ...p, groupId }));
    return made;
  } catch (e) {
    // All or nothing: never leave the customer with half a trip.
    await cancelTrip(made).catch(() => {});
    throw e;
  }
}

/** Cancels one by one: the demo store rewrites its whole list on every change. */
export async function cancelTrip(parts: Booking[]) {
  let failed: unknown = null;
  for (const b of parts) {
    try {
      await store.cancelBooking(b.id);
    } catch (e) {
      failed ??= e; // still try the rest
    }
  }
  if (failed) throw failed;
}

/** All bookings of the same trip, outbound first. */
export function sameTrip(all: Booking[], b: Booking): Booking[] {
  if (!b.groupId) return [b];
  return all
    .filter((x) => x.groupId === b.groupId)
    .sort((x, y) => Number(x.leg === 'return') - Number(y.leg === 'return') || (x.vehicleNo ?? 1) - (y.vehicleNo ?? 1));
}
