import { useQuery } from '@tanstack/react-query'
import { Stack, useLocalSearchParams, useRouter } from 'expo-router'
import { useEffect } from 'react'
import { ActivityIndicator, Image, Linking, ScrollView, StyleSheet, Text, View } from 'react-native'
import { api, describeError } from '@/src/api/client'
import { MINT_RE } from '@/src/screens/check-box'
import { useRecentChecks, useWatchlist } from '@/src/store/storage'
import { Attribution, Body, Button, Card, ErrorText, formatPrice, Label, Num, VerdictChip } from '@/src/ui/components'
import { useTheme } from '@/src/ui/theme'
import { computeVerdict, formatUsd, shortMint } from '@/src/verdict/verdict'
import { SKR_MINT } from '@/constants/app-config'

function ageLabel(days: number | null) {
  if (days === null) return '—'
  if (days < 1) return `${Math.max(1, Math.floor(days * 24))}h`
  return `${Math.floor(days)}d`
}

export default function TokenScreen() {
  const { mint } = useLocalSearchParams<{ mint: string }>()
  const t = useTheme()
  const router = useRouter()
  const watchlist = useWatchlist()
  const recent = useRecentChecks()
  const valid = MINT_RE.test(mint ?? '')
  const q = useQuery({ queryKey: ['check', mint], queryFn: () => api.check(mint!), enabled: valid, staleTime: 30_000 })
  const verdict = q.data ? computeVerdict(q.data) : null

  useEffect(() => {
    if (q.data && verdict) recent.record({ mint: q.data.mint, symbol: q.data.symbol, label: verdict.label, time: Date.now() })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q.data?.mint, verdict?.label])

  if (!valid) return <ErrorText>That is not a Solana token address.</ErrorText>

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <Stack.Screen options={{ title: q.data?.symbol ? `$${q.data.symbol.toUpperCase()}` : 'Token' }} />
      {q.isLoading ? <ActivityIndicator style={{ marginTop: 40 }} /> : null}
      {q.isError ? (
        <Card>
          <ErrorText>{describeError(q.error)}</ErrorText>
          <Button kind="secondary" title="Try again" onPress={() => q.refetch()} />
        </Card>
      ) : null}

      {q.data && verdict ? (
        <>
          <Card>
            <View style={styles.between}>
              <View style={styles.rowCenter}>
                {q.data.imageUrl ? <Image source={{ uri: q.data.imageUrl }} style={styles.logo} /> : null}
                <View>
                  <Text style={{ color: t.text, fontSize: 20, fontWeight: '700' }}>{q.data.name ?? 'Unnamed token'}</Text>
                  <Body muted style={{ fontSize: 13 }}>{shortMint(q.data.mint)}</Body>
                </View>
              </View>
              <VerdictChip label={verdict.label} />
            </View>
            <View style={styles.stats}>
              <Stat label="Price" value={formatPrice(q.data.priceUsd)} />
              <Stat label="Liquidity" value={verdict.liquidityUsd !== null ? formatUsd(verdict.liquidityUsd) : '—'} />
              <Stat label="Pool age" value={ageLabel(verdict.ageDays)} />
              <Stat label="CoinGecko" value={verdict.listed ? 'Listed ✓' : 'Not listed ✗'} />
            </View>
          </Card>

          <Card>
            <Label>Why</Label>
            {verdict.reasons.map((r) => (
              <Body key={r}>• {r}</Body>
            ))}
          </Card>

          {verdict.realAlternative ? (
            <Card>
              <Body>
                The real ${verdict.realAlternative.symbol.toUpperCase()} is {shortMint(verdict.realAlternative.mint)}
              </Body>
              <Button title="Check the real one" onPress={() => router.replace(`/token/${verdict.realAlternative!.mint}`)} />
            </Card>
          ) : null}

          {q.data.sameName && q.data.sameName.length > 0 ? (
            <Card>
              <Label>Same name on Solana</Label>
              <Body>
                {q.data.sameName.length + 1} tokens use the name ${q.data.symbol?.toUpperCase()};{' '}
                {q.data.sameName.filter((s) => !s.coingeckoCoinId).length + (verdict.listed ? 0 : 1)} are not listed on CoinGecko.
              </Body>
              {q.data.sameName.slice(0, 5).map((s) => (
                <View key={s.mint} style={styles.between}>
                  <Text onPress={() => router.push(`/token/${s.mint}`)} style={{ color: t.link, fontSize: 15, textDecorationLine: 'underline' }}>
                    {shortMint(s.mint)}
                  </Text>
                  <Num style={{ color: t.muted }}>
                    {formatUsd(s.liquidityUsd)} · {s.coingeckoCoinId ? 'listed' : 'unlisted'}
                  </Num>
                </View>
              ))}
            </Card>
          ) : null}

          {q.data.pools && q.data.pools.length > 0 ? (
            <Card>
              <Label>Top pools</Label>
              {q.data.pools.slice(0, 3).map((p) => (
                <View key={p.address} style={styles.between}>
                  <Text onPress={() => Linking.openURL(`https://solscan.io/account/${p.address}`)} style={{ color: t.text, fontSize: 15, flex: 1 }} numberOfLines={1}>
                    {p.name || shortMint(p.address)}
                  </Text>
                  <Num style={{ color: t.muted }}>
                    {p.reserveUsd !== null ? formatUsd(p.reserveUsd) : '—'} · {p.tx24h ?? '—'} tx/24h
                  </Num>
                </View>
              ))}
            </Card>
          ) : null}

          {q.data.info ? (
            <Card>
              <Label>Token</Label>
              <Body>Mint authority: {q.data.info.mintAuthority}</Body>
              <Body>Freeze authority: {q.data.info.freezeAuthority}</Body>
              {q.data.info.holders !== null ? <Body>Holders: {q.data.info.holders.toLocaleString()}</Body> : null}
            </Card>
          ) : null}

          {verdict.label === 'Copycat' ? (
            <Body muted>Peek blocks buying a copycat.</Body>
          ) : (
            <View style={styles.row}>
              <Button title="Buy $1" style={styles.flex} onPress={() => router.push(`/buy?mint=${q.data!.mint}&usd=1`)} />
              <Button title="Buy $5" style={styles.flex} onPress={() => router.push(`/buy?mint=${q.data!.mint}&usd=5`)} />
            </View>
          )}
          {q.data.mint !== SKR_MINT ? (
            watchlist.has(q.data.mint) ? (
              <Button kind="secondary" title="Remove from watchlist" onPress={() => watchlist.remove(q.data!.mint)} />
            ) : (
              <Button
                kind="secondary"
                title="Add to watchlist"
                onPress={() => watchlist.add({ mint: q.data!.mint, symbol: q.data!.symbol ?? shortMint(q.data!.mint), imageUrl: q.data!.imageUrl })}
              />
            )
          ) : null}
          <Attribution />
        </>
      ) : null}
    </ScrollView>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.stat}>
      <Label>{label}</Label>
      <Num>{value}</Num>
    </View>
  )
}

const styles = StyleSheet.create({
  content: { padding: 16, gap: 12 },
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8, minHeight: 36 },
  rowCenter: { flexDirection: 'row', alignItems: 'center', gap: 10, flexShrink: 1 },
  logo: { width: 40, height: 40, borderRadius: 20 },
  stats: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 10 },
  stat: { width: '50%', gap: 2 },
  row: { flexDirection: 'row', gap: 8 },
  flex: { flex: 1 },
})
