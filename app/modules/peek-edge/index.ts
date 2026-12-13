// JS API for the local Kotlin module that draws Peek's edge handle and panel over other apps.
// The module is Android-only and needs a development build; elsewhere every call is a safe no-op.
import { requireOptionalNativeModule } from 'expo-modules-core'

export interface EdgeConfig {
  apiUrl: string
  side: 'right' | 'left'
  handleHeightDp: number
}

export interface EdgeWatchItem {
  mint: string
  symbol: string
}

interface PeekEdgeNative {
  hasOverlayPermission(): boolean
  requestOverlayPermission(): void
  start(config: EdgeConfig): void
  stop(): void
  isRunning(): boolean
  setWatchlist(json: string): void
  getWatchlist(): string
  setWallet(address: string | null): void
}

const native = requireOptionalNativeModule<PeekEdgeNative>('PeekEdge')

export const PeekEdge = {
  isAvailable: () => native !== null,
  hasOverlayPermission: () => native?.hasOverlayPermission() ?? false,
  requestOverlayPermission: () => native?.requestOverlayPermission(),
  start: (config: EdgeConfig) => native?.start(config),
  stop: () => native?.stop(),
  isRunning: () => native?.isRunning() ?? false,
  setWatchlist: (items: EdgeWatchItem[]) => native?.setWatchlist(JSON.stringify(items)),
  // The connected wallet's public address, for the panel's portfolio. null when disconnected.
  setWallet: (address: string | null) => native?.setWallet(address),
  // The panel can add tokens on its own; the app merges these in when it comes to the foreground.
  getWatchlist: (): EdgeWatchItem[] => {
    try {
      return JSON.parse(native?.getWatchlist() ?? '[]')
    } catch {
      return []
    }
  },
}
