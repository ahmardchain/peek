import { afterEach, describe, expect, it, vi } from 'vitest'
import { handle } from '../src/index'
import type { Env } from '../src/env'

const KEY = 'CG-SECRET-should-never-leak'
const JKEY = 'jup_SECRET-should-never-leak'
const env: Env = { COINGECKO_API_KEY: KEY, COINGECKO_PLAN: 'demo', JUPITER_API_KEY: JKEY, SOLANA_RPC_URL: 'https://rpc.example' }
const BONK = 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263'

function req(path: string, init?: RequestInit) {
  return new Request(`https://peek.test${path}`, init)
}

afterEach(() => vi.unstubAllGlobals())

describe('routing', () => {
  it('rejects unknown paths, including attempts to proxy arbitrary CoinGecko paths', async () => {
    for (const p of ['/', '/coins/list', '/api/v3/ping', '/onchain/networks', '/check', '/check/a/b']) {
      const r = await handle(req(p), env)
      expect(r.status, p).toBe(404)
    }
  })

  it('lets other sites read GET routes but not POST routes', async () => {
    expect((await handle(req('/health'), env)).headers.get('access-control-allow-origin')).toBe('*')
    const post = await handle(req('/rpc', { method: 'POST', body: JSON.stringify({ id: 1, method: 'sendTransaction' }) }), env)
    expect(post.headers.get('access-control-allow-origin')).toBeNull()
  })

  it('validates portfolio wallet addresses', async () => {
    expect((await handle(req('/portfolio/not-an-address'), env)).status).toBe(400)
    expect((await handle(req('/portfolio/a/b'), env)).status).toBe(404)
  })

  it('validates mints', async () => {
    expect((await handle(req('/check/not-a-mint'), env)).status).toBe(400)
    expect((await handle(req('/watch?mints='), env)).status).toBe(400)
    expect((await handle(req(`/watch?mints=${Array(31).fill(BONK).join(',')}`), env)).status).toBe(400)
  })

  it('rejects RPC methods outside the allow-list', async () => {
    const r = await handle(req('/rpc', { method: 'POST', body: JSON.stringify({ id: 1, method: 'sendTransaction', params: [] }) }), env)
    expect(r.status).toBe(403)
    const batch = await handle(req('/rpc', { method: 'POST', body: JSON.stringify([{ id: 1, method: 'getBalance' }]) }), env)
    expect(batch.status).toBe(403)
  })

  it('validates swap bodies, including the slippage ceiling', async () => {
    const base = { inputMint: BONK, outputMint: BONK, taker: BONK, amount: '1000', slippageBps: 100 }
    const bad = [{ ...base, amount: '-1' }, { ...base, slippageBps: 900 }, { ...base, taker: 'x' }]
    for (const b of bad) {
      expect((await handle(req('/swap', { method: 'POST', body: JSON.stringify(b) }), env)).status).toBe(400)
    }
  })

  it('sends the CoinGecko key upstream only, never back to the client, and sets cache headers', async () => {
    const seen: { url: string; headers: Record<string, string> }[] = []
    vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
      seen.push({ url, headers: init.headers as Record<string, string> })
      if (url.includes('/info')) return new Response('{}', { status: 401 })
      if (url.includes('/search/')) return new Response(JSON.stringify({ data: [], included: [] }))
      return new Response(JSON.stringify({ data: { attributes: { symbol: 'Bonk', name: 'Bonk', price_usd: '0.1' } }, included: [] }))
    })
    const r = await handle(req(`/check/${BONK}`), env)
    const text = await r.text()
    expect(r.status).toBe(200)
    expect(text).not.toContain(KEY)
    expect(r.headers.get('cache-control')).toBe('public, max-age=0, s-maxage=30')
    expect(seen[0].url.startsWith('https://api.coingecko.com/api/v3/onchain/networks/solana/tokens/')).toBe(true)
    expect(seen[0].headers['x-cg-demo-api-key']).toBe(KEY)
    // The info endpoint failing is reported as missing, not hidden.
    expect(JSON.parse(text).missing).toContain('token info (mint/freeze authority, holders)')
    // The verdict is computed server-side too, for the native panel.
    expect(JSON.parse(text).verdict.label).toBe('Unknown')
  })

  it('uses the Pro base and header for Analyst-plan keys', async () => {
    let url = ''
    let headers: Record<string, string> = {}
    vi.stubGlobal('fetch', async (u: string, init: RequestInit) => {
      url = u
      headers = init.headers as Record<string, string>
      return new Response(JSON.stringify({ data: { attributes: {} } }))
    })
    await handle(req(`/watch?mints=${BONK}`), { ...env, COINGECKO_PLAN: 'pro' })
    expect(url.startsWith('https://pro-api.coingecko.com/api/v3/onchain/simple/')).toBe(true)
    expect(headers['x-cg-pro-api-key']).toBe(KEY)
  })

  it('maps upstream failures to errors without numbers', async () => {
    vi.stubGlobal('fetch', async () => new Response('nope', { status: 500 }))
    const r = await handle(req(`/check/${BONK}`), env)
    expect(r.status).toBe(502)
    expect(await r.json()).toEqual({ error: 'upstream_error', status: 500 })
  })

  it('returns 404 for a token CoinGecko does not know', async () => {
    vi.stubGlobal('fetch', async () => new Response('{}', { status: 404 }))
    expect((await handle(req(`/check/${BONK}`), env)).status).toBe(404)
  })

  it('does not leak the Jupiter key in swap errors', async () => {
    vi.stubGlobal('fetch', async () => new Response(JSON.stringify({ error: 'No routes found' }), { status: 400 }))
    const body = { inputMint: BONK, outputMint: BONK, taker: BONK, amount: '1000', slippageBps: 100 }
    const r = await handle(req('/swap', { method: 'POST', body: JSON.stringify(body) }), env)
    const text = await r.text()
    expect(r.status).toBe(502)
    expect(text).toContain('No routes found')
    expect(text).not.toContain(JKEY)
  })
})

describe('vercel entry', () => {
  it('serves routes under the /api prefix the rewrite produces', async () => {
    expect((await handle(req('/api/health'), env)).status).toBe(200)
    expect((await handle(req('/api/check/not-a-mint'), env)).status).toBe(400)
    expect((await handle(req('/api/unknown'), env)).status).toBe(404)
  })
})

describe('node entry', () => {
  it('adapts a Node request and response to the shared handler', async () => {
    const { createServer } = await import('node:http')
    const { default: nodeHandler } = await import('../src/node-entry')
    const server = createServer((rq, rs) => void nodeHandler(rq, rs))
    await new Promise<void>((ok) => server.listen(0, ok))
    const port = (server.address() as { port: number }).port
    try {
      const health = await fetch(`http://127.0.0.1:${port}/health`)
      expect(health.status).toBe(200)
      const blocked = await fetch(`http://127.0.0.1:${port}/rpc`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'sendTransaction', params: [] }),
      })
      expect(blocked.status).toBe(403)
    } finally {
      server.close()
    }
  })
})
