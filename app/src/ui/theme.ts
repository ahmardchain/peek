import { useColorScheme } from 'react-native'
import type { VerdictLabel } from '@/src/verdict/verdict'

// Liquid glass: translucent, blurred surfaces over a soft colour field.
// `glass*` tokens style the surfaces; `backdrop` is the field they blur (see src/ui/glass.tsx).
const dark = {
  bg: '#070A12',
  text: '#F2F4F8',
  muted: '#9AA3B2',
  accent: '#7AA2FF',
  onAccent: '#061024',
  // Surfaces
  glassFill: 'rgba(255,255,255,0.06)',
  glassFillStrong: 'rgba(255,255,255,0.12)',
  glassStroke: 'rgba(255,255,255,0.14)',
  glassHighlight: 'rgba(255,255,255,0.35)',
  blurTint: 'dark' as const,
  // Kept for inputs and dividers
  surface: 'rgba(255,255,255,0.06)',
  border: 'rgba(255,255,255,0.14)',
  backdrop: [
    'radial-gradient(circle at 12% 8%, rgba(61,107,255,0.55) 0%, rgba(61,107,255,0) 45%)',
    'radial-gradient(circle at 92% 38%, rgba(25,195,177,0.38) 0%, rgba(25,195,177,0) 40%)',
    'radial-gradient(circle at 30% 92%, rgba(122,162,255,0.30) 0%, rgba(122,162,255,0) 42%)',
  ].join(', '),
}
const light = {
  bg: '#EEF2F8',
  text: '#0E1320',
  muted: '#566074',
  accent: '#2F5BEA',
  onAccent: '#FFFFFF',
  glassFill: 'rgba(255,255,255,0.55)',
  glassFillStrong: 'rgba(255,255,255,0.75)',
  glassStroke: 'rgba(255,255,255,0.85)',
  glassHighlight: 'rgba(255,255,255,1)',
  blurTint: 'light' as const,
  surface: 'rgba(255,255,255,0.55)',
  border: 'rgba(14,19,32,0.10)',
  backdrop: [
    'radial-gradient(circle at 12% 8%, rgba(47,91,234,0.28) 0%, rgba(47,91,234,0) 45%)',
    'radial-gradient(circle at 92% 38%, rgba(25,195,177,0.24) 0%, rgba(25,195,177,0) 40%)',
    'radial-gradient(circle at 30% 92%, rgba(255,160,110,0.18) 0%, rgba(255,160,110,0) 42%)',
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
