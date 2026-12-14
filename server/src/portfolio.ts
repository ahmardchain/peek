// A wallet's portfolio for the edge panel: what the holdings are worth, what moved them today,
// realised and unrealised PnL, recent trades, and a 24h price line for the biggest movers.
// All numbers come from CoinGecko's on-chain wallet endpoints (Analyst plan and above); nothing is estimated
// except the 24h $ move, which is worked out from each holding's value and its 24h price change.
import type { Env } from './env'
import { cg, UpstreamError } from './coingecko'
import { num } from './shape'

type Json = Record<string, any>

// CoinGecko lists native SOL with its own address; price lines use the wrapped-SOL mint.
export const WSOL = 'So11111111111111111111111111111111111111112'
const MAX_HOLDINGS = 20
const MAX_TRADES = 5
const MOVERS = 3
// Skip dust tokens whose pools hold almost nothing (CoinGecko's reserve_in_usd_min filter).
export const MIN_RESERVE_USD = 1000
// Movers are the holdings that moved most in dollars today. Moves under a cent still count (a small wallet
// may have nothing bigger) and the app and panel show them as "<$0.01"; a holding that didn't move, or a
// stablecoin, is left out.

// Stablecoins never count as movers: their 24h "move" is just peg noise. Known Solana mints, plus any token
// with a stablecoin symbol that is priced at about $1 (so a fake "USDC" worth nothing is not hidden).
export const STABLE_MINTS = new Set([
  'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v', // USDC
  'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB', // USDT
  '2b1kV6DkPAnxd5ixfnxCpjxmKwqjjaYmCZfHsFu24GXo', // PYUSD
  'USDSwr9ApdHk5bvJKMjzff41FfuX8bSxdKcR81vTwcA', // USDS
  'USD1ttGY1N17NEEHLmELoaybftRBUSErhqYiQzvEmuB', // USD1
])
const STABLE_SYMBOLS = new Set(['USDC', 'USDT', 'PYUSD', 'USDS', 'USD1', 'USDG', 'USDE', 'FDUSD', 'DAI', 'USDH', 'UXD', 'EURC'])

export function isStablecoin(h: Pick<Holding, 'mint' | 'symbol' | 'priceUsd'>): boolean {
  if (STABLE_MINTS.has(h.mint)) return true
  const sym = h.symbol.toUpperCase()
  if (!STABLE_SYMBOLS.has(sym) || h.priceUsd == null) return false
  // EURC tracks the euro, not the dollar.
  const peg = sym === 'EURC' ? null : 1
  return peg === null ? h.priceUsd > 0.8 && h.priceUsd < 1.4 : Math.abs(h.priceUsd - peg) < 0.03
}

export interface Holding {
  mint: string
  symbol: string
  name: string | null
  balance: number | null
  priceUsd: number | null
  valueUsd: number | null
  change24hPct: number | null
  // Dollar change over 24h from the price move alone (balance taken as unchanged).
  change24hUsd: number | null
  realizedPnlUsd: number | null
  unrealizedPnlUsd: number | null
  avgBuyPriceUsd: number | null
  // Worth more than all the liquidity in the token's pools, so the price can't be realised.
  // Shown, but left out of the total and the movers.
  overLiquidity: boolean
}

export interface Mover {
  mint: string
  symbol: string
  change24hUsd: number
  change24hPct: number | null
  // Hourly closes over the last 24h, oldest first; null when CoinGecko returned none.
  spark: number[] | null
}

export interface Trade {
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
  // Symbols of holdings left out of the total because they are worth more than their pools' liquidity.
  leftOut: string[]
  trades: Trade[]
  // Parts CoinGecko did not return; the panel says so instead of showing a number.
  missing: string[]
}

// Value 24h ago, from today's value and the 24h % change: v / (1 + p/100). The move is the difference.
export function priceMoveUsd(valueUsd: number | null, pct: number | null): number | null {
  if (valueUsd == null || pct == null || pct <= -100) return null
  return valueUsd - valueUsd / (1 + pct / 100)
}

