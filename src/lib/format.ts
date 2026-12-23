import { loc } from '@/i18n';

import { cairoLabel } from './cairoTime';
import type { AppSettings, Booking, Currency, Destination } from './types';

/** Keeps dates like 2026-12-24 14:30 in order inside Arabic and Hebrew text. */
export const ltr = (s: string) => (s ? `\u2066${s}\u2069` : '');

export function money(amount: number, c: Pick<Currency, 'code' | 'symbol'>): string {
  const n = Math.round(amount).toLocaleString('en-US');
  return c.code === 'EGP' ? `${n} ${c.symbol}` : `${c.symbol} ${n}`;
}

export function destinationLabel(settings: AppSettings, d: Destination, lang?: string): string {
  if (d.kind === 'place') return loc(settings.places.find((p) => p.id === d.placeId)?.name, lang);
  if (d.kind === 'route') return loc(settings.fixedRoutes.find((r) => r.id === d.routeId)?.name, lang);
  return d.address;
}

export function bookingAmount(b: Booking, currencies: Currency[]): string | null {
  if (b.amountInCurrency == null) return null;
  const c = currencies.find((x) => x.code === b.currency) ?? { code: b.currency, symbol: b.currency };
  return money(b.amountInCurrency, c);
}

/** Trip time as shown to everyone: Cairo local time. */
export const shortDate = (iso: string | null) => ltr(cairoLabel(iso));
