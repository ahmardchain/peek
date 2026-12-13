// Local, on-device state: watchlist, settings, recent checks and the Activity list of real buys.
import AsyncStorage from '@react-native-async-storage/async-storage'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { GUARDRAILS } from '@/src/verdict/thresholds'
import { SKR_MINT } from '@/constants/app-config'

export interface WatchItem {
  mint: string
  symbol: string
  imageUrl: string | null
}

export type InputToken = 'SOL' | 'USDC' | 'SKR'

export interface Settings {
  capUsd: number
  slippageBps: number
  inputToken: InputToken
  edgeSide: 'right' | 'left'
  handleHeightDp: number
  onboarded: boolean
  signedIn: boolean
}

export interface Trade {
  signature: string
  inputMint: string
  outputMint: string
  outputSymbol: string
  amountUsd: number
  inAmount: string
  outAmount: string
  time: number
  status: 'confirmed' | 'failed' | 'unconfirmed'
}

export interface RecentCheck {
  mint: string
  symbol: string | null
  label: string
  time: number
}

export const DEFAULT_SETTINGS: Settings = {
  capUsd: GUARDRAILS.defaultCapUsd,
  slippageBps: GUARDRAILS.defaultSlippageBps,
  inputToken: 'SOL',
  edgeSide: 'right',
  handleHeightDp: 96,
  onboarded: false,
  signedIn: false,
}

export const SKR_ITEM: WatchItem = { mint: SKR_MINT, symbol: 'SKR', imageUrl: null }

const KEYS = { watch: 'peek.watchlist', settings: 'peek.settings', trades: 'peek.trades', recent: 'peek.recent' }

async function read<T>(key: string, fallback: T): Promise<T> {
  const raw = await AsyncStorage.getItem(key)
  if (!raw) return fallback
  try {
    return JSON.parse(raw) as T
  } catch {
    return fallback
  }
}

async function write<T>(key: string, value: T) {
  await AsyncStorage.setItem(key, JSON.stringify(value))
}

// SKR is always first; it cannot be removed.
export function withSkrPinned(items: WatchItem[]): WatchItem[] {
  return [SKR_ITEM, ...items.filter((i) => i.mint !== SKR_MINT)]
}

function useStored<T>(key: string, fallback: T) {
  const qc = useQueryClient()
  const query = useQuery({ queryKey: ['store', key], queryFn: () => read(key, fallback) })
  const set = async (update: (prev: T) => T) => {
    const next = update(await read(key, fallback))
    await write(key, next)
    qc.setQueryData(['store', key], next)
    return next
  }
  return { value: query.data ?? fallback, loaded: query.isSuccess, set }
}

export function useSettings() {
  const s = useStored<Settings>(KEYS.settings, DEFAULT_SETTINGS)
  return { ...s, value: { ...DEFAULT_SETTINGS, ...s.value } }
}

export function useWatchlist() {
  const s = useStored<WatchItem[]>(KEYS.watch, [])
  return {
    items: withSkrPinned(s.value),
    loaded: s.loaded,
    add: (item: WatchItem) => s.set((prev) => [...prev.filter((p) => p.mint !== item.mint), item]),
    remove: (mint: string) => s.set((prev) => prev.filter((p) => p.mint !== mint)),
    has: (mint: string) => mint === SKR_MINT || s.value.some((p) => p.mint === mint),
  }
}

export function useTrades() {
  const s = useStored<Trade[]>(KEYS.trades, [])
  return {
    trades: s.value,
    record: (t: Trade) => s.set((prev) => [t, ...prev.filter((p) => p.signature !== t.signature)].slice(0, 100)),
  }
}

export function useRecentChecks() {
  const s = useStored<RecentCheck[]>(KEYS.recent, [])
  return {
    recent: s.value,
    record: (c: RecentCheck) => s.set((prev) => [c, ...prev.filter((p) => p.mint !== c.mint)].slice(0, 10)),
  }
}

