import { useRouter } from 'expo-router'
import { useEffect, useState } from 'react'
import { StyleSheet, View } from 'react-native'
import Animated, { Easing, useAnimatedStyle, useSharedValue, withRepeat, withSequence, withTiming, withDelay } from 'react-native-reanimated'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useSeekerWallet } from '@/components/seeker-wallet-provider'
import { useEdge } from '@/src/screens/use-edge'
import { useSettings } from '@/src/store/storage'
import { Body, Button, Card, ErrorText, Label, Title } from '@/src/ui/components'
import { useTheme } from '@/src/ui/theme'
import { useSignIn, useWalletProfile } from '@/src/wallet/session'
import { walletError } from '@/src/wallet/errors'
import { SeekerBadge, walletLabel } from '@/src/seeker/badge'

// A 6-second loop: a finger swipes in from the right edge and the panel slides out.
function SwipeDemo() {
  const t = useTheme()
  const finger = useSharedValue(0)
  const panel = useSharedValue(0)
  useEffect(() => {
    finger.value = withRepeat(
      withSequence(withTiming(0, { duration: 600 }), withTiming(1, { duration: 900, easing: Easing.out(Easing.cubic) }), withDelay(3900, withTiming(0, { duration: 600 }))),
      -1,
    )
    panel.value = withRepeat(
      withSequence(withDelay(1200, withTiming(1, { duration: 180 })), withDelay(3600, withTiming(0, { duration: 180 })), withDelay(840, withTiming(0, { duration: 0 }))),
      -1,
    )
  }, [finger, panel])
  const fingerStyle = useAnimatedStyle(() => ({ transform: [{ translateX: -finger.value * 90 }], opacity: 1 - panel.value * 0.6 }))
  const panelStyle = useAnimatedStyle(() => ({ transform: [{ translateX: (1 - panel.value) * 120 }] }))
  return (
    <View style={[styles.phone, { borderColor: t.glassStroke, backgroundColor: t.glassFill }]} accessibilityLabel="Animation: swipe left from the right edge to open Peek">
      <View style={[styles.chatLine, { backgroundColor: t.border, width: '70%' }]} />
      <View style={[styles.chatLine, { backgroundColor: t.border, width: '50%' }]} />
      <View style={[styles.chatLine, { backgroundColor: t.border, width: '62%' }]} />
      <View style={[styles.handle, { backgroundColor: t.accent }]} />
      <Animated.View style={[styles.panel, { backgroundColor: t.glassFillStrong, borderColor: t.glassStroke }, panelStyle]}>
        <View style={[styles.chatLine, { backgroundColor: t.accent, width: '60%' }]} />
        <View style={[styles.chatLine, { backgroundColor: t.border, width: '80%' }]} />
        <View style={[styles.chatLine, { backgroundColor: t.border, width: '80%' }]} />
      </Animated.View>
      <Animated.View style={[styles.finger, { backgroundColor: t.text }, fingerStyle]} />
    </View>
  )
}

export default function Onboarding() {
  const router = useRouter()
  const settings = useSettings()
  const wallet = useSeekerWallet()
  const signIn = useSignIn()
  const edge = useEdge()
  const profile = useWalletProfile(settings.value.signedIn ? wallet.account?.address : undefined)
  const [step, setStep] = useState(1)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const finish = async () => {
    await settings.set((s) => ({ ...s, onboarded: true }))
    router.replace('/')
  }

  return (
    <SafeAreaView style={styles.screen}>
      <Label>Step {step} of 3</Label>
      {step === 1 ? (
        <View style={styles.stack}>
          <Title>Connect and sign in</Title>
          <Body muted>Peek connects with Mobile Wallet Adapter. Signing a message proves the wallet is yours. It sends no transaction and costs nothing.</Body>
          {settings.value.signedIn && wallet.account ? (
            <Card>
              <Body>Signed in as {walletLabel(wallet.account.address, profile.data)}</Body>
              {profile.isLoading ? <Body muted>Checking for a Seeker Genesis Token…</Body> : null}
              {profile.data?.seekerGenesisToken ? <SeekerBadge /> : null}
              {profile.data && profile.data.seekerGenesisToken === false ? <Body muted>No Seeker Genesis Token in this wallet.</Body> : null}
              {profile.isError ? <Body muted>{"Couldn't check for a Seeker Genesis Token."}</Body> : null}
            </Card>
          ) : null}
          {error ? <ErrorText>{error}</ErrorText> : null}
          {settings.value.signedIn && wallet.account ? (
            <Button title="Continue" onPress={() => setStep(2)} />
          ) : (
            <Button
              title={wallet.account ? 'Sign in to Peek' : 'Connect wallet and sign in'}
              loading={busy}
              onPress={async () => {
                setBusy(true)
                setError(null)
                try {
                  await signIn()
                  await settings.set((s) => ({ ...s, signedIn: true }))
                } catch (e) {
                  setError(walletError(e))
                } finally {
                  setBusy(false)
                }
              }}
            />
          )}
        </View>
      ) : null}

      {step === 2 ? (
        <View style={styles.stack}>
          <Title>Allow the edge</Title>
          <Body muted>Peek draws a thin handle on the edge of your screen so you can open it from any app.</Body>
          <Body muted>It never reads your screen. It only sees what you paste or type into the panel.</Body>
          <SwipeDemo />
          {edge.permission ? (
            <Button
              title="Turn on the edge and continue"
              onPress={async () => {
                await edge.start()
                setStep(3)
              }}
            />
          ) : (
            <Button title='Allow "Display over other apps"' disabled={!edge.available} onPress={() => edge.requestPermission()} />
          )}
          {!edge.available ? <Body muted>The edge needs the Peek development or release build.</Body> : null}
          <Button kind="secondary" title="Skip for now" onPress={() => setStep(3)} />
        </View>
      ) : null}

      {step === 3 ? (
        <View style={styles.stack}>
          <Title>Try it</Title>
          <Body>Open Telegram and swipe from the {settings.value.edgeSide} edge.</Body>
          <Body muted>Paste any token address into the panel to check it. Buying opens your wallet to sign.</Body>
          <Button title="Done" onPress={finish} />
        </View>
      ) : null}
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, padding: 20, gap: 16 },
  stack: { gap: 14 },
  phone: { height: 220, borderWidth: 1, borderRadius: 26, overflow: 'hidden', padding: 16, gap: 10 },
  chatLine: { height: 12, borderRadius: 6 },
  handle: { position: 'absolute', right: 2, top: 70, width: 6, height: 56, borderRadius: 3 },
  panel: { position: 'absolute', right: 6, top: 6, bottom: 6, width: 120, borderWidth: 1, borderRadius: 20, padding: 12, gap: 10 },
  finger: { position: 'absolute', right: 6, top: 88, width: 22, height: 22, borderRadius: 11, opacity: 0.8 },
})
