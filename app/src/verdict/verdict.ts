// Pure verdict logic. Input: what the Peek API returned for one mint. Output: a label and plain-English reasons.
// Precedence: Copycat, then Real, then Risky, then Unknown.
import type { CheckResult, SameNameToken } from '../api/types'
import { THRESHOLDS as T } from './thresholds'

export type VerdictLabel = 'Real' | 'Copycat' | 'Risky' | 'Unknown'

export interface Verdict {
  label: VerdictLabel
  reasons: string[]
  liquidityUsd: number | null
  ageDays: number | null
  listed: boolean
  // For a copycat: the token it imitates, so the user can check the real one.
  realAlternative: SameNameToken | null
  missing: string[]
}

export function shortMint(mint: string): string {
  return mint.length > 10 ? `${mint.slice(0, 4)}…${mint.slice(-4)}` : mint
}

export function formatUsd(n: number): string {
  if (n >= 1_000_000_000) return `$${(n / 1_000_000_000).toFixed(1)}B`
  if (n >= 1_000_000) return `$${(n / 1_000_000).toFixed(1)}M`
  if (n >= 1_000) return `$${(n / 1_000).toFixed(1)}k`
  return `$${n.toFixed(0)}`
}

export function liquidityOf(c: CheckResult): number | null {
  if (c.liquidityUsd !== null) return c.liquidityUsd
  if (c.pools && c.pools.length > 0) {
    const known = c.pools.map((p) => p.reserveUsd).filter((r): r is number => r !== null)
    return known.length ? known.reduce((a, b) => a + b, 0) : null
  }
  return null
}

export function topPoolAgeHours(c: CheckResult, now: number): number | null {
  const created = c.pools?.[0]?.createdAt
  if (!created) return null
  const t = Date.parse(created)
  return Number.isFinite(t) ? Math.max(0, (now - t) / 3_600_000) : null
}

function ageText(hours: number): string {
  if (hours < 1) return 'less than an hour'
  if (hours < 48) return `${Math.floor(hours)} hours`
  return `${Math.floor(hours / 24)} days`
}

export function computeVerdict(c: CheckResult, now: number = Date.now()): Verdict {
  const sym = c.symbol ? `$${c.symbol.toUpperCase()}` : 'this token'
  const listed = !!c.coingeckoCoinId
  const liquidity = liquidityOf(c)
  const ageHours = topPoolAgeHours(c, now)
  const ageDays = ageHours === null ? null : ageHours / 24
  const missing = [...c.missing]
  const base = { liquidityUsd: liquidity, ageDays, listed, missing }

  // Copycat
  if (!listed && c.sameName) {
    const listedTwin = c.sameName.filter((t) => t.coingeckoCoinId).sort((a, b) => b.liquidityUsd - a.liquidityUsd)[0]
    const biggerTwin = c.sameName.find((t) => t.liquidityUsd > T.copycatLiquidityMultiple * Math.max(liquidity ?? 0, 1))
    const twin = listedTwin ?? biggerTwin
    if (twin) {
      const reasons = listedTwin
        ? [`The ${sym} listed on CoinGecko is ${shortMint(listedTwin.mint)}. This one is not listed.`]
        : [
            `Another ${sym} (${shortMint(biggerTwin!.mint)}) has ${formatUsd(biggerTwin!.liquidityUsd)} liquidity, more than ${T.copycatLiquidityMultiple}× this one.`,
          ]
      const others = c.sameName.length
      const unlisted = c.sameName.filter((t) => !t.coingeckoCoinId).length + 1
      reasons.push(`${others + 1} tokens on Solana use the name ${sym}; ${unlisted} are not listed on CoinGecko.`)
      return { ...base, label: 'Copycat', reasons, realAlternative: twin }
    }
  }

  // Risk signals
  const risks: string[] = []
  if (liquidity !== null && liquidity < T.riskLowLiquidityUsd) risks.push(`Only ${formatUsd(liquidity)} of liquidity.`)
  if (ageHours !== null && ageHours < T.riskYoungPoolHours) risks.push(`Its top pool is ${ageText(ageHours)} old.`)
  if (c.info?.mintAuthority === 'set') risks.push('Mint authority is not renounced: more tokens can be minted.')
  if (c.info?.freezeAuthority === 'set') risks.push('Freeze authority is set: tokens in your wallet can be frozen.')
  const tx24h = c.pools?.[0]?.tx24h
  if (tx24h !== null && tx24h !== undefined && tx24h < T.riskLowTx24h) risks.push(`Only ${tx24h} trades in its top pool in 24h.`)

  // Real
  if (listed && liquidity !== null && liquidity >= T.realMinLiquidityUsd) {
    const reasons = [`Listed on CoinGecko with ${formatUsd(liquidity)} of liquidity.`]
    if (ageHours !== null) reasons.push(`Top pool is ${ageText(ageHours)} old.`)
    // Authorities are worth knowing even for real tokens (USDC has both), so they stay as notes.
    for (const r of risks) if (r.startsWith('Mint') || r.startsWith('Freeze')) reasons.push(r)
    return { ...base, label: 'Real', reasons, realAlternative: null }
  }

  if (risks.length >= 2) {
    return { ...base, label: 'Risky', reasons: risks, realAlternative: null }
  }

  // Unknown: say exactly what is missing or why it is not Real.
  const reasons: string[] = []
  if (liquidity === null) reasons.push('CoinGecko has no liquidity data for this token.')
  if (!listed) reasons.push('Not listed on CoinGecko.')
  else if (liquidity !== null && liquidity < T.realMinLiquidityUsd)
    reasons.push(`Listed on CoinGecko, but only ${formatUsd(liquidity)} of liquidity (Real needs ${formatUsd(T.realMinLiquidityUsd)}).`)
  if (c.sameName === null) reasons.push('Could not search for same-name tokens.')
  reasons.push(...risks)
  for (const m of missing) reasons.push(`Missing: ${m}.`)
  return { ...base, label: 'Unknown', reasons, realAlternative: null }
}
