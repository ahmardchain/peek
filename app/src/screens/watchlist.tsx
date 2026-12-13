import { useQuery } from '@tanstack/react-query'
import { useRouter } from 'expo-router'
import { Image, Pressable, StyleSheet, Text, View } from 'react-native'
import { api, describeError } from '@/src/api/client'
import type { WatchItem } from '@/src/store/storage'
import { Card, ErrorText, formatPct, formatPrice, Label, Num } from '@/src/ui/components'
import { useTheme, VERDICT_COLORS } from '@/src/ui/theme'
import { formatUsd } from '@/src/verdict/verdict'
import { SKR_MINT } from '@/constants/app-config'

export function useWatchPrices(items: WatchItem[]) {
  const mints = items.map((i) => i.mint)
  return useQuery({
    queryKey: ['watch', mints.join(',')],
    queryFn: () => api.watch(mints),
    refetchInterval: 30_000,
    enabled: mints.length > 0,
  })
}

export function Watchlist({ items }: { items: WatchItem[] }) {
  const t = useTheme()
  const router = useRouter()
  const prices = useWatchPrices(items)
  const byMint = new Map((prices.data ?? []).map((r) => [r.mint, r]))

  return (
    <Card>
      <View style={styles.header}>
        <Label>Watchlist</Label>
        <Label>Price · 24h · Liquidity</Label>
      </View>
      {prices.isError ? <ErrorText>{describeError(prices.error)}</ErrorText> : null}
      {items.map((item) => {
        const row = byMint.get(item.mint)
        const change = row?.change24hPct ?? null
        return (
          <Pressable key={item.mint} style={styles.row} onPress={() => router.push(`/token/${item.mint}`)} accessibilityRole="button">
            <View style={styles.left}>
              {item.imageUrl ? <Image source={{ uri: item.imageUrl }} style={styles.logo} /> : <View style={[styles.logo, { backgroundColor: t.border }]} />}
              <Text style={{ color: t.text, fontWeight: '600', fontSize: 15 }}>{item.symbol}</Text>
              {item.mint === SKR_MINT ? <Text style={{ color: t.muted, fontSize: 11 }}>PINNED</Text> : null}
            </View>
            <View style={styles.right}>
              <Num>{prices.isLoading ? '…' : row ? formatPrice(row.priceUsd) : '—'}</Num>
              <Num style={{ color: change === null ? t.muted : change >= 0 ? VERDICT_COLORS.Real : VERDICT_COLORS.Copycat, width: 72, textAlign: 'right' }}>
                {row ? formatPct(change) : ''}
              </Num>
              <Num style={{ color: t.muted, width: 64, textAlign: 'right' }}>{row?.liquidityUsd != null ? formatUsd(row.liquidityUsd) : ''}</Num>
            </View>
          </Pressable>
        )
      })}
    </Card>
  )
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', justifyContent: 'space-between' },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 44 },
  left: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  right: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  logo: { width: 24, height: 24, borderRadius: 12 },
})
