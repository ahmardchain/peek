import { describe, expect, it } from 'vitest'
import { isStablecoin, mapHoldings, mapSpark, mapTrades, pickMovers, portfolio, priceMoveUsd, WSOL } from '../src/portfolio'
import type { Env } from '../src/env'

// Test fixtures in the shape CoinGecko documents for its wallet endpoints. Not real wallet data.
const SKR = 'SKRbvo6Gf7GondiT3BbTfuRDPqLWei4j2Qy2NPGZhW3'
const BONK = 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263'
const WALLET = 'Eq7jGQ9gWbTRLJ4ZSFkJk9wzT4z1TqS9Y5vV1o3x81Yv'
const env: Env = { COINGECKO_API_KEY: 'CG-test', COINGECKO_PLAN: 'pro', JUPITER_API_KEY: '', SOLANA_RPC_URL: '' }

const balances = {
  data: {
    attributes: {
      total_value_usd: '300',
      balances: [
        { network: 'solana', address: 'native', token_type: 'native', symbol: 'sol', name: 'Solana', decimals: 9, balance: '1.5', price_usd: '100', value_usd: '150', h24_price_change_percentage: '25' },
        { network: 'solana', address: SKR, token_type: 'spl', symbol: 'SKR', name: 'Seeker', decimals: 6, balance: null, balance_raw: '100000000', price_usd: '1', value_usd: '100', h24_price_change_percentage: '-20' },
        { network: 'solana', address: BONK, token_type: 'spl', symbol: 'BONK', name: 'Bonk', decimals: 5, balance: '50', price_usd: '1', value_usd: '50', h24_price_change_percentage: null },
        { network: 'solana', address: 'FakeEth1111111111111111111111111111111111111', token_type: 'spl', symbol: 'ETH', name: 'Ethereum', decimals: 8, balance: '1000000', price_usd: '17', value_usd: '17000000', h24_price_change_percentage: '50', total_reserve_in_usd: '2000' },
      ],
    },
  },
}

const pnl = {
  data: {
    attributes: {
      total_realized_pnl_usd: '12.5',
      total_unrealized_pnl_usd: '-3.25',
      token_stats: [
        { network: 'solana', address: SKR, symbol: 'SKR', realized_pnl_usd: '2', unrealized_pnl_usd: '-1', average_buy_price_usd: '1.2' },
        { network: 'solana', address: WSOL, symbol: 'SOL', realized_pnl_usd: '10', unrealized_pnl_usd: null, average_buy_price_usd: '80' },
      ],
    },
  },
}

const trades = {
  data: [
    { attributes: { kind: 'buy', tx_hash: 'tx1', block_timestamp: '2026-12-13T08:00:00Z', to_token_address: SKR, to_token_amount: '5', from_token_address: WSOL, volume_in_usd: '5', is_anomalous: false } },
    { attributes: { kind: 'sell', tx_hash: 'tx2', block_timestamp: '2026-12-12T08:00:00Z', from_token_address: BONK, from_token_amount: '10', to_token_address: WSOL, volume_in_usd: '1.5', is_anomalous: false } },
    { attributes: { kind: 'buy', tx_hash: 'tx3', block_timestamp: '2026-12-11T08:00:00Z', to_token_address: SKR, volume_in_usd: '999', is_anomalous: true } },
  ],
}

const ohlcv = { data: { attributes: { ohlcv_list: [[300, 0, 0, 0, 3, 0], [100, 0, 0, 0, 1, 0], [200, 0, 0, 0, 2, 0]] } } }

