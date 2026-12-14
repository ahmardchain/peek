import { useCallback, useState } from 'react'
import { Stack } from 'expo-router'
import * as SplashScreen from 'expo-splash-screen'
import { StatusBar } from 'expo-status-bar'
import 'react-native-reanimated'
import { AppProviders } from '@/components/app-providers'
import { GlassProvider } from '@/src/ui/glass'
import { LoadingScreen } from '@/src/ui/loading-screen'
import { useTheme } from '@/src/ui/theme'

// The native splash stays up until the animated loading screen has drawn, so there is no blank frame between them.
SplashScreen.preventAutoHideAsync().catch(() => {})

function Screens() {
  const t = useTheme()
  return (
    <GlassProvider>
      <Stack
        screenOptions={{
          // Transparent so the glass colour field (GlassProvider) shows through every screen.
          headerStyle: { backgroundColor: 'transparent' },
          headerTintColor: t.text,
          headerTitleStyle: { fontWeight: '700' },
          headerShadowVisible: false,
          contentStyle: { backgroundColor: 'transparent' },
        }}
      >
        <Stack.Screen name="index" options={{ title: 'Peek' }} />
        <Stack.Screen name="onboarding" options={{ headerShown: false }} />
        <Stack.Screen name="token/[mint]" options={{ title: 'Token' }} />
        <Stack.Screen name="buy" options={{ title: 'Buy', presentation: 'modal' }} />
        <Stack.Screen name="settings" options={{ title: 'Settings' }} />
        <Stack.Screen name="portfolio" options={{ title: 'Portfolio' }} />
      </Stack>
      <StatusBar style={t.dark ? 'light' : 'dark'} />
    </GlassProvider>
  )
}

export default function RootLayout() {
  const [loading, setLoading] = useState(true)
  const done = useCallback(() => setLoading(false), [])
  return (
    <AppProviders>
      <Screens />
      {loading && <LoadingScreen onDone={done} />}
    </AppProviders>
  )
}
