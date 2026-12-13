// Keeps the native edge service in step with the app: on/off, settings, and the watchlist both ways.
import { useEffect, useState } from 'react'
import { AppState, PermissionsAndroid, Platform } from 'react-native'
import { PeekEdge } from '@/modules/peek-edge'
import { AppConfig } from '@/constants/app-config'
import { useSettings, useWatchlist } from '@/src/store/storage'

async function askNotificationPermission() {
  if (Platform.OS === 'android' && Number(Platform.Version) >= 33) {
    await PermissionsAndroid.request('android.permission.POST_NOTIFICATIONS' as any)
  }
}

export function useEdge() {
  const settings = useSettings()
  const watchlist = useWatchlist()
  const [running, setRunning] = useState(PeekEdge.isRunning())
  const [permission, setPermission] = useState(PeekEdge.hasOverlayPermission())

  // Push the watchlist to the panel whenever it changes.
  const key = watchlist.items.map((i) => i.mint).join(',')
  useEffect(() => {
    if (watchlist.loaded) PeekEdge.setWatchlist(watchlist.items.map(({ mint, symbol }) => ({ mint, symbol })))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, watchlist.loaded])

  // Pull tokens added from the panel, and refresh state when the user returns from Settings.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      if (s !== 'active') return
      setPermission(PeekEdge.hasOverlayPermission())
      setRunning(PeekEdge.isRunning())
      for (const item of PeekEdge.getWatchlist()) {
        if (!watchlist.has(item.mint)) watchlist.add({ mint: item.mint, symbol: item.symbol, imageUrl: null })
      }
    })
    return () => sub.remove()
  }, [watchlist])

  const start = async () => {
    if (!PeekEdge.hasOverlayPermission()) {
      PeekEdge.requestOverlayPermission()
      return false
    }
    await askNotificationPermission()
    PeekEdge.start({ apiUrl: AppConfig.apiUrl, side: settings.value.edgeSide, handleHeightDp: settings.value.handleHeightDp })
    setRunning(true)
    return true
  }

  const stop = () => {
    PeekEdge.stop()
    setRunning(false)
  }

  return { available: PeekEdge.isAvailable(), running, permission, start, stop, requestPermission: PeekEdge.requestOverlayPermission }
}
