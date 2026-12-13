// A token's logo. Watchlist items saved without a logo (like the pinned SKR) look it up from /check,
// which react-query caches. With no logo, or if it fails to load, the symbol's first letter shows instead.
import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Image, StyleSheet, Text, View } from 'react-native'
import { api } from '@/src/api/client'
import { useTheme } from '@/src/ui/theme'

export function TokenLogo({ mint, symbol, imageUrl, size = 24 }: { mint: string; symbol: string; imageUrl: string | null; size?: number }) {
  const t = useTheme()
  const [failed, setFailed] = useState(false)
  const looked = useQuery({
    queryKey: ['check', mint],
    queryFn: () => api.check(mint),
    enabled: !imageUrl,
    staleTime: 10 * 60_000,
  })
  const uri = imageUrl ?? looked.data?.imageUrl ?? null
  const box = { width: size, height: size, borderRadius: size / 2 }

  if (uri && !failed) return <Image source={{ uri }} style={box} onError={() => setFailed(true)} accessibilityLabel={`${symbol} logo`} />
  return (
    <View style={[box, styles.fallback, { backgroundColor: t.border }]}>
      <Text style={{ color: t.text, fontSize: size * 0.45, fontWeight: '700' }}>{symbol.slice(0, 1).toUpperCase()}</Text>
    </View>
  )
}

const styles = StyleSheet.create({
  fallback: { alignItems: 'center', justifyContent: 'center' },
})
