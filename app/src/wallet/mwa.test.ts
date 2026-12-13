import { describe, expect, it, vi } from 'vitest'
import { walletError } from './errors'
import { fromBase64, normalizeMwaError, toAuthorization, toBase64 } from './mwa'

// vi.mock is hoisted above the imports.
vi.mock('@solana-mobile/mobile-wallet-adapter-protocol', () => ({ transact: vi.fn() }))

// The SKR mint: a real 32-byte address, so the base64 → base58 conversion is checked on known bytes.
const SKR = 'SKRbvo6Gf7GondiT3BbTfuRDPqLWei4j2Qy2NPGZhW3'

describe('MWA fallback', () => {
  it('round-trips base64', () => {
    const bytes = new Uint8Array([0, 1, 2, 250, 255, 128])
    expect(fromBase64(toBase64(bytes))).toEqual(bytes)
  })

  it('turns the base64 account address MWA returns into a base58 address', async () => {
    const { getBase58Encoder } = await import('@solana/kit')
    const b64 = toBase64(new Uint8Array(getBase58Encoder().encode(SKR)))
    const auth = toAuthorization({ accounts: [{ address: b64, label: 'Phantom' }], auth_token: 't', wallet_uri_base: 'https://phantom.app/ul' } as never, 'solana:mainnet')
    expect(auth.accounts[0]).toEqual({ address: SKR, addressBase64: b64, label: 'Phantom' })
    expect(auth).toMatchObject({ via: 'mwa', chain: 'solana:mainnet', authToken: 't', walletUriBase: 'https://phantom.app/ul' })
  })

  it('maps MWA errors to the Seeker Connect codes the screens understand', () => {
    expect((normalizeMwaError({ code: 'ERROR_WALLET_NOT_FOUND', message: 'x' }) as Error & { code: string }).code).toBe('no-wallet-found')
    expect((normalizeMwaError({ code: -3 }) as Error & { code: string }).code).toBe('request-declined')
    expect(walletError(normalizeMwaError({ code: 'ERROR_WALLET_NOT_FOUND' }))).toContain('Phantom or Solflare')
    expect(walletError(normalizeMwaError({ code: -1 }))).toBe('You declined in the wallet. Nothing was sent.')
  })
})
