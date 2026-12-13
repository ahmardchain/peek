import type { Env } from './env'
import { CheckResult, mapInfo, mapSameName, mapToken, mapWatch, WatchRow } from './shape'
// The same tested verdict function the app uses, so the native edge panel and the app always agree.
import { computeVerdict, Verdict } from '../../app/src/verdict/verdict'

const PRO = 'https://pro-api.coingecko.com/api/v3'
const DEMO = 'https://api.coingecko.com/api/v3'

export class UpstreamError extends Error {
  constructor(
    public status: number,
    public path: string,
  ) {
    super(`CoinGecko ${status} on ${path}`)
  }
}

export async function cg(env: Env, path: string, fetcher: typeof fetch = fetch): Promise<any> {
  const pro = (env.COINGECKO_PLAN ?? 'demo') === 'pro'
  const res = await fetcher(`${pro ? PRO : DEMO}${path}`, {
    headers: {
      accept: 'application/json',
      [pro ? 'x-cg-pro-api-key' : 'x-cg-demo-api-key']: env.COINGECKO_API_KEY,
    },
  })
  if (!res.ok) throw new UpstreamError(res.status, path.split('?')[0])
  return res.json()
}

const NET = '/onchain/networks/solana'

export async function check(env: Env, mint: string, fetcher: typeof fetch = fetch): Promise<CheckResult & { verdict: Verdict }> {
  const missing: string[] = []
  const [tokenRes, infoRes] = await Promise.allSettled([
    cg(env, `${NET}/tokens/${mint}?include=top_pools`, fetcher),
    cg(env, `${NET}/tokens/${mint}/info`, fetcher),
  ])
  if (tokenRes.status === 'rejected') {
    const status = tokenRes.reason instanceof UpstreamError ? tokenRes.reason.status : 0
    if (status === 404) throw new UpstreamError(404, 'token')
    throw tokenRes.reason
  }
  const token = mapToken(tokenRes.value)
  const info = infoRes.status === 'fulfilled' ? mapInfo(infoRes.value) : null
  if (!info) missing.push('token info (mint/freeze authority, holders)')
  if (!token.pools) missing.push('pools')

  let sameName = null
  if (token.symbol) {
    try {
      const q = encodeURIComponent(token.symbol)
      const body = await cg(env, `/onchain/search/pools?query=${q}&network=solana&include=base_token`, fetcher)
      sameName = mapSameName(body, token.symbol, token.name, mint)
    } catch {
      missing.push('same-name search')
    }
  } else {
    missing.push('symbol')
  }

  const result: CheckResult = { mint, ...token, info, sameName, missing }
  return { ...result, verdict: computeVerdict(result as any) }
}

export async function watch(env: Env, mints: string[], fetcher: typeof fetch = fetch): Promise<WatchRow[]> {
  const body = await cg(
    env,
    `/onchain/simple/networks/solana/token_price/${mints.join(',')}?include_24hr_price_change=true&include_total_reserve_in_usd=true`,
    fetcher,
  )
  return mapWatch(body, mints)
}
