import { ReactNode } from 'react'
import { ActivityIndicator, Linking, Pressable, StyleSheet, Text, TextStyle, View, ViewStyle } from 'react-native'
import type { VerdictLabel } from '@/src/verdict/verdict'
import { Glass } from './glass'
import { RADIUS, tabular, useTheme, VERDICT_COLORS } from './theme'

// CoinGecko attribution, shown on every screen that shows CoinGecko data. Links to coingecko.com.
export function Attribution({ extra }: { extra?: string }) {
  const t = useTheme()
  return (
    <View style={styles.attr}>
      <Text
        accessibilityRole="link"
        onPress={() => Linking.openURL('https://www.coingecko.com/?utm_source=peek&utm_medium=referral')}
        style={{ color: t.muted, fontSize: 12, textDecorationLine: 'underline' }}
      >
        Data by CoinGecko
      </Text>
      {extra ? <Text style={{ color: t.muted, fontSize: 12 }}> · {extra}</Text> : null}
    </View>
  )
}

export function VerdictChip({ label }: { label: VerdictLabel }) {
  const color = VERDICT_COLORS[label]
  // Colour plus a text label, never colour alone.
  return (
    <View style={[styles.chip, { borderColor: color, backgroundColor: `${color}22` }]} accessibilityLabel={`Verdict: ${label}`}>
      <View style={[styles.dot, { backgroundColor: color }]} />
      <Text style={{ color, fontWeight: '700', fontSize: 14 }}>{label}</Text>
    </View>
  )
}

// A pane of liquid glass (src/ui/glass.tsx) holding a block of content.
export function Card({ children, style, strong }: { children: ReactNode; style?: ViewStyle; strong?: boolean }) {
  return (
    <Glass strong={strong} style={style}>
      <View style={styles.card}>{children}</View>
    </Glass>
  )
}

// A selectable glass capsule (amounts, options).
export function Pill({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  const t = useTheme()
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: active }} onPress={onPress}>
      {({ pressed }) => (
        <Glass
          radius={RADIUS.pill}
          strong={active}
          intensity={30}
          style={[styles.pill, { borderColor: active ? t.accent : t.glassStroke, opacity: pressed ? 0.75 : 1 }]}
        >
          <Text style={[{ color: active ? t.text : t.muted, fontWeight: active ? '700' : '500', fontSize: 15 }, tabular]}>{label}</Text>
        </Glass>
      )}
    </Pressable>
  )
}

export function Button({
  title,
  onPress,
  kind = 'primary',
  disabled,
  loading,
  style,
}: {
  title: string
  onPress: () => void
  kind?: 'primary' | 'secondary' | 'danger'
  disabled?: boolean
  loading?: boolean
  style?: ViewStyle
}) {
  const t = useTheme()
  const fg = kind === 'secondary' ? t.text : t.onAccent
  const content = loading ? <ActivityIndicator color={fg} /> : <Text style={{ color: fg, fontWeight: '700', fontSize: 15 }}>{title}</Text>
  return (
    <Pressable accessibilityRole="button" disabled={disabled || loading} onPress={onPress} style={style}>
      {({ pressed }) => {
        const opacity = disabled ? 0.4 : pressed ? 0.8 : 1
        if (kind === 'secondary') {
          return (
            <Glass radius={RADIUS.control} intensity={30} style={[styles.button, { opacity }]}>
              {content}
            </Glass>
          )
        }
        const tint = kind === 'danger' ? VERDICT_COLORS.Copycat : t.accent
        // Tinted glass: solid colour with a light sheen from the top and a bright rim.
        return (
          <View
            style={[
              styles.button,
              {
                opacity,
                backgroundColor: tint,
                backgroundImage: `linear-gradient(180deg, rgba(255,255,255,${t.dark ? 0.6 : 0.18}) 0%, rgba(255,255,255,0) 55%)`,
                borderColor: t.dark ? 'rgba(255,255,255,0.7)' : 'rgba(255,255,255,0.22)',
                borderWidth: StyleSheet.hairlineWidth * 2,
              },
            ]}
          >
            {content}
          </View>
        )
      }}
    </Pressable>
  )
}

export function Label({ children, style }: { children: ReactNode; style?: TextStyle }) {
  const t = useTheme()
  return <Text style={[{ color: t.muted, fontSize: 12, textTransform: 'uppercase', letterSpacing: 0.6 }, style]}>{children}</Text>
}

export function Body({ children, style, muted }: { children: ReactNode; style?: TextStyle; muted?: boolean }) {
  const t = useTheme()
  return <Text style={[{ color: muted ? t.muted : t.text, fontSize: 15, lineHeight: 21 }, style]}>{children}</Text>
}

export function Num({ children, style }: { children: ReactNode; style?: TextStyle }) {
  const t = useTheme()
  return <Text style={[{ color: t.text, fontSize: 15 }, tabular, style]}>{children}</Text>
}

export function Title({ children }: { children: ReactNode }) {
  const t = useTheme()
  return <Text style={{ color: t.text, fontSize: 22, fontWeight: '700' }}>{children}</Text>
}

export function ErrorText({ children }: { children: ReactNode }) {
  return <Text style={{ color: VERDICT_COLORS.Copycat, fontSize: 14 }}>{children}</Text>
}

export function formatPrice(n: number | null): string {
  if (n === null) return '—'
  if (n >= 1) return `$${n.toLocaleString('en-US', { maximumFractionDigits: 2, minimumFractionDigits: 2 })}`
  if (n === 0) return '$0'
  const digits = Math.min(12, Math.max(2, -Math.floor(Math.log10(n)) + 3))
  return `$${n.toFixed(digits)}`
}

export function formatPct(n: number | null): string {
  if (n === null) return '—'
  return `${n >= 0 ? '+' : ''}${n.toFixed(2)}%`
}

const styles = StyleSheet.create({
  attr: { flexDirection: 'row', justifyContent: 'center', paddingVertical: 8 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, borderWidth: 1, alignSelf: 'flex-start' },
  dot: { width: 8, height: 8, borderRadius: 4 },
  card: { padding: 16, gap: 8 },
  pill: { paddingHorizontal: 16, minHeight: 40, justifyContent: 'center', alignItems: 'center' },
  button: { minHeight: 50, paddingHorizontal: 18, borderRadius: RADIUS.control, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
})
