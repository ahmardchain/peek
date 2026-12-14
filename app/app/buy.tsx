import { useQuery } from '@tanstack/react-query'
import * as Haptics from 'expo-haptics'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { toUint8Array } from 'js-base64'
import { useEffect, useState } from 'react'
import { ActivityIndicator, Linking, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native'
import { address as toAddress } from '@solana/kit'
import { useSeekerWallet } from '@/components/seeker-wallet-provider'
import { SKR_MINT, SOL_MINT, USDC_MINT } from '@/constants/app-config'
import { api, describeError } from '@/src/api/client'
import type { SwapResult } from '@/src/api/types'
import { formatBuyUsd, formatUnits, parseSlippageInput, parseUsdInput, usdToBaseUnits } from '@/src/buy/amounts'
import { waitForConfirmation } from '@/src/buy/confirm'
import { clampCap, guardrails, preQuoteBlocks } from '@/src/buy/guardrails'
import { InputToken, useSettings, useTrades } from '@/src/store/storage'
import { Attribution, Body, Button, Card, ErrorText, Label, Num, Pill, Title, VerdictChip } from '@/src/ui/components'
import { useTheme } from '@/src/ui/theme'
import { walletError } from '@/src/wallet/errors'
import { GUARDRAILS } from '@/src/verdict/thresholds'
import { computeVerdict, shortMint } from '@/src/verdict/verdict'

const PRESETS = [1, 5, 10, 25, 50]
const SLIPPAGE_PRESETS = [50, 100, 200, 300]

const INPUT_MINTS: Record<InputToken, string> = { SOL: SOL_MINT, USDC: USDC_MINT, SKR: SKR_MINT }

type Phase =
  | { kind: 'idle' }
  | { kind: 'signing' }
  | { kind: 'confirming'; signature: string }
  | { kind: 'done'; signature: string; status: 'confirmed' | 'failed' | 'unconfirmed'; balance: string | null; error?: string }
  | { kind: 'error'; message: string }

export default function Buy() {
  const params = useLocalSearchParams<{ mint: string; usd?: string; input?: InputToken }>()
  const t = useTheme()
  const router = useRouter()
  const wallet = useSeekerWallet()
  const settings = useSettings()
  const trades = useTrades()

  const outMint = params.mint === 'SKR' ? SKR_MINT : params.mint
  const startUsd = parseUsdInput(params.usd ?? '1') || 1
  const [usd, setUsd] = useState(startUsd)
  // What the user typed in "Other amount". Empty while a preset is picked.
  const [typed, setTyped] = useState(PRESETS.includes(startUsd) ? '' : String(startUsd))
  // Slippage for this buy. Starts from Settings; changing it here doesn't change the default.
  const [slippageBps, setSlippageBps] = useState(settings.value.slippageBps)
  const [typedSlip, setTypedSlip] = useState(SLIPPAGE_PRESETS.includes(settings.value.slippageBps) ? '' : String(settings.value.slippageBps / 100))
  const [input, setInput] = useState<InputToken>(params.input ?? settings.value.inputToken)
  const inputMint = INPUT_MINTS[input === 'SKR' && outMint === SKR_MINT ? 'SOL' : input]
  // A quote is only valid for the exact amount and tokens it was fetched for.
  const quoteKey = `${usd}|${slippageBps}|${inputMint}|${outMint}`
  const [stored, setStored] = useState<{ key: string; result: SwapResult } | null>(null)
  const quote = stored?.key === quoteKey ? stored.result : null
  const [quoting, setQuoting] = useState(false)
  const [quoteError, setQuoteError] = useState<string | null>(null)
  const [now, setNow] = useState(() => Date.now())
  const [phase, setPhase] = useState<Phase>({ kind: 'idle' })

  const out = useQuery({ queryKey: ['check', outMint], queryFn: () => api.check(outMint), staleTime: 30_000 })
  const inTok = useQuery({ queryKey: ['check', inputMint], queryFn: () => api.check(inputMint), staleTime: 30_000 })
  const verdict = out.data ? computeVerdict(out.data) : null
  const cap = clampCap(settings.value.capUsd)
  const pre = verdict ? preQuoteBlocks({ verdict, amountUsd: usd, capUsd: cap, slippageBps }) : []

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(id)
  }, [])

  const getQuote = async () => {
    if (!wallet.account || !inTok.data) return
    setQuoting(true)
    setQuoteError(null)
    try {
      if (inTok.data.priceUsd === null || inTok.data.decimals === null) throw new Error(`Couldn't load the ${input} price.`)
      const amount = usdToBaseUnits(usd, inTok.data.priceUsd, inTok.data.decimals)
      const result = await api.swap({ inputMint, outputMint: outMint, amount, slippageBps, taker: wallet.account.address })
      setStored({ key: quoteKey, result })
    } catch (e) {
      setQuoteError(e instanceof Error && !('code' in e) ? e.message : describeError(e))
    } finally {
      setQuoting(false)
    }
  }

  const blocks =
    verdict && quote
      ? guardrails({
          verdict,
          amountUsd: usd,
          capUsd: cap,
          slippageBps,
          now,
          quote: { priceImpactPct: quote.quote.priceImpactPct, quotedAt: quote.quotedAt, hasTransaction: !!quote.transaction, simulationError: quote.simulationError },
        })
      : pre

  const sign = async () => {
    if (!quote?.transaction || !wallet.account || !out.data) return
    setPhase({ kind: 'signing' })
    let signature: string
    try {
      // The Jupiter transaction bytes go to the wallet unchanged. The wallet signs and sends.
      signature = await wallet.signAndSendRaw(toUint8Array(quote.transaction))
    } catch (e) {
      setPhase({ kind: 'error', message: walletError(e) })
      return
    }
    setPhase({ kind: 'confirming', signature })
    const rpc = wallet.client.rpc
    const outcome = await waitForConfirmation(
      {
        getSignatureStatuses: async (sigs) => (await rpc.getSignatureStatuses(sigs as any).send()).value as any,
        getBlockHeight: async () => Number(await rpc.getBlockHeight().send()),
      },
      signature,
      quote.lastValidBlockHeight,
    )
    await trades.record({
      signature,
      inputMint,
      outputMint: outMint,
      outputSymbol: out.data.symbol ?? shortMint(outMint),
      amountUsd: usd,
      inAmount: quote.quote.inAmount,
      outAmount: quote.quote.outAmount,
      time: Date.now(),
      status: outcome.status,
    })
    let balance: string | null = null
    if (outcome.status === 'confirmed') {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
      try {
        const res = await rpc
          .getTokenAccountsByOwner(toAddress(wallet.account.address), { mint: toAddress(outMint) }, { encoding: 'jsonParsed' })
          .send()
        const total = res.value.reduce((sum, a: any) => sum + Number(a.account.data.parsed.info.tokenAmount.uiAmountString ?? 0), 0)
        balance = total.toLocaleString('en-US', { maximumFractionDigits: 6 })
      } catch {
        balance = null
      }
    }
    setPhase({ kind: 'done', signature, status: outcome.status, balance, error: outcome.status === 'failed' ? outcome.error : undefined })
  }

  const outSym = out.data?.symbol?.toUpperCase() ?? shortMint(outMint ?? '')
  const age = quote ? Math.floor((now - quote.quotedAt) / 1000) : 0

  if (phase.kind === 'done') {
    return (
      <ScrollView contentContainerStyle={styles.content}>
        <Title>{phase.status === 'confirmed' ? 'Bought' : phase.status === 'failed' ? 'Transaction failed' : 'Not confirmed yet'}</Title>
        <Card>
          <Body>
            {phase.status === 'confirmed'
              ? `${formatBuyUsd(usd)} of ${outSym} is in your wallet.`
              : phase.status === 'failed'
                ? 'The swap failed on-chain. Only the network fee was spent.'
                : 'The wallet sent it, but it was not confirmed before the blockhash expired. Check Solscan.'}
          </Body>
          {phase.balance !== null ? <Body>New balance: {phase.balance} {outSym}</Body> : null}
          <Text style={{ color: t.link, fontSize: 15, textDecorationLine: 'underline' }} onPress={() => Linking.openURL(`https://solscan.io/tx/${phase.signature}`)}>
            View on Solscan: {shortMint(phase.signature)}
          </Text>
        </Card>
        <Button title="Done" onPress={() => router.back()} />
      </ScrollView>
    )
  }

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <View style={styles.between}>
        <Title>Buy {outSym}</Title>
        {verdict ? <VerdictChip label={verdict.label} /> : null}
      </View>
      {out.isLoading || inTok.isLoading ? <ActivityIndicator /> : null}
      {out.isError ? <ErrorText>{describeError(out.error)}</ErrorText> : null}
      {inTok.isError ? <ErrorText>{`Couldn't load the ${input} price.`}</ErrorText> : null}

      <Card>
        <Label>Amount</Label>
        <View style={styles.row}>
          {PRESETS.filter((v) => v <= cap).map((v) => (
            <Pill
              key={v}
              label={`$${v}`}
              active={!typed && usd === v}
              onPress={() => {
                setTyped('')
                setUsd(v)
              }}
            />
          ))}
        </View>
        <TextInput
          value={typed}
          onChangeText={(text) => {
            setTyped(text)
            setUsd(text.trim() ? parseUsdInput(text) : NaN)
          }}
          placeholder={`Other amount, up to ${formatBuyUsd(cap)}`}
          placeholderTextColor={t.muted}
          keyboardType="decimal-pad"
          inputMode="decimal"
          accessibilityLabel="Amount in US dollars"
          style={[styles.input, { color: t.text, borderColor: typed ? t.text : t.border }]}
        />
        <Label>Pay with</Label>
        <View style={styles.row}>
          {(['SOL', 'USDC', 'SKR'] as InputToken[]).filter((i) => !(i === 'SKR' && outMint === SKR_MINT)).map((i) => (
            <Pill key={i} label={i} active={input === i} onPress={() => setInput(i)} />
          ))}
        </View>
        <Label>Slippage</Label>
        <View style={styles.row}>
          {SLIPPAGE_PRESETS.map((v) => (
            <Pill
              key={v}
              label={`${v / 100}%`}
              active={!typedSlip && slippageBps === v}
              onPress={() => {
                setTypedSlip('')
                setSlippageBps(v)
              }}
            />
          ))}
        </View>
        <TextInput
          value={typedSlip}
          onChangeText={(text) => {
            setTypedSlip(text)
            setSlippageBps(text.trim() ? parseSlippageInput(text) : settings.value.slippageBps)
          }}
          placeholder={`Other slippage %, up to ${GUARDRAILS.maxSlippageBps / 100}%`}
          placeholderTextColor={t.muted}
          keyboardType="decimal-pad"
          inputMode="decimal"
          accessibilityLabel="Slippage in percent"
          style={[styles.input, { color: t.text, borderColor: typedSlip ? t.text : t.border }]}
        />
        <Body muted style={{ fontSize: 13 }}>Per-trade cap {formatBuyUsd(cap)} · mainnet · the default slippage is set in Settings</Body>
      </Card>

      {quote ? (
        <Card>
          <Label>Confirm</Label>
          <View style={styles.between}>
            <Body>You pay</Body>
            <Num>
              {inTok.data?.decimals != null ? formatUnits(quote.quote.inAmount, inTok.data.decimals) : quote.quote.inAmount} {input} (≈ {formatBuyUsd(usd)})
            </Num>
          </View>
          <View style={styles.between}>
            <Body>You get ≈</Body>
            <Num>
              {out.data?.decimals != null ? formatUnits(quote.quote.outAmount, out.data.decimals) : quote.quote.outAmount} {outSym}
            </Num>
          </View>
          <View style={styles.between}>
            <Body>At least</Body>
            <Num>
              {out.data?.decimals != null ? formatUnits(quote.quote.minOutAmount, out.data.decimals) : quote.quote.minOutAmount} {outSym}
            </Num>
          </View>
          <View style={styles.between}>
            <Body>Price impact</Body>
            <Num>{quote.quote.priceImpactPct.toFixed(2)}%</Num>
          </View>
          <View style={styles.between}>
            <Body>Route</Body>
            <Num style={{ flexShrink: 1, textAlign: 'right' }}>{quote.quote.route.join(' → ') || '—'}</Num>
          </View>
          <Body muted style={{ fontSize: 13 }}>Quote age {age}s (max {GUARDRAILS.maxQuoteAgeMs / 1000}s)</Body>
        </Card>
      ) : null}

      {blocks.length > 0 ? (
        <Card>
          <Label>Blocked</Label>
          {blocks.map((b) => (
            <ErrorText key={b.code}>• {b.message}</ErrorText>
          ))}
          {verdict?.realAlternative ? (
            <Button title="Check the real one" onPress={() => router.replace(`/token/${verdict.realAlternative!.mint}`)} />
          ) : null}
        </Card>
      ) : null}
      {quoteError ? <ErrorText>{quoteError}</ErrorText> : null}
      {phase.kind === 'error' ? <ErrorText>{phase.message}</ErrorText> : null}

      {!wallet.account ? (
        <Button title="Connect wallet" onPress={() => wallet.connect().catch((e) => setPhase({ kind: 'error', message: walletError(e) }))} />
      ) : !quote || blocks.some((b) => b.code === 'stale_quote') ? (
        <Button
          title={quote ? 'Refresh quote' : 'Get quote'}
          loading={quoting}
          disabled={!verdict || !inTok.data || pre.length > 0}
          onPress={getQuote}
        />
      ) : (
        <Button
          title={phase.kind === 'signing' ? 'Waiting for wallet…' : phase.kind === 'confirming' ? 'Confirming…' : `Sign and buy ${formatBuyUsd(usd)}`}
          loading={phase.kind === 'signing' || phase.kind === 'confirming'}
          disabled={blocks.length > 0}
          onPress={sign}
        />
      )}
      <Body muted style={{ fontSize: 13 }}>
        Buying needs a funded mainnet wallet. Your wallet signs and sends the transaction; Peek never holds your keys.
      </Body>
      <Attribution extra="Route by Jupiter" />
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  input: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, minHeight: 48, fontSize: 15 },
  content: { padding: 16, gap: 12 },
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  row: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
})
