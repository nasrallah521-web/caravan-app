/**
 * Shared types for Caravan.
 *
 * Everything the business can change (vehicle classes, prices, commission,
 * currencies, languages, captain requirements) lives in `AppSettings`, which is
 * loaded from the admin panel (Supabase) at startup. Nothing here is a
 * hard-coded business rule.
 */

/** A translated string: { ar: '...', en: '...', ... }. `en` is the fallback. */
export type Localized = Partial<Record<string, string>> & { en: string };

export type VehicleClass = {
  id: string;
  name: Localized;
  /** Max passengers. */
  seats: number;
  /** Max large suitcases. */
  bags: number;
  /** Example models shown to the customer, e.g. "Hyundai H1". */
  examples: string;
  /** Oldest model year accepted for this class (admin setting). */
  minModelYear: number;
  sort: number;
  active: boolean;
};

/** Per-class meter pricing, all amounts in EGP. */
export type ClassPricing = {
  /** Trip opening fee. */
  base: number;
  /** Price per km. */
  perKm: number;
  /** Lowest price a trip can cost. */
  minFare: number;
};

/** An approved place with a known distance from the airport. Priced by km. */
export type Place = {
  id: string;
  name: Localized;
  /** Distance from Cairo Airport arrivals, in km. */
  km: number;
  /** Road tolls (كارتات) on the way, EGP. */
  tolls: number;
};

/** A fixed trip with a set price per class: one for the customer, one for the vehicle. */
export type FixedRoute = {
  id: string;
  name: Localized;
  prices: Record<string, { customer: number; vehicle: number }>;
};

export type Currency = {
  code: string;
  symbol: string;
  /** How many EGP one unit of this currency is worth. EGP itself is 1. */
  egpRate: number;
};

export type PaymentMethod = 'cash' | 'online';

export type AppSettings = {
  classes: VehicleClass[];
  pricing: Record<string, ClassPricing>;
  places: Place[];
  fixedRoutes: FixedRoute[];
  /** Airport garage / parking fee added to every airport pickup, EGP. */
  airportParkingFee: number;
  /** Platform commission, percent of the fare (before tolls and parking). */
  commission: { defaultPct: number; byClass: Record<string, number> };
  currencies: Currency[];
  /** Language codes offered in the app. */
  languages: string[];
  paymentMethods: PaymentMethod[];
  /** When true, "online" payment is simulated (no real gateway yet). */
  paymentTestMode: boolean;
  terminals: string[];
  captainRequirements: {
    tourismLicense: boolean;
    tourismCard: boolean;
  };
};

export type BookingStatus =
  | 'searching'
  | 'quote_pending'
  | 'accepted'
  | 'arrived'
  | 'on_trip'
  | 'completed'
  | 'cancelled';

export type Destination =
  | { kind: 'place'; placeId: string }
  | { kind: 'route'; routeId: string }
  | { kind: 'other'; address: string };

export type Quote = {
  classId: string;
  /** Total the customer pays, EGP. */
  totalEgp: number;
  /** What the vehicle owner/captain earns, EGP. */
  vehicleEgp: number;
  /** Platform commission, EGP. */
  commissionEgp: number;
  breakdown: { base: number; distance: number; tolls: number; parking: number; minFareTopUp: number };
  fixed: boolean;
};

export type Booking = {
  id: string;
  createdAt: string;
  status: BookingStatus;
  timing: 'later' | 'now';
  /** pickup = from the airport (default), dropoff = to the airport. */
  direction?: 'pickup' | 'dropoff';
  pickupAt: string | null;
  flightNo: string;
  terminal: string;
  destination: Destination;
  destinationLabel: string;
  passengers: number;
  bags: number;
  classId: string;
  vehicles: number;
  quote: Quote | null;
  currency: string;
  amountInCurrency: number | null;
  paymentMethod: PaymentMethod;
  customerName: string;
  customerPhone: string;
  notes: string;
  captain: { name: string; phone: string; plate: string; vehicle: string } | null;
  /** Name the captain shows on the welcome sign. Falls back to `customerName`. */
  signName?: string;
  /** Shared by the bookings of one trip (several vehicles and/or the way back). */
  groupId?: string;
  leg?: 'outbound' | 'return';
  /** This booking is vehicle `vehicleNo` of `vehiclesInLeg`. */
  vehicleNo?: number;
  vehiclesInLeg?: number;
};

/** Every captain + vehicle starts as `pending` and only an admin can approve it. */
export type ApprovalStatus = 'pending' | 'approved' | 'rejected';

export type CaptainProfile = {
  approval: ApprovalStatus;
  /** Admin's note when rejecting (e.g. "license photo unclear"). */
  approvalNote?: string;
  name: string;
  phone: string;
  classId: string;
  vehicleModel: string;
  modelYear: number;
  plate: string;
  tourismLicenseNo: string;
  tourismCardNo: string;
};

/** A captain application as the admin sees it. */
export type CaptainRecord = CaptainProfile & { id: string; createdAt: string };
