// Hard blocks checked before the wallet opens. Each block carries the reason shown to the user.
import { GUARDRAILS as G } from '@/src/verdict/thresholds'
import type { Verdict } from '@/src/verdict/verdict'
import { formatUsd } from '@/src/verdict/verdict'
import { formatBuyUsd } from './amounts'

export type BlockCode = 'copycat' | 'over_cap' | 'price_impact' | 'low_liquidity' | 'stale_quote' | 'no_transaction' | 'bad_amount' | 'bad_slippage'

export interface Block {
  code: BlockCode
  message: string
}

export interface GuardInput {
  verdict: Pick<Verdict, 'label' | 'liquidityUsd'>
  amountUsd: number
  capUsd: number
  // Basis points (100 = 1%). Optional so older callers keep working.
  slippageBps?: number
  quote?: { priceImpactPct: number; quotedAt: number; hasTransaction: boolean; simulationError: string | null }
  now: number
}

export function clampCap(capUsd: number): number {
  if (!Number.isFinite(capUsd) || capUsd <= 0) return G.defaultCapUsd
  return Math.min(capUsd, G.maxCapUsd)
}

// Checks that do not need a quote: run before fetching one.
export function preQuoteBlocks({ verdict, amountUsd, capUsd, slippageBps }: Omit<GuardInput, 'quote' | 'now'>): Block[] {
  const blocks: Block[] = []
  const cap = clampCap(capUsd)
  if (slippageBps !== undefined && !(Number.isInteger(slippageBps) && slippageBps >= 1 && slippageBps <= G.maxSlippageBps))
    blocks.push({ code: 'bad_slippage', message: `Slippage must be between 0.01% and ${G.maxSlippageBps / 100}%.` })
  if (verdict.label === 'Copycat') blocks.push({ code: 'copycat', message: 'Peek blocks buying a copycat. Check the real token instead.' })
  if (!Number.isFinite(amountUsd) || amountUsd <= 0) blocks.push({ code: 'bad_amount', message: 'Enter an amount above $0.' })
  else if (amountUsd > cap) blocks.push({ code: 'over_cap', message: `${formatBuyUsd(amountUsd)} is over your ${formatBuyUsd(cap)} per-trade cap.` })
  if (verdict.liquidityUsd === null || verdict.liquidityUsd < G.minLiquidityUsd)
    blocks.push({
      code: 'low_liquidity',
      message:
        verdict.liquidityUsd === null
          ? 'Liquidity is unknown, so Peek will not buy it.'
          : `Liquidity is ${formatUsd(verdict.liquidityUsd)}, under the ${formatUsd(G.minLiquidityUsd)} minimum.`,
    })
  return blocks
}

export function guardrails(input: GuardInput): Block[] {
  const blocks = preQuoteBlocks(input)
  const q = input.quote
  if (!q) return blocks
  if (q.priceImpactPct > G.maxPriceImpactPct)
    blocks.push({ code: 'price_impact', message: `Price impact is ${q.priceImpactPct.toFixed(2)}%, over the ${G.maxPriceImpactPct}% limit.` })
  if (input.now - q.quotedAt > G.maxQuoteAgeMs) blocks.push({ code: 'stale_quote', message: 'The quote is older than 20 seconds. Refresh it.' })
  if (!q.hasTransaction)
    blocks.push({
      code: 'no_transaction',
      message: q.simulationError
        ? 'The swap failed in simulation. The wallet may not have enough SOL for the amount plus fees.'
        : 'Jupiter did not return a transaction.',
    })
  return blocks
}
