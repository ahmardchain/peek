import { useColorScheme } from 'react-native'
import type { VerdictLabel } from '@/src/verdict/verdict'

const dark = {
  bg: '#0B0D10',
  surface: '#15181D',
  border: '#262B33',
  text: '#E8EAED',
  muted: '#8A9099',
  accent: '#7AA2FF',
  onAccent: '#0B0D10',
}
const light = {
  bg: '#F6F7F9',
  surface: '#FFFFFF',
  border: '#DDE1E6',
  text: '#111418',
  muted: '#5F6670',
  accent: '#2F5BEA',
  onAccent: '#FFFFFF',
}

export const VERDICT_COLORS: Record<VerdictLabel, string> = {
  Real: '#2FB463',
  Risky: '#E3A008',
  Copycat: '#E5484D',
  Unknown: '#8A9099',
}

export type Theme = typeof dark & { dark: boolean }

export function useTheme(): Theme {
  return useColorScheme() === 'light' ? { ...light, dark: false } : { ...dark, dark: true }
}

// Tabular figures so prices line up.
export const tabular = { fontVariant: ['tabular-nums' as const] }
