/**
 * ESTORA — Modern Luxury Editorial Design Tokens
 * Canonical source of truth matching estora_design_system.md
 */

export const estoraColors = {
  warmIvory: '#F6F3ED',
  softWhite: '#FFFFFF',
  charcoal: '#22221F',
  deepBlack: '#141412',
  mutedGold: '#B69A62',
  onMutedGold: '#141412',
  warmGray: '#89867F',
  borderSand: '#E7E2D8',
  goldTint: '#FFEFD5',
  goldDeep: '#725B29',
  success: '#3B5E49',
  onSuccess: '#FFFFFF',
  error: '#BA1A1A',
  onError: '#FFFFFF',
  light: {
    primary: '#22221F',
    onPrimary: '#F6F3ED',
    secondary: '#B69A62',
    onSecondary: '#141412',
    surface: '#F6F3ED',
    surfaceContainer: '#FFFFFF',
    surfaceContainerLow: '#F3F0EA',
    surfaceContainerHigh: '#E7E2D8',
    onSurface: '#22221F',
    onSurfaceVariant: '#5F5E5A',
    outline: '#E7E2D8',
    outlineVariant: '#C9C6C1',
  },
  dark: {
    primary: '#B69A62',
    onPrimary: '#141412',
    secondary: '#F6F3ED',
    onSecondary: '#141412',
    surface: '#141412',
    surfaceContainer: '#22221F',
    surfaceContainerLow: '#1C1C19',
    surfaceContainerHigh: '#31302D',
    onSurface: '#F6F3ED',
    onSurfaceVariant: '#ADABA6',
    outline: '#31302D',
    outlineVariant: '#474743',
  },
} as const;

export const estoraMotion = {
  easings: {
    cinematic: [0.16, 1, 0.3, 1] as const,
    micro: [0.2, 0, 0, 1] as const,
  },
  durations: {
    microFeedback: 0.22,
    cardHover: 0.5,
    surfaceEnter: 0.6,
    cinematicReveal: 0.95,
  },
} as const;

export const estoraSpacing = {
  containerMaxWidth: 1360,
  pageMarginDesktop: 64,
  pageMarginMobile: 20,
  sectionSm: 64,
  sectionLg: 96,
  sectionXl: 128,
} as const;

export const estoraElevation = {
  floatingPanelShadow: '0 24px 64px -16px rgba(20, 20, 18, 0.12)',
} as const;

export function formatEGP(amount: number, locale: 'en' | 'ar' = 'en', compact = false): string {
  if (!Number.isFinite(amount)) return locale === 'ar' ? 'غير متاح' : 'Upon Request';
  if (compact && amount >= 1_000_000) {
    const millions = (amount / 1_000_000).toFixed(amount % 1_000_000 === 0 ? 0 : 1);
    return locale === 'ar' ? `${millions} مليون ج.م` : `EGP ${millions}M`;
  }
  const formatted = new Intl.NumberFormat(locale === 'ar' ? 'ar-EG' : 'en-US', {
    maximumFractionDigits: 0,
  }).format(Math.round(amount));
  return locale === 'ar' ? `${formatted} ج.م` : `EGP ${formatted}`;
}

export function formatResidenceSpecs(
  bedrooms: number,
  bathrooms: number,
  areaSqm: number,
  locale: 'en' | 'ar' = 'en',
): string {
  const area = new Intl.NumberFormat(locale === 'ar' ? 'ar-EG' : 'en-US', {
    maximumFractionDigits: 0,
  }).format(Math.round(areaSqm));
  if (locale === 'ar') {
    return `${bedrooms} غرف · ${bathrooms} حمام · ${area} م²`;
  }
  return `${bedrooms} Beds · ${bathrooms} Baths · ${area} sqm`;
}
