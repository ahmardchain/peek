// Home screen summary: total and today's move. Tapping opens the full Portfolio screen.
import { useRouter } from 'expo-router'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { describeError } from '@/src/api/client'
import { Body, Card, ErrorText, Label, Num } from '@/src/ui/components'
import { tabular, useTheme, VERDICT_COLORS } from '@/src/ui/theme'
import { fmtMoney, fmtSignedMoney } from './format'
import { usePortfolio } from './use-portfolio'

export function PortfolioCard({ address }: { address: string | undefined }) {
  const t = useTheme()
  const router = useRouter()
  const q = usePortfolio(address)
  const p = q.data
  const ch = p?.change24hUsd ?? null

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
          </>
        ) : null}
      </Card>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
})
