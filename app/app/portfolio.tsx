// Full portfolio for the connected wallet: total, PnL, what moved it today, every holding and recent trades.
// Every number comes from GET /portfolio/:wallet. A missing number says so; nothing is filled in.
import { useRouter } from 'expo-router'
import { Linking, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native'
import { useSeekerWallet } from '@/components/seeker-wallet-provider'
import { describeError } from '@/src/api/client'
import type { Holding } from '@/src/api/types'
import { fmtAmount, fmtMoney, fmtSignedMoney, timeAgo } from '@/src/portfolio/format'
import { Sparkline } from '@/src/portfolio/sparkline'
import { usePortfolio } from '@/src/portfolio/use-portfolio'
import { Attribution, Body, Card, ErrorText, formatPct, formatPrice, Label, Num } from '@/src/ui/components'
import { tabular, useTheme, VERDICT_COLORS } from '@/src/ui/theme'
import { TokenLogo } from '@/src/ui/token-logo'

const up = VERDICT_COLORS.Real
const down = VERDICT_COLORS.Copycat

export default function PortfolioScreen() {
  const t = useTheme()
  const router = useRouter()
  const wallet = useSeekerWallet()
  const address = wallet.account?.address
  const q = usePortfolio(address)
  const p = q.data
  const signColor = (n: number | null) => (n === null ? t.muted : n >= 0 ? up : down)
  const pnl = (n: number | null) => (n === null ? '—' : fmtSignedMoney(n))

  return (
    <ScrollView
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={q.isRefetching} onRefresh={() => void q.refetch()} tintColor={t.text} />}
    >
      {!address ? (
        <Card>
          <Body muted>Connect a wallet to see what your holdings are worth.</Body>
        </Card>
      ) : null}
      {address && q.isLoading ? (
        <Card>
          <Body muted>Loading…</Body>
        </Card>
      ) : null}
      {q.isError ? (
        <Card>
          <ErrorText>{describeError(q.error)}</ErrorText>
        </Card>
      ) : null}

      {p ? (
        <>
          <Card strong>
            <Label>Total</Label>
            <Text style={[{ color: t.text, fontSize: 40, fontWeight: '700', letterSpacing: -1 }, tabular]}>
              {p.totalValueUsd === null ? "Couldn't load" : fmtMoney(p.totalValueUsd)}
            </Text>
            <Num style={{ color: signColor(p.change24hUsd) }}>
              {p.change24hUsd === null
                ? '24h change unavailable'
                : `${fmtSignedMoney(p.change24hUsd)}${p.change24hPct !== null ? ` (${formatPct(p.change24hPct)})` : ''} today`}
            </Num>
            <View style={styles.pnlRow}>
              <View style={[styles.pnlCell, { borderColor: t.glassStroke }]}>
                <Label>Realised PnL</Label>
                <Num style={{ fontSize: 18, fontWeight: '700', color: signColor(p.realizedPnlUsd) }}>{pnl(p.realizedPnlUsd)}</Num>
              </View>
              <View style={[styles.pnlCell, { borderColor: t.glassStroke }]}>
                <Label>Unrealised PnL</Label>
                <Num style={{ fontSize: 18, fontWeight: '700', color: signColor(p.unrealizedPnlUsd) }}>{pnl(p.unrealizedPnlUsd)}</Num>
              </View>
            </View>
          </Card>

          {p.movers.length > 0 ? (
            <Card>
              <Label>What moved it today</Label>
              {p.movers.map((m) => (
                <Pressable key={m.mint} style={styles.row} onPress={() => router.push(`/token/${m.mint}`)} accessibilityRole="button">
                  <TokenLogo mint={m.mint} symbol={m.symbol} imageUrl={null} size={22} />
                  <Text style={{ color: t.text, fontWeight: '600', fontSize: 15, width: 56 }} numberOfLines={1}>
                    {m.symbol}
                  </Text>
                  {m.spark ? <Sparkline points={m.spark} width={80} height={24} color={signColor(m.change24hUsd)} /> : <View style={{ width: 80 }} />}
                  <View style={styles.right}>
                    <Num style={{ color: signColor(m.change24hUsd) }}>{fmtSignedMoney(m.change24hUsd)}</Num>
                    <Num style={{ color: t.muted, fontSize: 13, width: 64, textAlign: 'right' }}>{formatPct(m.change24hPct)}</Num>
                  </View>
                </Pressable>
              ))}
            </Card>
          ) : null}

          <Card>
            <View style={styles.between}>
              <Label>Holdings</Label>
              <Label>Value · PnL</Label>
            </View>
            {p.holdings.length === 0 ? <Body muted>No tokens found in this wallet.</Body> : null}
            {p.holdings.map((h) => (
              <HoldingRow key={h.mint} h={h} onPress={() => router.push(`/token/${h.mint}`)} />
            ))}
          </Card>

          <Card>
            <Label>Recent trades</Label>
            {p.trades.length === 0 ? <Body muted>No recent DEX trades.</Body> : null}
            {p.trades.map((tr) => (
              <Pressable key={tr.tx} style={styles.row} onPress={() => Linking.openURL(`https://solscan.io/tx/${tr.tx}`)} accessibilityRole="link">
                <Body>
                  {tr.kind === 'buy' ? 'Bought' : 'Sold'} {tr.symbol}
                </Body>
                <View style={styles.right}>
                  <Num>{tr.usd === null ? '—' : fmtMoney(tr.usd)}</Num>
                  <Num style={{ color: t.muted, fontSize: 13, width: 40, textAlign: 'right' }}>{timeAgo(tr.time)}</Num>
                </View>
              </Pressable>
            ))}
          </Card>

          {p.leftOut.length > 0 ? (
            <Body muted style={{ fontSize: 13 }}>
              Not counted in the total: {p.leftOut.join(', ')} (worth more than all its pool liquidity).
            </Body>
          ) : null}
          {p.missing.length > 0 ? (
            <Body muted style={{ fontSize: 13 }}>
              {`CoinGecko didn't return: ${p.missing.join(', ')}.`}
            </Body>
          ) : null}
          <Body muted style={{ fontSize: 13 }}>
            {"Solana only. Today's move assumes your balances didn't change. Tokens with under $1k of pool liquidity are left out."}
          </Body>
        </>
      ) : null}

      <Attribution />
    </ScrollView>
  )
}

