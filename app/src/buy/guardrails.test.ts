import { describe, expect, it } from 'vitest'
import { clampCap, guardrails } from './guardrails'

const NOW = 1_000_000
const ok = { verdict: { label: 'Real' as const, liquidityUsd: 1_000_000 }, amountUsd: 5, capUsd: 5, now: NOW }
const goodQuote = { priceImpactPct: 0.2, quotedAt: NOW - 1_000, hasTransaction: true, simulationError: null }
const codes = (b: { code: string }[]) => b.map((x) => x.code)

describe('guardrails', () => {
  it('passes a clean $5 buy of a real token with a fresh quote', () => {
    expect(guardrails({ ...ok, quote: goodQuote })).toEqual([])
  })

  it.each([
    ['copycat', { ...ok, verdict: { label: 'Copycat' as const, liquidityUsd: 1_000_000 } }],
    ['over_cap', { ...ok, amountUsd: 6 }],
    ['bad_amount', { ...ok, amountUsd: 0 }],
    ['bad_slippage', { ...ok, slippageBps: 0 }],
    ['bad_slippage', { ...ok, slippageBps: 501 }],
    ['bad_slippage', { ...ok, slippageBps: NaN }],
    ['low_liquidity', { ...ok, verdict: { label: 'Unknown' as const, liquidityUsd: 9_999 } }],
    ['low_liquidity', { ...ok, verdict: { label: 'Unknown' as const, liquidityUsd: null } }],
    ['price_impact', { ...ok, quote: { ...goodQuote, priceImpactPct: 3.01 } }],
    ['stale_quote', { ...ok, quote: { ...goodQuote, quotedAt: NOW - 20_001 } }],
    ['no_transaction', { ...ok, quote: { ...goodQuote, hasTransaction: false, simulationError: 'insufficient funds' } }],
  ])('blocks %s', (code, input) => {
    const blocks = guardrails(input as any)
    expect(codes(blocks)).toContain(code)
    expect(blocks.every((b) => b.message.length > 0)).toBe(true)
  })

  it('allows slippage from 0.01% up to 5%', () => {
    expect(codes(guardrails({ ...ok, slippageBps: 1, quote: goodQuote }))).toEqual([])
    expect(codes(guardrails({ ...ok, slippageBps: 500, quote: goodQuote }))).toEqual([])
  })

  it('a quote exactly 20s old is still fresh', () => {
    expect(codes(guardrails({ ...ok, quote: { ...goodQuote, quotedAt: NOW - 20_000 } }))).not.toContain('stale_quote')
  })

  it('caps the per-trade limit at $50 and defaults to $5', () => {
    expect(clampCap(500)).toBe(50)
    expect(clampCap(NaN)).toBe(5)
    expect(codes(guardrails({ ...ok, amountUsd: 51, capUsd: 500 }))).toContain('over_cap')
  })
})
