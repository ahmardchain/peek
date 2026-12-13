import { useColorScheme } from 'react-native'
import type { VerdictLabel } from '@/src/verdict/verdict'

// Graphite palette (warm neutrals, matching the logo's #1F1E1C). The only other colours are the
// verdict and up/down colours below, because they carry meaning.
export const GRAPHITE = {
  50: '#F8F7F4',
  100: '#ECEBE8',
  200: '#D9D7D4',
  300: '#BFBDBB',
  400: '#A3A19F',
  500: '#878683',
  600: '#6D6C69',
  700: '#535250',
  800: '#3B3A38',
  900: '#1F1E1C',
} as const
const G: Record<keyof typeof GRAPHITE, string> = GRAPHITE

// Liquid glass: translucent, blurred surfaces over a soft field of light.
// `glass*` tokens style the surfaces; `backdrop` is the field they blur (see src/ui/glass.tsx).
const dark = {
  bg: '#161513',
  text: G[50],
  muted: G[400],
  // Main actions: near-white glass on dark.
  accent: G[100],
  onAccent: G[900],
  link: G[200],
  glassFill: 'rgba(248,247,244,0.06)',
  glassFillStrong: 'rgba(248,247,244,0.12)',
  glassStroke: 'rgba(248,247,244,0.16)',
  glassHighlight: 'rgba(255,255,255,0.40)',
  blurTint: 'dark' as const,
  surface: 'rgba(248,247,244,0.06)',
  border: 'rgba(248,247,244,0.16)',
  backdrop: [
    'radial-gradient(circle at 15% 6%, rgba(217,215,212,0.22) 0%, rgba(217,215,212,0) 45%)',
    'radial-gradient(circle at 95% 42%, rgba(135,134,131,0.28) 0%, rgba(135,134,131,0) 40%)',
    'radial-gradient(circle at 25% 95%, rgba(191,189,187,0.16) 0%, rgba(191,189,187,0) 42%)',
  ].join(', '),
}
const light = {
  bg: G[100],
  text: G[900],
  muted: G[600],
  // Main actions: graphite glass on light.
  accent: G[900],
  onAccent: G[50],
  link: G[800],
  glassFill: 'rgba(248,247,244,0.60)',
  glassFillStrong: 'rgba(248,247,244,0.85)',
  glassStroke: 'rgba(255,255,255,0.90)',
  glassHighlight: 'rgba(255,255,255,1)',
  blurTint: 'light' as const,
  surface: 'rgba(248,247,244,0.60)',
  border: 'rgba(31,30,28,0.12)',
  backdrop: [
    'radial-gradient(circle at 15% 6%, rgba(255,255,255,0.90) 0%, rgba(255,255,255,0) 45%)',
    'radial-gradient(circle at 95% 42%, rgba(163,161,159,0.35) 0%, rgba(163,161,159,0) 40%)',
    'radial-gradient(circle at 25% 95%, rgba(191,189,187,0.40) 0%, rgba(191,189,187,0) 42%)',
  ].join(', '),
}

export const VERDICT_COLORS: Record<VerdictLabel, string> = {
  Real: '#2FB463',
  Risky: '#E3A008',
  Copycat: '#E5484D',
  Unknown: '#8A9099',
}

export type Theme = Omit<typeof dark, 'blurTint'> & { blurTint: 'dark' | 'light'; dark: boolean }

export function useTheme(): Theme {
  return useColorScheme() === 'light' ? { ...light, dark: false } : { ...dark, dark: true }
}

// Tabular figures so prices line up.
export const tabular = { fontVariant: ['tabular-nums' as const] }

export const RADIUS = { card: 22, control: 16, pill: 999 }
