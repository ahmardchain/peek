// Every threshold Peek uses to judge a token or block a buy. The README shows this table.
export const THRESHOLDS = {
  // Real: listed on CoinGecko and at least this much liquidity.
  realMinLiquidityUsd: 100_000,
  // Copycat: unlisted, and a same-symbol token has more than this multiple of its liquidity.
  copycatLiquidityMultiple: 10,
  // Risk signals (two or more make a token Risky).
  riskLowLiquidityUsd: 10_000,
  riskYoungPoolHours: 24,
  riskLowTx24h: 50,
} as const

export const GUARDRAILS = {
  defaultCapUsd: 5,
  maxCapUsd: 50,
  maxPriceImpactPct: 3,
  minLiquidityUsd: 10_000,
  maxQuoteAgeMs: 20_000,
  defaultSlippageBps: 100,
  // The Peek server refuses swaps above 5% slippage (server/src/index.ts).
  maxSlippageBps: 500,
} as const
