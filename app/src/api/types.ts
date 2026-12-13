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

// GET /portfolio/:wallet (server/src/portfolio.ts). Nulls mean CoinGecko did not return that number.
export interface Holding {
  mint: string
  symbol: string
  name: string | null
  balance: number | null
  priceUsd: number | null
  valueUsd: number | null
  change24hPct: number | null
  change24hUsd: number | null
  realizedPnlUsd: number | null
  unrealizedPnlUsd: number | null
  avgBuyPriceUsd: number | null
  // Worth more than all its pool liquidity: shown, but left out of the total and the movers.
  overLiquidity: boolean
}

export interface Mover {
  mint: string
  symbol: string
  change24hUsd: number
  change24hPct: number | null
  // Hourly closes over the last 24h, oldest first.
  spark: number[] | null
}

export interface PortfolioTrade {
  tx: string
  time: string
  kind: 'buy' | 'sell'
  mint: string
  symbol: string
  tokenAmount: number | null
  usd: number | null
}

export interface Portfolio {
  wallet: string
  totalValueUsd: number | null
  change24hUsd: number | null
  change24hPct: number | null
  realizedPnlUsd: number | null
  unrealizedPnlUsd: number | null
  holdings: Holding[]
  movers: Mover[]
  leftOut: string[]
  trades: PortfolioTrade[]
  missing: string[]
}