describe('portfolio mapping', () => {
  it('works out the 24h $ move from value and % change', () => {
    expect(priceMoveUsd(150, 25)).toBeCloseTo(30)
    expect(priceMoveUsd(100, -20)).toBeCloseTo(-25)
    expect(priceMoveUsd(100, null)).toBeNull()
    expect(priceMoveUsd(100, -100)).toBeNull()
  })

  it('maps holdings, joins per-token PnL and uses the wSOL mint for native SOL', () => {
    const h = mapHoldings(balances, pnl)
    expect(h.map((x) => x.mint).slice(0, 3)).toEqual([WSOL, SKR, BONK])
    expect(h[0]).toMatchObject({ symbol: 'SOL', balance: 1.5, realizedPnlUsd: 10, unrealizedPnlUsd: null, avgBuyPriceUsd: 80 })
    expect(h[1]).toMatchObject({ balance: 100, realizedPnlUsd: 2, unrealizedPnlUsd: -1 })
    expect(h[2]).toMatchObject({ change24hUsd: null, realizedPnlUsd: null })
  })

  it('finds native SOL PnL whichever address CoinGecko uses for it', () => {
    for (const address of ['11111111111111111111111111111111', 'native', 'whatever-it-is']) {
      const stats = { data: { attributes: { token_stats: [{ network: 'solana', address, symbol: 'SOL', realized_pnl_usd: '7' }] } } }
      expect(mapHoldings(balances, stats)[0].realizedPnlUsd, address).toBe(7)
    }
  })

  it('flags a holding worth more than its pools hold, and keeps it out of the movers', () => {
    const h = mapHoldings(balances, pnl)
    expect(h[3]).toMatchObject({ symbol: 'ETH', overLiquidity: true })
    expect(h[0].overLiquidity).toBe(false)
    expect(pickMovers(h).map((m) => m.symbol)).not.toContain('ETH')
  })

  it('leaves PnL empty, not zero, when the PnL call failed', () => {
    expect(mapHoldings(balances, null)[1].realizedPnlUsd).toBeNull()
  })

  it('ranks movers by the size of their $ move, up or down', () => {
    expect(pickMovers(mapHoldings(balances, pnl)).map((m) => m.symbol)).toEqual(['SOL', 'SKR'])
  })

  it('never lists a stablecoin as a mover', () => {
    const usdc = { ...mapHoldings(balances, pnl)[0], mint: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v', symbol: 'USDC', priceUsd: 0.9993, change24hUsd: 0.5, overLiquidity: false }
    expect(pickMovers([usdc]).map((m) => m.symbol)).toEqual([])
  })

  it('spots stablecoins by mint, or by symbol only when priced near $1', () => {
    expect(isStablecoin({ mint: 'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB', symbol: 'USDT', priceUsd: 1 })).toBe(true)
    expect(isStablecoin({ mint: 'other', symbol: 'usdg', priceUsd: 1.001 })).toBe(true)
    // A fake "USDC" worth nothing is a real move, not peg noise.
    expect(isStablecoin({ mint: 'fake', symbol: 'USDC', priceUsd: 0.0001 })).toBe(false)
    expect(isStablecoin({ mint: SKR, symbol: 'SKR', priceUsd: 0.008 })).toBe(false)
  })

  it('keeps sub-cent movers but leaves out holdings that did not move', () => {
    const h = mapHoldings(balances, pnl).map((x) => ({ ...x, change24hUsd: x.symbol === 'SOL' ? -0.004 : 0 }))
    expect(pickMovers(h).map((m) => m.symbol)).toEqual(['SOL'])
  })

  it('maps trades, skips anomalous ones, and names tokens', () => {
    const t = mapTrades(trades, new Map([[SKR, 'SKR'], [BONK, 'BONK']]))
    expect(t).toHaveLength(2)
    expect(t[0]).toMatchObject({ kind: 'buy', mint: SKR, symbol: 'SKR', tokenAmount: 5, usd: 5 })
    expect(t[1]).toMatchObject({ kind: 'sell', mint: BONK, tokenAmount: 10 })
  })

  it('orders price-line closes oldest first and needs at least two', () => {
    expect(mapSpark(ohlcv)).toEqual([1, 2, 3])
    expect(mapSpark({ data: { attributes: { ohlcv_list: [[1, 0, 0, 0, 5, 0]] } } })).toBeNull()
  })
})

describe('portfolio()', () => {
  function fetcher(routes: Record<string, unknown | number>): typeof fetch {
    return (async (url: string) => {
      const path = String(url)
      const key = Object.keys(routes).find((k) => path.includes(k))
      const body = key ? routes[key] : 404
      if (typeof body === 'number') return new Response('{}', { status: body })
      return new Response(JSON.stringify(body), { status: 200 })
    }) as typeof fetch
  }

  it('combines balances, PnL, trades and price lines', async () => {
    const p = await portfolio(env, WALLET, fetcher({ '/balances': balances, '/pnl': pnl, '/trades': trades, '/ohlcv/': ohlcv }))
    expect(p.totalValueUsd).toBe(300) // the $17M "ETH" priced above its $2k of liquidity is left out
    expect(p.leftOut).toEqual(['ETH'])
    expect(p.change24hUsd).toBeCloseTo(5) // +30 (SOL) − 25 (SKR); BONK has no 24h change
    expect(p.change24hPct).toBeCloseTo((5 / 295) * 100)
    expect(p.realizedPnlUsd).toBe(12.5)
    expect(p.unrealizedPnlUsd).toBe(-3.25)
    expect(p.movers[0].spark).toEqual([1, 2, 3])
    expect(p.missing).toEqual([])
  })

  it('reports missing parts instead of inventing them', async () => {
    const p = await portfolio(env, WALLET, fetcher({ '/balances': balances, '/pnl': 500, '/trades': 500, '/ohlcv/': 500 }))
    expect(p.realizedPnlUsd).toBeNull()
    expect(p.trades).toEqual([])
    expect(p.movers.every((m) => m.spark === null)).toBe(true)
    expect(p.missing).toEqual(['pnl', 'trades', 'price lines'])
  })

  it('fails when balances fail, so the panel can say why', async () => {
    await expect(portfolio(env, WALLET, fetcher({ '/balances': 403 }))).rejects.toMatchObject({ status: 403 })
  })
})
