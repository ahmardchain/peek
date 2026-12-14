// All network calls go to the Peek API (server/, on Vercel). The app never calls CoinGecko or Jupiter directly and holds no keys.
import { AppConfig } from '@/constants/app-config'
import type { CheckResult, Portfolio, SwapResult, WalletProfile, WatchRow } from './types'

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    public detail?: string,
  ) {
    super(detail ? `${code}: ${detail}` : code)
  }
}

async function call<T>(path: string, init?: RequestInit, base = AppConfig.apiUrl): Promise<T> {
  if (!base) throw new ApiError(0, 'no_api_url', 'EXPO_PUBLIC_PEEK_API_URL is not set')
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 10_000)
  try {
    const res = await fetch(`${base}${path}`, { ...init, signal: controller.signal })
    const body = await res.json().catch(() => ({}))
    if (!res.ok) throw new ApiError(res.status, body?.error ?? 'error', body?.detail)
    return body as T
  } catch (e) {
    if (e instanceof ApiError) throw e
    throw new ApiError(0, 'network', e instanceof Error ? e.message : String(e))
  } finally {
    clearTimeout(timer)
  }
}

export const api = {
  check: (mint: string) => call<CheckResult>(`/check/${mint}`),
  watch: (mints: string[]) => call<WatchRow[]>(`/watch?mints=${mints.join(',')}`),
  wallet: (address: string) => call<WalletProfile>(`/wallet/${address}`),
  portfolio: (address: string) => call<Portfolio>(`/portfolio/${address}`),
  swap: (req: { inputMint: string; outputMint: string; amount: string; slippageBps: number; taker: string }) =>
    call<SwapResult>('/swap', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(req) }),
}

export function describeError(e: unknown): string {
  if (e instanceof ApiError) {
    if (e.code === 'not_found') return 'CoinGecko does not know this token.'
    if (e.code === 'bad_mint') return 'That is not a Solana token address.'
    if (e.code === 'no_api_url') return 'Peek is not configured: the API URL is missing.'
    if (e.code === 'rate_limited' || e.code === 'rate_limited_upstream') return 'Too many requests. Try again in a minute.'
    if (e.code === 'plan_does_not_cover') return 'Wallet data needs a CoinGecko Analyst plan or higher on the Peek server.'
    if (e.code === 'quote_failed') return e.detail ? `Couldn't get a quote: ${e.detail}` : "Couldn't get a quote."
  }
  return "Couldn't load."
}
