import { StyleSheet, Text, View } from 'react-native'
import type { WalletProfile } from '@/src/api/types'
import { useTheme } from '@/src/ui/theme'
import { shortMint } from '@/src/verdict/verdict'

// The wallet's .skr name when it has one (shown with the short address, since only a primary name is chosen
// by the user), otherwise the short address.
export function walletLabel(address: string, profile?: WalletProfile | null): string {
  if (profile?.skrName) return profile.skrNameIsPrimary ? profile.skrName : `${profile.skrName} · ${shortMint(address)}`
  return shortMint(address)
}

// Shown when the connected wallet holds a Seeker Genesis Token and has signed the sign-in message.
export function SeekerBadge() {
  const t = useTheme()
  return (
    <View style={[styles.badge, { borderColor: t.accent }]} accessibilityLabel="Seeker verified: this wallet holds a Seeker Genesis Token">
      <Text style={{ color: t.accent, fontSize: 12, fontWeight: '700' }}>SEEKER VERIFIED</Text>
    </View>
  )
}

const styles = StyleSheet.create({
  badge: { borderWidth: 1, borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2, alignSelf: 'flex-start' },
})
