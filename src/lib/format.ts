import { loc } from '@/i18n';

import type { AppSettings, Booking, Currency, Destination } from './types';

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

export function shortDate(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
