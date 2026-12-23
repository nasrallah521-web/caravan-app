/** "ms986", "MS-986", "MS 986" -> "MS986". `null` when it doesn't look like a flight number. */
export function normalizeFlight(input: string): string | null {
  const s = input.toUpperCase().replace(/[\s-]/g, '');
  // Two-character airline code (at least one letter), or a three-letter one, then 1-4 digits.
  return /^([A-Z][A-Z0-9]|[0-9][A-Z]|[A-Z]{3})\d{1,4}[A-Z]?$/.test(s) ? s : null;
}

/** Live status page for a flight. */
export const flightStatusUrl = (flightNo: string) =>
  `https://www.google.com/search?q=${encodeURIComponent(`${flightNo} flight status`)}`;
