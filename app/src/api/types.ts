// Shapes returned by the Peek API (server/src/shape.ts, server/src/jupiter.ts). Keep in sync.

export interface PoolSummary {
  address: string
  name: string
  reserveUsd: number | null
  createdAt: string | null
  tx24h: number | null
}

export interface TokenInfo {
  mintAuthority: 'renounced' | 'set' | 'unknown'
  freezeAuthority: 'renounced' | 'set' | 'unknown'
  holders: number | null
  gtScore: number | null
}

export interface SameNameToken {
  mint: string
  symbol: string
  name: string
  coingeckoCoinId: string | null
  liquidityUsd: number
}

export interface CheckResult {
  mint: string
  name: string | null
  symbol: string | null
  decimals: number | null
  imageUrl: string | null
  priceUsd: number | null
  fdvUsd: number | null
  liquidityUsd: number | null
  volume24hUsd: number | null
  coingeckoCoinId: string | null
  info: TokenInfo | null
  pools: PoolSummary[] | null
  sameName: SameNameToken[] | null
  missing: string[]
}

export interface WatchRow {
  mint: string
  priceUsd: number | null
  change24hPct: number | null
  liquidityUsd: number | null
}

export interface WalletProfile {
  address: string
  seekerGenesisToken: boolean | null
  skrName: string | null
  skrNameIsPrimary: boolean
}

export interface SwapQuote {
  inputMint: string
  outputMint: string
  inAmount: string
  outAmount: string
  minOutAmount: string
  slippageBps: number
  priceImpactPct: number
  route: string[]
}

export interface SwapResult {
  quote: SwapQuote
  transaction: string | null
  lastValidBlockHeight: number
  simulationError: string | null
  quotedAt: number
}
