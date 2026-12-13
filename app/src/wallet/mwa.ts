// Standard Mobile Wallet Adapter, for phones without the Seeker wallet (Phantom, Solflare and other MWA wallets).
// Seeker Connect targets the Seeker wallet; when SeekerConnect.walletAvailability() is not 'certified',
// the wallet provider uses this instead. Same calls, same results: base58 addresses, raw bytes in and out.
import AsyncStorage from '@react-native-async-storage/async-storage'
import { transact, type AuthorizationResult, type Chain, type MobileWallet } from '@solana-mobile/mobile-wallet-adapter-protocol'
import { getBase58Decoder } from '@solana/kit'

export interface MwaAuthorization {
  via: 'mwa'
  chain: string
  authToken: string
  walletUriBase?: string
  accounts: { address: string; addressBase64: string; label?: string }[]
}

const KEY = 'peek.mwa.authorization'

export function toBase64(bytes: Uint8Array): string {
  let s = ''
  for (const b of bytes) s += String.fromCharCode(b)
  return btoa(s)
}

export function fromBase64(b64: string): Uint8Array {
  const s = atob(b64)
  const out = new Uint8Array(s.length)
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i)
  return out
}

export function toAuthorization(result: AuthorizationResult, chain: string): MwaAuthorization {
  return {
    via: 'mwa',
    chain,
    authToken: result.auth_token,
    walletUriBase: result.wallet_uri_base,
    accounts: result.accounts.map((a) => ({
      address: getBase58Decoder().decode(fromBase64(a.address)),
      addressBase64: a.address,
      label: a.label,
    })),
  }
}

export async function loadMwa(chain: string): Promise<MwaAuthorization | null> {
  const raw = await AsyncStorage.getItem(KEY)
  if (!raw) return null
  const auth = JSON.parse(raw) as MwaAuthorization
  return auth.chain === chain ? auth : null
}

export async function forgetMwa(): Promise<void> {
  await AsyncStorage.removeItem(KEY)
}

// Opens the wallet, (re)authorizes with the cached token if there is one, then runs `fn` in the same session.
export async function withMwa<T>(
  chain: string,
  identity: { name: string; uri: string; icon?: string },
  fn: (wallet: MobileWallet, auth: MwaAuthorization) => Promise<T>,
): Promise<{ result: T; auth: MwaAuthorization }> {
  const cached = await loadMwa(chain)
  try {
    return await transact(
      async (wallet) => {
        const result = await wallet.authorize({ chain: chain as Chain, identity, auth_token: cached?.authToken })
        const auth = toAuthorization(result, chain)
        await AsyncStorage.setItem(KEY, JSON.stringify(auth))
        return { result: await fn(wallet, auth), auth }
      },
      cached?.walletUriBase ? { baseUri: cached.walletUriBase } : undefined,
    )
  } catch (e) {
    throw normalizeMwaError(e)
  }
}

// Same error codes as Seeker Connect, so the screens handle both the same way.
export function normalizeMwaError(e: unknown): Error {
  const code = (e as { code?: string | number })?.code
  const map: Record<string, string> = {
    ERROR_WALLET_NOT_FOUND: 'no-wallet-found',
    ERROR_ASSOCIATION_CANCELLED: 'cancelled',
    ERROR_SESSION_CLOSED: 'session-closed',
    ERROR_SESSION_TIMEOUT: 'association-failed',
    '-1': 'authorization-declined',
    '-3': 'request-declined',
    '-4': 'wallet-error',
  }
  const mapped = code === undefined ? undefined : map[String(code)]
  if (!mapped) return e instanceof Error ? e : new Error('The wallet returned an error.')
  const err = new Error(e instanceof Error ? e.message : mapped) as Error & { code: string }
  err.code = mapped
  return err
}