function HoldingRow({ h, onPress }: { h: Holding; onPress: () => void }) {
  const t = useTheme()
  const pnl = h.unrealizedPnlUsd
  return (
    <Pressable style={styles.row} onPress={onPress} accessibilityRole="button">
      <TokenLogo mint={h.mint} symbol={h.symbol} imageUrl={null} size={28} />
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={{ color: t.text, fontWeight: '600', fontSize: 15 }} numberOfLines={1}>
          {h.symbol}
          {h.overLiquidity ? <Text style={{ color: t.muted, fontWeight: '400', fontSize: 12 }}>  not counted</Text> : null}
        </Text>
        <Num style={{ color: t.muted, fontSize: 12 }}>
          {h.balance === null ? '—' : fmtAmount(h.balance)} · {formatPrice(h.priceUsd)}
        </Num>
      </View>
      <View style={{ alignItems: 'flex-end', gap: 2 }}>
        <Num>{h.valueUsd === null ? '—' : fmtMoney(h.valueUsd)}</Num>
        <Num style={{ fontSize: 12, color: pnl === null ? t.muted : pnl >= 0 ? up : down }}>{pnl === null ? '—' : fmtSignedMoney(pnl)}</Num>
      </View>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  content: { padding: 16, gap: 12 },
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 48, gap: 8 },
  right: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  pnlRow: { flexDirection: 'row', gap: 8, marginTop: 8 },
  pnlCell: { flex: 1, borderWidth: 1, borderRadius: 14, padding: 12, gap: 6 },
})
