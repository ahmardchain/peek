import { describe, expect, it } from 'vitest'
import bonk from './fixtures/bonk-token.json'
import { mapInfo, mapPool, mapSameName, mapToken, mapWatch, stripNetwork } from '../src/shape'

describe('mapToken', () => {
  it('maps a real CoinGecko token response (BONK, captured 2026-12-13)', () => {
    const t = mapToken(bonk)
    expect(t.symbol).toBe('Bonk')
    expect(t.coingeckoCoinId).toBe('bonk')
    expect(t.decimals).toBe(5)
    expect(t.priceUsd).toBeGreaterThan(0)
    expect(t.liquidityUsd).toBeGreaterThan(100_000)
    // No `included` in this capture, so pools are unknown, not empty.
    expect(t.pools).toBeNull()
  })

  it('reads included pools', () => {
    const t = mapToken({
      data: { attributes: { symbol: 'X' } },
      included: [
        {
          type: 'pool',
          id: 'solana_P1',
          attributes: { reserve_in_usd: '1234.5', pool_created_at: '2026-12-01T00:00:00Z', transactions: { h24: { buys: 3, sells: 4 } } },
        },
        { type: 'token', id: 'solana_T' },
      ],
    })
    expect(t.pools).toEqual([{ address: 'P1', name: '', reserveUsd: 1234.5, createdAt: '2026-12-01T00:00:00Z', tx24h: 7 }])
  })
})

describe('mapInfo', () => {
  it('maps authorities and holders', () => {
    expect(mapInfo({ data: { attributes: { mint_authority: 'no', freeze_authority: 'yes', holders: { count: 900 }, gt_score: 72.7 } } })).toEqual({
      mintAuthority: 'renounced',
      freezeAuthority: 'set',
      holders: 900,
      gtScore: 72.7,
    })
  })
  it('marks missing fields unknown', () => {
    expect(mapInfo({ data: { attributes: {} } })).toEqual({ mintAuthority: 'unknown', freezeAuthority: 'unknown', holders: null, gtScore: null })
  })
})

describe('mapSameName', () => {
  const body = {
    data: [
      { attributes: { reserve_in_usd: '5000000' }, relationships: { base_token: { data: { id: 'solana_REAL' } } } },
      { attributes: { reserve_in_usd: '1000000' }, relationships: { base_token: { data: { id: 'solana_REAL' } } } },
      { attributes: { reserve_in_usd: '800' }, relationships: { base_token: { data: { id: 'solana_FAKE' } } } },
      { attributes: { reserve_in_usd: '99' }, relationships: { base_token: { data: { id: 'solana_OTHER' } } } },
    ],
    included: [
      { type: 'token', id: 'solana_REAL', attributes: { address: 'REAL', symbol: 'BONK', name: 'Bonk', coingecko_coin_id: 'bonk' } },
      { type: 'token', id: 'solana_FAKE', attributes: { address: 'FAKE', symbol: 'bonk', name: 'Bonk 2', coingecko_coin_id: null } },
      { type: 'token', id: 'solana_OTHER', attributes: { address: 'OTHER', symbol: 'BONKY', name: 'Bonky' } },
    ],
  }
  it('groups by base token, sums liquidity, sorts, and excludes the checked mint', () => {
    const r = mapSameName(body, 'BONK', 'Bonk', 'FAKE')
    expect(r).toEqual([{ mint: 'REAL', symbol: 'BONK', name: 'Bonk', coingeckoCoinId: 'bonk', liquidityUsd: 6_000_000 }])
  })
})

describe('mapWatch', () => {
  it('returns nulls, not zeros, for mints with no data', () => {
    const r = mapWatch({ data: { attributes: { token_prices: { A: '1.5' }, h24_price_change_percentage: { A: '-2.1' }, total_reserve_in_usd: { A: '100' } } } }, ['A', 'B'])
    expect(r).toEqual([
      { mint: 'A', priceUsd: 1.5, change24hPct: -2.1, liquidityUsd: 100 },
      { mint: 'B', priceUsd: null, change24hPct: null, liquidityUsd: null },
    ])
  })
})

it('stripNetwork', () => {
  expect(stripNetwork('solana_abc')).toBe('abc')
  expect(mapPool({ id: 'solana_Q', attributes: {} }).tx24h).toBeNull()
})
