/**
 * Caravan brand: deep green + soft gold on warm ivory.
 * Calm, low-glare colours: no pure black text, no pure white page.
 */
export const colors = {
  green: '#0F3D33',
  greenDeep: '#0A2C25',
  greenSoft: '#1D5546',
  greenLine: '#2A5A4F',
  greenTint: '#E8F0EC',
  gold: '#C9A04A',
  goldLight: '#E3C578',
  goldDeep: '#A87F2C',
  sand: '#F4EBD6',
  sandMuted: '#CFC6B0',
  white: '#FFFFFF',
  ink: '#1C2B27',
  inkMuted: '#66746F',
  bg: '#F5F3EE',
  card: '#FFFFFF',
  border: '#E4DFD3',
  danger: '#A8372E',
  success: '#2E7D57',
} as const;

export const goldGradient = [colors.goldLight, colors.gold, colors.goldDeep] as const;
export const greenGradient = [colors.greenSoft, colors.green, colors.greenDeep] as const;

export const shadow = {
  shadowColor: '#0A2C25',
  shadowOpacity: 0.1,
  shadowRadius: 16,
  shadowOffset: { width: 0, height: 6 },
  elevation: 4,
} as const;

export const fonts = {
  brand: 'Montserrat_800ExtraBold',
  brandSemi: 'Montserrat_600SemiBold',
  arabic: 'IBMPlexSansArabic_400Regular',
  arabicBold: 'IBMPlexSansArabic_600SemiBold',
} as const;

export const radius = { sm: 10, md: 14, lg: 20 } as const;
export const space = (n: number) => n * 4;
