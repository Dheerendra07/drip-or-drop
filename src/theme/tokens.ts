// Design tokens generated from the Figma "Theme" collection (Dark / Light modes).
// Keep in sync with Figma page 15 Handoff. Text must use text* tokens (all pass WCAG AA).

export type ThemeName = 'dark' | 'light';

const dark = {
  bgBase: '#24070F',
  bgElevated: '#2E0A15',
  surfaceCard: 'rgba(255,255,255,0.05)',
  surfaceTrack: 'rgba(255,255,255,0.08)',
  surfaceSheet: '#2E0A15',
  surfaceField: 'rgba(255,255,255,0.06)',
  glassFill: 'rgba(255,255,255,0.08)',
  glassStroke: 'rgba(255,255,255,0.16)',
  glassLens: 'rgba(255,255,255,0.14)',
  strokeSubtle: 'rgba(255,255,255,0.08)',
  strokeTrack: 'rgba(255,255,255,0.07)',
  textPrimary: '#FFFFFF',
  textSecondary: 'rgba(255,255,255,0.72)',
  textEyebrow: '#FFD464',
  textAccent: '#FF8F8F',
  textDrop: '#A1E3FF',
  textGold: '#FFD464',
  textOnAccent: '#FFFFFF',
  textOnGold: '#24070F',
  textOnSuccess: '#062B1A',
  iconDefault: '#FFFFFF',
  iconSubtle: 'rgba(255,255,255,0.4)',
  brandDrip: '#FF5E5E',
  brandCta: '#E23C64',
  brandDeep: '#B0183D',
  brandDrop: '#A1E3FF',
  brandTimer: '#FFD464',
  brandReward: '#FECF6A',
  overlayScrim: 'rgba(11,2,5,0.62)',
  accentDripSoft: 'rgba(255,94,94,0.18)',
  accentDropSoft: 'rgba(56,182,232,0.2)',
  accentGoldSoft: 'rgba(255,184,0,0.18)',
  stateError: '#FF6B6B',
  stateSuccess: '#3DDC97',
  heatStart: '#FFD464',
  heatEnd: '#FF5E5E',
};

export type Palette = typeof dark;

const light: Palette = {
  bgBase: '#FFF6F1',
  bgElevated: '#FFFFFF',
  surfaceCard: 'rgba(255,255,255,0.75)',
  surfaceTrack: 'rgba(36,7,15,0.07)',
  surfaceSheet: '#FFFFFF',
  surfaceField: 'rgba(36,7,15,0.04)',
  glassFill: 'rgba(255,255,255,0.62)',
  glassStroke: 'rgba(36,7,15,0.1)',
  glassLens: 'rgba(255,255,255,0.9)',
  strokeSubtle: 'rgba(36,7,15,0.08)',
  strokeTrack: 'rgba(36,7,15,0.08)',
  textPrimary: '#24070F',
  textSecondary: 'rgba(36,7,15,0.72)',
  textEyebrow: '#B0183D',
  textAccent: '#B0183D',
  textDrop: '#1A6E99',
  textGold: '#7A4F00',
  textOnAccent: '#FFFFFF',
  textOnGold: '#24070F',
  textOnSuccess: '#FFFFFF',
  iconDefault: '#24070F',
  iconSubtle: 'rgba(36,7,15,0.3)',
  brandDrip: '#F04848',
  brandCta: '#E23C64',
  brandDeep: '#B0183D',
  brandDrop: '#2E9FD6',
  brandTimer: '#F2B200',
  brandReward: '#E8A800',
  overlayScrim: 'rgba(36,7,15,0.36)',
  accentDripSoft: 'rgba(255,94,94,0.14)',
  accentDropSoft: 'rgba(56,182,232,0.14)',
  accentGoldSoft: 'rgba(255,184,0,0.16)',
  stateError: '#C01F2E',
  stateSuccess: '#0B7A4D',
  heatStart: '#D92D52',
  heatEnd: '#8E0F30',
};

export const palettes: Record<ThemeName, Palette> = { dark, light };

/** Primary CTA gradient (white label ≥ 4.7:1 across the whole gradient). */
export const ctaGradient = ['#D92D52', '#C02248', '#A8163A'] as const;
/** Upload orb / Drip vote button gradient (no text on it). */
export const orbGradient = ['#FF9A8B', '#FF5E5E', '#E23C64'] as const;

export const space = { 4: 4, 8: 8, 12: 12, 16: 16, 20: 20, 24: 24, 32: 32, 40: 40, 48: 48, 64: 64 } as const;
export const radius = { xs: 8, sm: 12, md: 16, lg: 22, xl: 28, x2: 34, full: 999 } as const;

export const fonts = {
  display: 'SpaceGrotesk_700Bold',
  displayMedium: 'SpaceGrotesk_500Medium',
  body: 'Inter_400Regular',
  bodyMedium: 'Inter_500Medium',
  bodySemibold: 'Inter_600SemiBold',
  mono: 'DMMono_400Regular',
  monoMedium: 'DMMono_500Medium',
} as const;

export const type = {
  displayXL: { fontFamily: fonts.display, fontSize: 56, lineHeight: 56, letterSpacing: -1.7 },
  displayL: { fontFamily: fonts.display, fontSize: 40, lineHeight: 42, letterSpacing: -0.8 },
  title: { fontFamily: fonts.display, fontSize: 28, lineHeight: 31, letterSpacing: -0.3 },
  headline: { fontFamily: fonts.displayMedium, fontSize: 22, lineHeight: 26, letterSpacing: -0.1 },
  body: { fontFamily: fonts.body, fontSize: 17, lineHeight: 24 },
  bodyStrong: { fontFamily: fonts.bodySemibold, fontSize: 17, lineHeight: 24 },
  callout: { fontFamily: fonts.bodyMedium, fontSize: 15, lineHeight: 20 },
  caption: { fontFamily: fonts.body, fontSize: 13, lineHeight: 18 },
  micro: { fontFamily: fonts.bodyMedium, fontSize: 11, lineHeight: 14, letterSpacing: 0.4 },
  numberXL: { fontFamily: fonts.monoMedium, fontSize: 48, lineHeight: 48, letterSpacing: -1 },
  numberM: { fontFamily: fonts.monoMedium, fontSize: 24, lineHeight: 26, letterSpacing: -0.2 },
  numberS: { fontFamily: fonts.mono, fontSize: 15, lineHeight: 18 },
} as const;

export type TypeName = keyof typeof type;
