/**
 * Caravan brand, "Red Sea": bright turquoise + coral orange on a light
 * sea-mist page. Token names are historical: `green*` = the turquoise
 * primary, `gold*` = the coral accent, `sand` = text on the primary.
 */
export const colors = {
  green: '#0AA6B8',
  greenDeep: '#078797',
  greenSoft: '#19BACB',
  greenLine: '#6CCFDB',
  greenTint: '#DDF3F6',
  gold: '#FF8A3D',
  goldLight: '#FFA866',
  goldDeep: '#C2540F',
  sand: '#FFFFFF',
  sandMuted: '#D9F3F6',
  white: '#FFFFFF',
  ink: '#10313A',
  /** Text on the coral accent. */
  onAccent: '#2A1606',
  inkMuted: '#5A6E74',
  bg: '#EEFAFB',
  card: '#FFFFFF',
  border: '#D6EAED',
  danger: '#A8372E',
  success: '#2E7D57',
} as const;

export const goldGradient = [colors.goldLight, colors.gold, colors.goldDeep] as const;
export const greenGradient = [colors.greenSoft, colors.green, colors.greenDeep] as const;

export const shadow = {
  shadowColor: '#0B5A66',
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
