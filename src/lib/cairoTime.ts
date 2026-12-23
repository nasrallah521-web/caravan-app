/**
 * Trip times are always Cairo local time, whatever time zone the traveller's
 * phone is set to (people book from Tokyo or London before they fly).
 */
const TZ = 'Africa/Cairo';

type Parts = { y: number; mo: number; d: number; h: number; mi: number };

function cairoParts(ms: number): Parts {
  const out: Record<string, number> = {};
  const fmt = new Intl.DateTimeFormat('en-US', {
    timeZone: TZ,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
  for (const p of fmt.formatToParts(new Date(ms))) out[p.type] = Number(p.value);
  return { y: out.year, mo: out.month, d: out.day, h: out.hour % 24, mi: out.minute };
}

const asUtc = (p: Parts) => Date.UTC(p.y, p.mo - 1, p.d, p.h, p.mi);

/** "2026-12-24" + "14:30" in Cairo -> ISO instant. `null` if it isn't a real date and time. */
export function cairoToIso(date: string, time: string): string | null {
  const d = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date.trim());
  const t = /^(\d{1,2}):(\d{2})$/.exec(time.trim());
  if (!d || !t) return null;
  const want: Parts = { y: +d[1], mo: +d[2], d: +d[3], h: +t[1], mi: +t[2] };
  const wall = asUtc(want);
  const check = new Date(wall);
  // Rejects things like 2026-02-31 or 25:00, which Date.UTC would roll over.
  if (check.getUTCMonth() + 1 !== want.mo || check.getUTCDate() !== want.d || want.h > 23 || want.mi > 59) return null;
  let ms = wall;
  // Second pass settles the offset around daylight-saving changes.
  for (let i = 0; i < 2; i++) ms = wall - (asUtc(cairoParts(ms)) - ms);
  return new Date(ms).toISOString();
}

/** ISO instant -> "2026-12-24 14:30" in Cairo. */
export function cairoLabel(iso: string | null): string {
  if (!iso) return '';
  const ms = new Date(iso).getTime();
  if (Number.isNaN(ms)) return '';
  const p = cairoParts(ms);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${p.y}-${pad(p.mo)}-${pad(p.d)} ${pad(p.h)}:${pad(p.mi)}`;
}
