/**
 * Pure pricing logic. No React, no network, so it can be unit-tested and later
 * reused by a Supabase Edge Function to compute the authoritative price.
 */
import type { AppSettings, Currency, Destination, Quote, VehicleClass } from './types';

const round2 = (n: number) => Math.round(n * 100) / 100;

export function commissionPct(settings: AppSettings, classId: string): number {
  return settings.commission.byClass[classId] ?? settings.commission.defaultPct;
}

/**
 * Meter price: trip opening + km × rate, at least the class minimum fare,
 * plus tolls and airport parking (passed through to the vehicle, no commission).
 */
export function quoteByKm(
  settings: AppSettings,
  classId: string,
  km: number,
  tolls: number,
): Quote | null {
  const p = settings.pricing[classId];
  if (!p) return null;
  const distance = round2(km * p.perKm);
  const fare = p.base + distance;
  const minFareTopUp = round2(Math.max(0, p.minFare - fare));
  const fareTotal = fare + minFareTopUp;
  const parking = settings.airportParkingFee;
  const commissionEgp = round2((fareTotal * commissionPct(settings, classId)) / 100);
  const totalEgp = round2(fareTotal + tolls + parking);
  return {
    classId,
    totalEgp,
    commissionEgp,
    vehicleEgp: round2(totalEgp - commissionEgp),
    breakdown: { base: p.base, distance, tolls, parking, minFareTopUp },
    fixed: false,
  };
}

/** Fixed route: customer price and vehicle price both come from the admin list. */
export function quoteFixed(settings: AppSettings, classId: string, routeId: string): Quote | null {
  const route = settings.fixedRoutes.find((r) => r.id === routeId);
  const price = route?.prices[classId];
  if (!price) return null;
  return {
    classId,
    totalEgp: price.customer,
    vehicleEgp: price.vehicle,
    commissionEgp: round2(price.customer - price.vehicle),
    breakdown: { base: price.customer, distance: 0, tolls: 0, parking: 0, minFareTopUp: 0 },
    fixed: true,
  };
}

/** Quote for one vehicle of `classId`. `null` when the price can't be known yet. */
export function quote(settings: AppSettings, classId: string, dest: Destination): Quote | null {
  if (dest.kind === 'route') return quoteFixed(settings, classId, dest.routeId);
  if (dest.kind === 'place') {
    const place = settings.places.find((p) => p.id === dest.placeId);
    return place ? quoteByKm(settings, classId, place.km, place.tolls) : null;
  }
  // Unlisted address: priced by the same km logic once the distance is known
  // (maps service, see README). Until then the booking waits for a quote.
  return null;
}

/** Multiply a single-vehicle quote by the number of vehicles. */
export function scaleQuote(q: Quote, vehicles: number): Quote {
  if (vehicles === 1) return q;
  const m = (n: number) => round2(n * vehicles);
  return {
    ...q,
    totalEgp: m(q.totalEgp),
    vehicleEgp: m(q.vehicleEgp),
    commissionEgp: m(q.commissionEgp),
    breakdown: {
      base: m(q.breakdown.base),
      distance: m(q.breakdown.distance),
      tolls: m(q.breakdown.tolls),
      parking: m(q.breakdown.parking),
      minFareTopUp: m(q.breakdown.minFareTopUp),
    },
  };
}

/**
 * Convert EGP to the customer's currency. Rounded UP to the whole unit so the
 * platform never collects less than the EGP price.
 */
export function convert(egp: number, currency: Currency): number {
  if (currency.egpRate <= 0) throw new Error(`Bad rate for ${currency.code}`);
  if (currency.code === 'EGP') return Math.ceil(egp);
  return Math.ceil(round2(egp / currency.egpRate));
}

/** Classes that fit the group in a single vehicle, smallest first. */
export function fittingClasses(classes: VehicleClass[], pax: number, bags: number): VehicleClass[] {
  return classes
    .filter((c) => c.active && c.seats >= pax && c.bags >= bags)
    .sort((a, b) => a.seats - b.seats || a.sort - b.sort);
}

/**
 * How many vehicles of a class the group needs. Used for big groups
 * (e.g. 40 people = 2 coasters) and when the customer picks a smaller class.
 */
export function vehiclesNeeded(c: VehicleClass, pax: number, bags: number): number {
  const bySeats = Math.ceil(pax / c.seats);
  const byBags = c.bags > 0 ? Math.ceil(bags / c.bags) : bags > 0 ? Infinity : 1;
  return Math.max(1, bySeats, byBags);
}

/** The class we recommend: the smallest one that fits, else the biggest. */
export function recommendClass(classes: VehicleClass[], pax: number, bags: number): VehicleClass | null {
  const fit = fittingClasses(classes, pax, bags);
  if (fit.length) return fit[0];
  const active = classes.filter((c) => c.active).sort((a, b) => b.seats - a.seats);
  return active[0] ?? null;
}

/** Captain eligibility against the admin's rules for the chosen class. */
export function captainProblems(
  settings: AppSettings,
  p: { classId: string; modelYear: number; tourismLicenseNo: string; tourismCardNo: string },
): string[] {
  const problems: string[] = [];
  const cls = settings.classes.find((c) => c.id === p.classId);
  if (!cls) problems.push('class');
  else if (!p.modelYear || p.modelYear < cls.minModelYear) problems.push('modelYear');
  if (settings.captainRequirements.tourismLicense && !p.tourismLicenseNo.trim()) problems.push('tourismLicense');
  if (settings.captainRequirements.tourismCard && !p.tourismCardNo.trim()) problems.push('tourismCard');
  return problems;
}