// CoinGecko's docs don't say which address native SOL has in PnL token_stats, so accept every form
// it could take: the wrapped-SOL mint, the System Program id, or a solana entry with symbol SOL.
const SYSTEM_PROGRAM = '11111111111111111111111111111111'
function nativeStats(stats: Map<string, Json>): Json | undefined {
  return stats.get(WSOL) ?? stats.get(SYSTEM_PROGRAM) ?? stats.get('native') ??
    [...stats.values()].find((s) => String(s?.symbol ?? '').toUpperCase() === 'SOL')
}

export function mapHoldings(balancesBody: Json, pnlBody: Json | null): Holding[] {
  const balances: Json[] = balancesBody?.data?.attributes?.balances ?? []
  const stats = new Map<string, Json>()
  for (const s of pnlBody?.data?.attributes?.token_stats ?? []) {
    if (s?.network === 'solana' || s?.network == null) stats.set(String(s.address), s)
  }
  return balances
    .filter((b) => b?.network === 'solana' || b?.network == null)
    .slice(0, MAX_HOLDINGS)
    .map((b) => {
      const mint = String(b.address)
      const decimals = num(b.decimals)
      const raw = num(b.balance_raw)
      const balance = num(b.balance) ?? (raw != null && decimals != null ? raw / 10 ** decimals : null)
      const valueUsd = num(b.value_usd)
      const reserve = num(b.total_reserve_in_usd)
      const pct = num(b.h24_price_change_percentage)
      const s = stats.get(mint) ?? (b.token_type === 'native' ? nativeStats(stats) : undefined)
      return {
        mint: b.token_type === 'native' ? WSOL : mint,
        symbol: String(b.symbol ?? '').toUpperCase() || mint.slice(0, 4),
        name: b.name ?? null,
        balance,
        priceUsd: num(b.price_usd),
        valueUsd,
        change24hPct: pct,
        change24hUsd: priceMoveUsd(valueUsd, pct),
        realizedPnlUsd: s ? num(s.realized_pnl_usd) : null,
        unrealizedPnlUsd: s ? num(s.unrealized_pnl_usd) : null,
        avgBuyPriceUsd: s ? num(s.average_buy_price_usd) : null,
        overLiquidity: valueUsd != null && reserve != null && valueUsd > reserve,
      }
    })
}

export function pickMovers(holdings: Holding[], n = MOVERS): Omit<Mover, 'spark'>[] {
  return holdings
    .filter((h) => !h.overLiquidity && !isStablecoin(h) && h.change24hUsd != null && h.change24hUsd !== 0)
    .sort((a, b) => Math.abs(b.change24hUsd!) - Math.abs(a.change24hUsd!))
    .slice(0, n)
    .map((h) => ({ mint: h.mint, symbol: h.symbol, change24hUsd: h.change24hUsd!, change24hPct: h.change24hPct }))
}

export function mapTrades(body: Json, symbols: Map<string, string>): Trade[] {
  const rows: Json[] = body?.data ?? []
  return rows
    .map((r) => r?.attributes ?? {})
    .filter((a) => !a.is_anomalous && (a.kind === 'buy' || a.kind === 'sell') && a.tx_hash)
    .slice(0, MAX_TRADES)
    .map((a) => {
      const buy = a.kind === 'buy'
      // A buy receives the token (to_token); a sell gives it up (from_token).
      const mint = String(buy ? a.to_token_address : a.from_token_address)
      return {
        tx: String(a.tx_hash),
        time: String(a.block_timestamp),
        kind: a.kind,
        mint,
        symbol: symbols.get(mint) ?? `${mint.slice(0, 4)}…${mint.slice(-4)}`,
        tokenAmount: num(buy ? a.to_token_amount : a.from_token_amount),
        usd: num(a.volume_in_usd),
      }
    })
}

