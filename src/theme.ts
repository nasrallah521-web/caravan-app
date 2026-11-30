/** Caravan brand: dark green + gold + sand. */
export const colors = {
  green: '#0E3B32',
  greenDeep: '#0A2E26',
  greenLine: '#2A5A4F',
  gold: '#D4A84B',
  goldLight: '#E9C46A',
  sand: '#F4EBD6',
  sandMuted: '#CFC6B0',
  white: '#FFFFFF',
  ink: '#14231F',
  inkMuted: '#5B6B66',
  bg: '#FBF8F1',
  card: '#FFFFFF',
  border: '#E6DFCC',
  danger: '#B3261E',
  success: '#1E7A4C',
} as const;

export const fonts = {
  brand: 'Montserrat_800ExtraBold',
  brandSemi: 'Montserrat_600SemiBold',
  arabic: 'IBMPlexSansArabic_400Regular',
  arabicBold: 'IBMPlexSansArabic_600SemiBold',
} as const;

export const radius = { sm: 10, md: 14, lg: 20 } as const;
export const space = (n: number) => n * 4;
