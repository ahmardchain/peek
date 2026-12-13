// Pure mappers from CoinGecko on-chain responses to the small shapes Peek uses.
// No network access here, so these are unit-tested against fixtures.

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
  // Sources that failed or that the API plan does not cover. The app says exactly what is missing.
  missing: string[]
}

export interface WatchRow {
  mint: string
  priceUsd: number | null
  change24hPct: number | null
  liquidityUsd: number | null
}

type Json = Record<string, any>

export function num(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null
  const n = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(n) ? n : null
}

// CoinGecko ids look like "solana_<address>".
export function stripNetwork(id: unknown): string {
  const s = String(id ?? '')
  const i = s.indexOf('_')
  return i >= 0 ? s.slice(i + 1) : s
}

function authority(value: unknown): TokenInfo['mintAuthority'] {
  if (value === null || value === undefined) return 'unknown'
  const s = String(value).toLowerCase()
  if (s === 'no' || s === 'false' || s === 'renounced') return 'renounced'
  if (s === 'yes' || s === 'true') return 'set'
  return 'unknown'
}

export function mapPool(pool: Json): PoolSummary {
  const a = pool?.attributes ?? {}
  const h24 = a.transactions?.h24
  const tx = h24 ? (num(h24.buys) ?? 0) + (num(h24.sells) ?? 0) : null
  return {
    address: String(a.address ?? stripNetwork(pool?.id)),
    name: String(a.name ?? ''),
    reserveUsd: num(a.reserve_in_usd),
    createdAt: a.pool_created_at ?? null,
    tx24h: tx,
  }
}

// /onchain/networks/solana/tokens/{mint}?include=top_pools
export function mapToken(body: Json) {
  const a = body?.data?.attributes ?? {}
  const pools = Array.isArray(body?.included)
    ? body.included.filter((x: Json) => x?.type === 'pool').map(mapPool)
    : null
  return {
    name: a.name ?? null,
    symbol: a.symbol ?? null,
    decimals: num(a.decimals),
    imageUrl: a.image_url && a.image_url !== 'missing.png' ? a.image_url : null,
    priceUsd: num(a.price_usd),
    fdvUsd: num(a.fdv_usd),
    liquidityUsd: num(a.total_reserve_in_usd),
    volume24hUsd: num(a.volume_usd?.h24),
    coingeckoCoinId: a.coingecko_coin_id ?? null,
    pools,
  }
}

// /onchain/networks/solana/tokens/{mint}/info
export function mapInfo(body: Json): TokenInfo {
  const a = body?.data?.attributes ?? {}
  const holders = a.holders?.count ?? a.holders
  return {
    mintAuthority: authority(a.mint_authority),
    freezeAuthority: authority(a.freeze_authority),
    holders: num(holders),
    gtScore: num(a.gt_score),
  }
}

// /onchain/search/pools?query=&network=solana&include=base_token
// Groups pools by base token and keeps tokens whose symbol or name matches, except `exceptMint`.
export function mapSameName(body: Json, symbol: string, name: string | null, exceptMint: string): SameNameToken[] {
  const tokens = new Map<string, Json>()
  for (const t of body?.included ?? []) {
    if (t?.type === 'token') tokens.set(String(t.id), t.attributes ?? {})
  }
  const sym = symbol.trim().toLowerCase()
  const nm = (name ?? '').trim().toLowerCase()
  const out = new Map<string, SameNameToken>()
  for (const pool of body?.data ?? []) {
    const baseId = pool?.relationships?.base_token?.data?.id
    if (!baseId) continue
    const t = tokens.get(String(baseId)) ?? {}
    const mint = String(t.address ?? stripNetwork(baseId))
    if (mint === exceptMint) continue
    const tSym = String(t.symbol ?? '').trim().toLowerCase()
    const tName = String(t.name ?? '').trim().toLowerCase()
    if (!(tSym === sym || (nm && tName === nm))) continue
    const reserve = num(pool?.attributes?.reserve_in_usd) ?? 0
    const prev = out.get(mint)
    if (prev) prev.liquidityUsd += reserve
    else
      out.set(mint, {
        mint,
        symbol: String(t.symbol ?? ''),
        name: String(t.name ?? ''),
        coingeckoCoinId: t.coingecko_coin_id ?? null,
        liquidityUsd: reserve,
      })
  }
  return [...out.values()].sort((x, y) => y.liquidityUsd - x.liquidityUsd)
}

// /onchain/simple/networks/solana/token_price/{mints}
export function mapWatch(body: Json, mints: string[]): WatchRow[] {
  const a = body?.data?.attributes ?? {}
  const pick = (obj: Json | undefined, mint: string) => {
    if (!obj) return null
    return num(obj[mint] ?? obj[mint.toLowerCase()])
  }
  return mints.map((mint) => ({
    mint,
    priceUsd: pick(a.token_prices, mint),
    change24hPct: pick(a.h24_price_change_percentage, mint),
    liquidityUsd: pick(a.total_reserve_in_usd, mint),
  }))
}
