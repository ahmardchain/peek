import { useRouter } from 'expo-router'
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { useSeekerWallet } from '@/components/seeker-wallet-provider'
import { useEdge } from '@/src/screens/use-edge'
import { InputToken, useSettings } from '@/src/store/storage'
import { Attribution, Body, Button, Card, Label, Num } from '@/src/ui/components'
import { useTheme } from '@/src/ui/theme'
import { GUARDRAILS, THRESHOLDS } from '@/src/verdict/thresholds'
import { formatUsd } from '@/src/verdict/verdict'

function Choice<T extends string | number>({ options, value, onChange, format }: { options: T[]; value: T; onChange: (v: T) => void; format?: (v: T) => string }) {
  const t = useTheme()
  return (
    <View style={styles.row}>
      {options.map((o) => (
        <Pressable key={String(o)} onPress={() => onChange(o)} style={[styles.pill, { borderColor: value === o ? t.accent : t.border }]}>
          <Text style={{ color: value === o ? t.accent : t.text, fontWeight: '600' }}>{format ? format(o) : String(o)}</Text>
        </Pressable>
      ))}
    </View>
  )
}

export default function SettingsScreen() {
  const settings = useSettings()
  const wallet = useSeekerWallet()
  const edge = useEdge()
  const router = useRouter()
  const s = settings.value
  const update = async (patch: Partial<typeof s>) => {
    await settings.set((prev) => ({ ...prev, ...patch }))
    // Restart the edge so side and handle height take effect.
    if (edge.running && ('edgeSide' in patch || 'handleHeightDp' in patch)) {
      edge.stop()
      setTimeout(() => edge.start(), 300)
    }
  }

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <Card>
        <Label>Per-trade cap</Label>
        <Choice options={[1, 5, 10, 25, GUARDRAILS.maxCapUsd]} value={s.capUsd} onChange={(v) => update({ capUsd: v })} format={(v) => `$${v}`} />
        <Label>Slippage</Label>
        <Choice options={[50, 100, 200, 300]} value={s.slippageBps} onChange={(v) => update({ slippageBps: v })} format={(v) => `${v / 100}%`} />
        <Label>Pay with</Label>
        <Choice<InputToken> options={['SOL', 'USDC', 'SKR']} value={s.inputToken} onChange={(v) => update({ inputToken: v })} />
      </Card>

      <Card>
        <Label>Edge</Label>
        <Choice options={['right', 'left'] as const as ('right' | 'left')[]} value={s.edgeSide} onChange={(v) => update({ edgeSide: v })} />
        <Label>Handle height</Label>
        <Choice options={[72, 96, 128]} value={s.handleHeightDp} onChange={(v) => update({ handleHeightDp: v })} format={(v) => `${v}dp`} />
      </Card>

      <Card>
        <Label>Thresholds</Label>
        <Body muted>Real: listed on CoinGecko and {formatUsd(THRESHOLDS.realMinLiquidityUsd)}+ liquidity.</Body>
        <Body muted>Copycat: unlisted, and a same-name token is listed or has {THRESHOLDS.copycatLiquidityMultiple}× the liquidity.</Body>
        <Body muted>
          Risky: two of: under {formatUsd(THRESHOLDS.riskLowLiquidityUsd)} liquidity, top pool under {THRESHOLDS.riskYoungPoolHours}h old, mint authority set, freeze
          authority set, under {THRESHOLDS.riskLowTx24h} trades in 24h.
        </Body>
        <Body muted>
          Buys are blocked for copycats, over the cap, over {GUARDRAILS.maxPriceImpactPct}% price impact, under {formatUsd(GUARDRAILS.minLiquidityUsd)} liquidity, or with a quote
          older than {GUARDRAILS.maxQuoteAgeMs / 1000}s.
        </Body>
      </Card>

      <Card>
        <Label>Wallet</Label>
        <Num>{wallet.account?.address ?? 'Not connected'}</Num>
        {wallet.account ? (
          <Button
            kind="secondary"
            title="Disconnect"
            onPress={async () => {
              await wallet.disconnect()
              await settings.set((prev) => ({ ...prev, signedIn: false, onboarded: false }))
              router.replace('/onboarding')
            }}
          />
        ) : null}
      </Card>

      <Card>
        <Label>About</Label>
        <Body muted>Market and on-chain data by CoinGecko. Swaps routed by Jupiter. Wallet connection by Solana Mobile (Mobile Wallet Adapter, Seeker Connect).</Body>
        <Text style={{ color: '#7AA2FF' }} onPress={() => Linking.openURL('https://www.coingecko.com/en/api')}>
          CoinGecko API
        </Text>
      </Card>
      <Attribution />
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  content: { padding: 16, gap: 12 },
  row: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  pill: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 14, minHeight: 40, justifyContent: 'center' },
})
