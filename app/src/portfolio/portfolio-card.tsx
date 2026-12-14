// Home screen summary: total, today's move, PnL, your biggest tokens and what moved them, like the edge panel.
// Tapping the card opens the full Portfolio screen; tapping a token opens its page.
import { useRouter } from 'expo-router'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { describeError } from '@/src/api/client'
import { Body, Card, ErrorText, formatPct, Label, Num } from '@/src/ui/components'
import { tabular, useTheme, VERDICT_COLORS } from '@/src/ui/theme'
import { TokenLogo } from '@/src/ui/token-logo'
import { fmtMoney, fmtSignedMoney } from './format'
import { Sparkline } from './sparkline'
import { usePortfolio } from './use-portfolio'

// Same as the panel: the five biggest holdings here, the rest on the Portfolio screen.
const MAX_TOKENS = 5

export function PortfolioCard({ address }: { address: string | undefined }) {
  const t = useTheme()
  const router = useRouter()
  const q = usePortfolio(address)
  const p = q.data
  const ch = p?.change24hUsd ?? null
  const signColor = (n: number | null) => (n === null ? t.muted : n >= 0 ? VERDICT_COLORS.Real : VERDICT_COLORS.Copycat)
  const tokens = p ? [...p.holdings].sort((a, b) => (b.valueUsd ?? -1) - (a.valueUsd ?? -1)) : []

  return (
    <Pressable accessibilityRole="button" accessibilityLabel="Open portfolio" onPress={() => router.push('/portfolio')} disabled={!address}>
      <Card>
        <View style={styles.between}>
          <Label>Portfolio</Label>
          {address ? <Label>Details ›</Label> : null}
        </View>
        {!address ? <Body muted>Connect a wallet to see what your holdings are worth.</Body> : null}
        {address && q.isLoading ? <Body muted>Loading…</Body> : null}
        {q.isError ? <ErrorText>{describeError(q.error)}</ErrorText> : null}
        {p ? (
          <>
            <Text style={[{ color: t.text, fontSize: 30, fontWeight: '700' }, tabular]}>
              {p.totalValueUsd === null ? "Couldn't load" : fmtMoney(p.totalValueUsd)}
            </Text>
            <Num style={{ fontSize: 14, color: ch === null ? t.muted : ch >= 0 ? VERDICT_COLORS.Real : VERDICT_COLORS.Copycat }}>
              {ch === null ? '24h change unavailable' : `${fmtSignedMoney(ch)}${p.change24hPct !== null ? ` (${p.change24hPct >= 0 ? '+' : ''}${p.change24hPct.toFixed(2)}%)` : ''} today`}
            </Num>
            <View style={styles.pnlRow}>
              {(
                [
                  ['Realised PnL', p.realizedPnlUsd],
                  ['Unrealised PnL', p.unrealizedPnlUsd],
                ] as const
              ).map(([label, v]) => (
                <View key={label} style={[styles.pnlCell, { borderColor: t.border }]}>
                  <Label>{label}</Label>
                  <Num style={{ color: signColor(v) }}>{v === null ? '—' : fmtSignedMoney(v)}</Num>
                </View>
              ))}
            </View>

            {tokens.length > 0 ? <Label style={styles.section}>Your tokens</Label> : null}
            {tokens.slice(0, MAX_TOKENS).map((h) => (
              <Pressable key={h.mint} style={styles.row} onPress={() => router.push(`/token/${h.mint}`)} accessibilityRole="button">
                <TokenLogo mint={h.mint} symbol={h.symbol} imageUrl={null} size={22} />
                <Text style={{ color: t.text, fontWeight: '600', fontSize: 15, flex: 1 }} numberOfLines={1}>
                  {h.symbol}
                </Text>
                <Num style={{ color: h.overLiquidity ? t.muted : t.text }}>{h.valueUsd === null ? '—' : fmtMoney(h.valueUsd)}</Num>
                <Num style={{ fontSize: 13, width: 72, textAlign: 'right', color: signColor(h.unrealizedPnlUsd) }}>
                  {h.unrealizedPnlUsd === null ? '—' : fmtSignedMoney(h.unrealizedPnlUsd)}
                </Num>
              </Pressable>
            ))}
            {tokens.length > MAX_TOKENS ? <Body muted style={{ fontSize: 13 }}>{`+${tokens.length - MAX_TOKENS} more in Details`}</Body> : null}

            {p.movers.length > 0 ? <Label style={styles.section}>What moved it today</Label> : null}
            {p.movers.map((m) => (
              <Pressable key={m.mint} style={styles.row} onPress={() => router.push(`/token/${m.mint}`)} accessibilityRole="button">
                <TokenLogo mint={m.mint} symbol={m.symbol} imageUrl={null} size={22} />
                <Text style={{ color: t.text, fontWeight: '600', fontSize: 15, flex: 1 }} numberOfLines={1}>
                  {m.symbol}
                </Text>
                {m.spark ? <Sparkline points={m.spark} width={64} height={22} color={signColor(m.change24hUsd)} /> : null}
                <Num style={{ color: signColor(m.change24hUsd), width: 72, textAlign: 'right' }}>{fmtSignedMoney(m.change24hUsd)}</Num>
                <Num style={{ color: t.muted, fontSize: 12, width: 56, textAlign: 'right' }}>{formatPct(m.change24hPct)}</Num>
              </Pressable>
            ))}
          </>
        ) : null}
      </Card>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 40 },
  section: { marginTop: 10 },
  pnlRow: { flexDirection: 'row', gap: 8, marginTop: 8 },
  pnlCell: { flex: 1, borderWidth: 1, borderRadius: 14, padding: 10, gap: 4 },
})
