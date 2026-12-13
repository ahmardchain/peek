// Peek API (a Vercel Function, see api/index.ts). Holds the CoinGecko and Jupiter keys so they never ship in the APK.
// Only the routes below are served; nothing is proxied by arbitrary path.
import { check, UpstreamError, watch } from './coingecko'
import type { Env } from './env'
import { swap } from './jupiter'
import { walletProfile } from './wallet'
import { portfolio } from './portfolio'

const MINT = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/
const MAX_WATCH = 30

// JSON-RPC methods the app may call through /rpc. Read-only, plus nothing that spends.
export const RPC_ALLOW = new Set([
  'getSignatureStatuses',
  'getBalance',
  'getTokenAccountsByOwner',
  'getBlockHeight',
  'getLatestBlockhash',
])

export function json(body: unknown, status = 200, maxAge = 0): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      // s-maxage lets Vercel's CDN serve repeat requests for the same URL without calling CoinGecko again.
      'cache-control': maxAge > 0 ? `public, max-age=0, s-maxage=${maxAge}` : 'no-store',
    },
  })
}

function errorResponse(e: unknown): Response {
  if (e instanceof UpstreamError) {
    if (e.status === 404) return json({ error: 'not_found' }, 404)
    if (e.status === 429) return json({ error: 'rate_limited_upstream' }, 503)
    if (e.status === 401 || e.status === 403) return json({ error: 'plan_does_not_cover', path: e.path }, 502)
    return json({ error: 'upstream_error', status: e.status }, 502)
  }
  return json({ error: 'upstream_error' }, 502)
}

// GET routes are public, read-only market data, so any site (such as Peek's own website) may read them.
// POST /swap and /rpc stay same-origin only.
export async function handle(request: Request, env: Env): Promise<Response> {
  const res = await route(request, env)
  if (request.method === 'GET') res.headers.set('access-control-allow-origin', '*')
  return res
}

async function route(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url)
  const parts = url.pathname.split('/').filter(Boolean)
  // vercel.json rewrites every path to the single /api function; accept both /check/… and /api/check/….
  if (parts[0] === 'api') parts.shift()

  try {
    if (request.method === 'GET' && parts[0] === 'health' && parts.length === 1) {
      return json({ ok: true })
    }

    if (request.method === 'GET' && parts[0] === 'check' && parts.length === 2) {
      const mint = parts[1]
      if (!MINT.test(mint)) return json({ error: 'bad_mint' }, 400)
      return json(await check(env, mint), 200, 30)
    }

    if (request.method === 'GET' && parts[0] === 'watch' && parts.length === 1) {
      const mints = (url.searchParams.get('mints') ?? '').split(',').filter(Boolean)
      if (mints.length === 0 || mints.length > MAX_WATCH || !mints.every((m) => MINT.test(m))) {
        return json({ error: 'bad_mints' }, 400)
      }
      return json(await watch(env, mints), 200, 20)
    }

    if (request.method === 'GET' && parts[0] === 'wallet' && parts.length === 2) {
      const wallet = parts[1]
      if (!MINT.test(wallet)) return json({ error: 'bad_address' }, 400)
      return json(await walletProfile(env, wallet), 200, 300)
    }

    if (request.method === 'GET' && parts[0] === 'portfolio' && parts.length === 2) {
      const wallet = parts[1]
      if (!MINT.test(wallet)) return json({ error: 'bad_address' }, 400)
      return json(await portfolio(env, wallet), 200, 60)
    }

    if (request.method === 'POST' && parts[0] === 'swap' && parts.length === 1) {
      const body = (await request.json().catch(() => null)) as any
      const ok =
        body &&
        MINT.test(body.inputMint) &&
        MINT.test(body.outputMint) &&
        MINT.test(body.taker) &&
        /^[0-9]{1,20}$/.test(String(body.amount)) &&
        Number.isInteger(body.slippageBps) &&
        body.slippageBps >= 1 &&
        body.slippageBps <= 500
      if (!ok) return json({ error: 'bad_request' }, 400)
      try {
        return json(await swap(env, body))
      } catch (e) {
        return json({ error: 'quote_failed', detail: e instanceof Error ? e.message : 'unknown' }, 502)
      }
    }

    if (request.method === 'POST' && parts[0] === 'rpc' && parts.length === 1) {
      const body = (await request.json().catch(() => null)) as any
      if (!body || Array.isArray(body) || !RPC_ALLOW.has(body.method)) {
        return json({ jsonrpc: '2.0', id: body?.id ?? null, error: { code: -32601, message: 'method not allowed' } }, 403)
      }
      const res = await fetch(env.SOLANA_RPC_URL, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ jsonrpc: '2.0', id: body.id ?? 1, method: body.method, params: body.params ?? [] }),
      })
      return new Response(res.body, { status: res.status, headers: { 'content-type': 'application/json' } })
    }

    return json({ error: 'not_found' }, 404)
  } catch (e) {
    return errorResponse(e)
  }
}

