import { Stack } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import 'react-native-reanimated'
import { AppProviders } from '@/components/app-providers'
import { useTheme } from '@/src/ui/theme'

function Screens() {
  const t = useTheme()
  return (
    <>
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: t.bg },
          headerTintColor: t.text,
          headerShadowVisible: false,
          contentStyle: { backgroundColor: t.bg },
        }}
      >
        <Stack.Screen name="index" options={{ title: 'Peek' }} />
        <Stack.Screen name="onboarding" options={{ headerShown: false }} />
        <Stack.Screen name="token/[mint]" options={{ title: 'Token' }} />
        <Stack.Screen name="buy" options={{ title: 'Buy', presentation: 'modal' }} />
        <Stack.Screen name="settings" options={{ title: 'Settings' }} />
      </Stack>
      <StatusBar style={t.dark ? 'light' : 'dark'} />
    </>
  )
}

export default function RootLayout() {
  return (
    <AppProviders>
      <Screens />
    </AppProviders>
  )
}
