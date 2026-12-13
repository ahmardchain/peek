import { Redirect, useRouter } from 'expo-router'
import { Linking, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native'
import { useSeekerWallet } from '@/components/seeker-wallet-provider'
import { formatBuyUsd } from '@/src/buy/amounts'
import { PortfolioCard } from '@/src/portfolio/portfolio-card'
import { CheckBox } from '@/src/screens/check-box'
import { useEdge } from '@/src/screens/use-edge'
import { Watchlist } from '@/src/screens/watchlist'
import { useRecentChecks, useSettings, useTrades, useWatchlist } from '@/src/store/storage'
import { Attribution, Body, Button, Card, Label, Num, VerdictChip } from '@/src/ui/components'
import { useTheme, GRAPHITE } from '@/src/ui/theme'
import { shortMint, type VerdictLabel } from '@/src/verdict/verdict'
import { useWalletProfile } from '@/src/wallet/session'
import { SeekerBadge, walletLabel } from '@/src/seeker/badge'

export default function Home() {
  const t = useTheme()
  const router = useRouter()
  const settings = useSettings()
  const wallet = useSeekerWallet()
  const profile = useWalletProfile(wallet.account?.address)
  const watchlist = useWatchlist()
  const recent = useRecentChecks()
  const trades = useTrades()
  const edge = useEdge()

  if (!settings.loaded) return null
  if (!settings.value.onboarded) return <Redirect href="/onboarding" />

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <View style={{ gap: 4 }}>
          <Text style={{ color: t.text, fontSize: 17, fontWeight: '600' }}>
            {wallet.account ? walletLabel(wallet.account.address, profile.data) : 'No wallet connected'}
          </Text>
          {profile.data?.seekerGenesisToken ? <SeekerBadge /> : null}
        </View>
        <Button kind="secondary" title="Settings" onPress={() => router.push('/settings')} />
      </View>

      <Card>
        <View style={styles.between}>
          <View style={{ flex: 1, gap: 2 }}>
            <Body>Edge panel</Body>
            <Body muted style={{ fontSize: 13 }}>
              {!edge.available
                ? 'Needs the Peek development or release build.'
                : edge.running
                  ? 'On. Swipe from the edge in any app.'
                  : edge.permission
                    ? 'Off.'
                    : 'Needs "Display over other apps".'}
            </Body>
          </View>
          <Switch
            accessibilityLabel="Edge panel"
            value={edge.running}
            // Graphite instead of Android's default teal.
            trackColor={{ false: 'rgba(248,247,244,0.16)', true: GRAPHITE[400] }}
            thumbColor={edge.running ? GRAPHITE[50] : GRAPHITE[300]}
            disabled={!edge.available}
            onValueChange={(on) => {
              if (on) void edge.start()
              else edge.stop()
            }}
          />
        </View>
      </Card>

      <PortfolioCard address={wallet.account?.address} />

      <Watchlist items={watchlist.items} />

      <View style={styles.row}>
        <Button title="Stack SKR $1" style={styles.flex} onPress={() => router.push('/buy?mint=SKR&usd=1')} />
        <Button title="Stack SKR $5" style={styles.flex} onPress={() => router.push('/buy?mint=SKR&usd=5')} />
      </View>

      <CheckBox />

      {recent.recent.length > 0 ? (
        <Card>
          <Label>Recent checks</Label>
          {recent.recent.map((c) => (
            <Pressable key={c.mint} style={styles.between} onPress={() => router.push(`/token/${c.mint}`)}>
              <Body>{c.symbol ? `$${c.symbol.toUpperCase()}` : shortMint(c.mint)}</Body>
              <VerdictChip label={c.label as VerdictLabel} />
            </Pressable>
          ))}
        </Card>
      ) : null}

      <Card>
        <Label>Activity</Label>
        {trades.trades.length === 0 ? <Body muted>No buys yet. Only real, signed trades appear here.</Body> : null}
        {trades.trades.map((tr) => (
          <Pressable key={tr.signature} onPress={() => Linking.openURL(`https://solscan.io/tx/${tr.signature}`)} style={styles.between}>
            <View>
              <Body>
                {formatBuyUsd(tr.amountUsd)} of {tr.outputSymbol}
              </Body>
              <Body muted style={{ fontSize: 12 }}>
                {new Date(tr.time).toLocaleString()} · {shortMint(tr.signature)}
              </Body>
            </View>
            <Num style={{ color: t.muted }}>{tr.status}</Num>
          </Pressable>
        ))}
      </Card>

      <Attribution extra="Route by Jupiter" />
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  content: { padding: 16, gap: 12 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 40 },
  row: { flexDirection: 'row', gap: 8 },
  flex: { flex: 1 },
})
