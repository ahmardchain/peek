import { describe, expect, it } from 'vitest'
import type { CheckResult } from '@/src/api/types'
import { computeVerdict, formatUsd, shortMint } from './verdict'

// Fixtures for tests only. Real numbers in the app always come from the Peek API.
const NOW = Date.parse('2026-12-13T12:00:00Z')
const daysAgo = (d: number) => new Date(NOW - d * 86_400_000).toISOString()
const hoursAgo = (h: number) => new Date(NOW - h * 3_600_000).toISOString()

function token(over: Partial<CheckResult> = {}): CheckResult {
  return {
    mint: 'MINTaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa1111',
    name: 'Bonk',
    symbol: 'Bonk',
    decimals: 5,
    imageUrl: null,
    priceUsd: 0.00002,
    fdvUsd: 1_000_000_000,
    liquidityUsd: 5_000_000,
    volume24hUsd: 1_000_000,
    coingeckoCoinId: 'bonk',
    info: { mintAuthority: 'renounced', freezeAuthority: 'renounced', holders: 900_000, gtScore: 80 },
    pools: [{ address: 'P1', name: 'BONK / SOL', reserveUsd: 3_000_000, createdAt: daysAgo(700), tx24h: 5000 }],
    sameName: [],
    missing: [],
    ...over,
  }
}

const REAL_TWIN = { mint: 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263', symbol: 'Bonk', name: 'Bonk', coingeckoCoinId: 'bonk', liquidityUsd: 5_000_000 }

const cases: { name: string; input: CheckResult; label: string; reason?: RegExp }[] = [
  { name: 'real: listed with deep liquidity', input: token(), label: 'Real', reason: /Listed on CoinGecko with \$5\.0M/ },
  {
    name: 'copycat: unlisted, a listed token shares the symbol',
    input: token({ coingeckoCoinId: null, liquidityUsd: 2_000, sameName: [REAL_TWIN] }),
    label: 'Copycat',
    reason: /listed on CoinGecko is DezX…B263/,
  },
  {
    name: 'copycat: unlisted, an unlisted twin has >10x liquidity',
    input: token({ coingeckoCoinId: null, liquidityUsd: 20_000, sameName: [{ ...REAL_TWIN, coingeckoCoinId: null, liquidityUsd: 300_000 }] }),
    label: 'Copycat',
    reason: /more than 10×/,
  },
  {
    name: 'risky: fresh pool and few trades',
    input: token({ coingeckoCoinId: null, liquidityUsd: 50_000, pools: [{ address: 'P', name: '', reserveUsd: 50_000, createdAt: hoursAgo(3), tx24h: 12 }] }),
    label: 'Risky',
    reason: /3 hours old/,
  },
  {
    name: 'risky: low liquidity and mint authority set',
    input: token({ coingeckoCoinId: null, liquidityUsd: 4_000, info: { mintAuthority: 'set', freezeAuthority: 'renounced', holders: 30, gtScore: null } }),
    label: 'Risky',
    reason: /Mint authority is not renounced/,
  },
  {
    name: 'unknown: one risk signal only (freeze set), unlisted',
    input: token({ coingeckoCoinId: null, info: { mintAuthority: 'renounced', freezeAuthority: 'set', holders: 10, gtScore: null } }),
    label: 'Unknown',
    reason: /Not listed on CoinGecko/,
  },
  {
    name: 'unknown: missing info and pools says what is missing',
    input: token({ coingeckoCoinId: null, liquidityUsd: null, pools: null, info: null, sameName: null, missing: ['token info (mint/freeze authority, holders)', 'pools'] }),
    label: 'Unknown',
    reason: /Missing: pools/,
  },
  {
    name: 'unknown: listed but low liquidity is not Real',
    input: token({ liquidityUsd: 40_000 }),
    label: 'Unknown',
    reason: /only \$40\.0k of liquidity \(Real needs \$100\.0k\)/,
  },
  {
    name: 'risky: listed, low liquidity and fresh pool (two signals)',
    input: token({ liquidityUsd: 5_000, pools: [{ address: 'P', name: '', reserveUsd: 5_000, createdAt: hoursAgo(5), tx24h: 900 }] }),
    label: 'Risky',
  },
  {
    name: 'real: authorities set are notes, not blockers (USDC-style)',
    input: token({ info: { mintAuthority: 'set', freezeAuthority: 'set', holders: 1, gtScore: 99 } }),
    label: 'Real',
    reason: /Freeze authority is set/,
  },
  {
    name: 'not a copycat when the search failed',
    input: token({ coingeckoCoinId: null, sameName: null }),
    label: 'Unknown',
    reason: /Could not search for same-name tokens/,
  },
]

describe('computeVerdict', () => {
  it.each(cases)('$name', ({ input, label, reason }) => {
    const v = computeVerdict(input, NOW)
    expect(v.label).toBe(label)
    if (reason) expect(v.reasons.join(' ')).toMatch(reason)
    expect(v.reasons.length).toBeGreaterThan(0)
  })

  it('points a copycat at the real token', () => {
    const v = computeVerdict(token({ coingeckoCoinId: null, liquidityUsd: 2_000, sameName: [REAL_TWIN] }), NOW)
    expect(v.realAlternative?.mint).toBe(REAL_TWIN.mint)
  })

  it('reports pool age in days and falls back to pool reserves for liquidity', () => {
    const v = computeVerdict(token({ liquidityUsd: null }), NOW)
    expect(v.ageDays).toBeCloseTo(700)
    expect(v.liquidityUsd).toBe(3_000_000)
  })
})

it('formatters', () => {
  expect(shortMint('DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263')).toBe('DezX…B263')
  expect(formatUsd(1_262_950)).toBe('$1.3M')
  expect(formatUsd(950)).toBe('$950')
})