export function mapSpark(body: Json): number[] | null {
  const list: unknown[] = body?.data?.attributes?.ohlcv_list ?? []
  // ohlcv_list rows are [timestamp, open, high, low, close, volume], newest first.
  const closes = list
    .map((row) => (Array.isArray(row) ? ([num(row[0]), num(row[4])] as const) : null))
    .filter((p): p is readonly [number, number] => p != null && p[0] != null && p[1] != null)
    .sort((a, b) => a[0] - b[0])
    .map((p) => p[1])
  return closes.length >= 2 ? closes : null
}

function sum(values: (number | null)[]): number | null {
  const present = values.filter((v): v is number => v != null)
  return present.length ? present.reduce((a, b) => a + b, 0) : null
}

export async function portfolio(env: Env, wallet: string, fetcher: typeof fetch = fetch): Promise<Portfolio> {
  const missing: string[] = []
  const [balRes, pnlRes, tradesRes] = await Promise.allSettled([
    cg(env, `/onchain/wallets/${wallet}/balances?networks=solana&per_page=${MAX_HOLDINGS}&reserve_in_usd_min=${MIN_RESERVE_USD}`, fetcher),
    cg(env, `/onchain/wallets/${wallet}/pnl?networks=solana&per_page=100`, fetcher),
    cg(env, `/onchain/networks/solana/wallets/${wallet}/trades?per_page=${MAX_TRADES * 2}`, fetcher),
  ])
  // Without balances there is nothing to show; pass the upstream error on (403 means the plan does not cover it).
  if (balRes.status === 'rejected') throw balRes.reason instanceof UpstreamError ? balRes.reason : new UpstreamError(0, 'balances')

  const pnlBody = pnlRes.status === 'fulfilled' ? pnlRes.value : null
  if (!pnlBody) missing.push('pnl')
  const holdings = mapHoldings(balRes.value, pnlBody)

  const symbols = new Map<string, string>()
  for (const h of holdings) symbols.set(h.mint, h.symbol)
  for (const s of pnlBody?.data?.attributes?.token_stats ?? []) if (s?.address && s?.symbol) symbols.set(String(s.address), String(s.symbol).toUpperCase())

  let trades: Trade[] = []
  if (tradesRes.status === 'fulfilled') trades = mapTrades(tradesRes.value, symbols)
  else missing.push('trades')

  const top = pickMovers(holdings)
  const sparks = await Promise.allSettled(
    top.map((m) => cg(env, `/onchain/networks/solana/tokens/${m.mint}/ohlcv/hour?aggregate=1&limit=24&currency=usd`, fetcher)),
  )
  const movers: Mover[] = top.map((m, i) => {
    const s = sparks[i]
    return { ...m, spark: s.status === 'fulfilled' ? mapSpark(s.value) : null }
  })
  if (sparks.some((s) => s.status === 'rejected')) missing.push('price lines')

  // Our own sum rather than CoinGecko's total_value_usd, so holdings priced above their liquidity are left out.
  const counted = holdings.filter((h) => !h.overLiquidity)
  const totalValueUsd = sum(counted.map((h) => h.valueUsd))
  const change24hUsd = sum(counted.map((h) => h.change24hUsd))
  const before = totalValueUsd != null && change24hUsd != null ? totalValueUsd - change24hUsd : null
  const p = pnlBody?.data?.attributes ?? null

  return {
    wallet,
    totalValueUsd,
    change24hUsd,
    change24hPct: before && before > 0 && change24hUsd != null ? (change24hUsd / before) * 100 : null,
    realizedPnlUsd: p ? num(p.total_realized_pnl_usd) : null,
    unrealizedPnlUsd: p ? num(p.total_unrealized_pnl_usd) : null,
    holdings,
    movers,
    leftOut: holdings.filter((h) => h.overLiquidity).map((h) => h.symbol),
    trades,
    missing,
  }
}
