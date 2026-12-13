// Liquid glass surfaces.
//
// GlassProvider paints the colour field once, behind every screen, inside a BlurTargetView.
// <Glass> is a BlurView of that field plus a translucent fill, a hairline edge and a specular
// highlight along the top, so content reads as a pane of glass floating over colour.
// On Android, expo-blur blurs a BlurTargetView it is pointed at; the blur needs Android 12+
// (dimezisBlurViewSdk31Plus) and falls back to the translucent fill on older versions.
import { BlurTargetView, BlurView } from 'expo-blur'
import { ComponentRef, createContext, ReactNode, RefObject, useContext, useRef } from 'react'
import { StyleSheet, View, ViewStyle } from 'react-native'
import { RADIUS, useTheme } from './theme'

type Target = RefObject<ComponentRef<typeof View> | null>
const GlassTarget = createContext<Target | null>(null)

export function GlassProvider({ children }: { children: ReactNode }) {
  const t = useTheme()
  const target = useRef<ComponentRef<typeof View>>(null)
  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      <BlurTargetView ref={target} style={StyleSheet.absoluteFill} pointerEvents="none">
        <View style={[StyleSheet.absoluteFill, { backgroundColor: t.bg, backgroundImage: t.backdrop }]} />
      </BlurTargetView>
      <GlassTarget.Provider value={target}>{children}</GlassTarget.Provider>
    </View>
  )
}

export function Glass({
  children,
  style,
  radius = RADIUS.card,
  strong,
  intensity = 40,
}: {
  children?: ReactNode
  style?: ViewStyle | ViewStyle[]
  radius?: number
  strong?: boolean
  intensity?: number
}) {
  const t = useTheme()
  const target = useContext(GlassTarget)
  return (
    <View style={[{ borderRadius: radius, overflow: 'hidden', borderWidth: StyleSheet.hairlineWidth * 2, borderColor: t.glassStroke }, style]}>
      <BlurView
        style={StyleSheet.absoluteFill}
        tint={t.blurTint}
        intensity={intensity}
        blurTarget={target ?? undefined}
        blurMethod="dimezisBlurViewSdk31Plus"
      />
      <View style={[StyleSheet.absoluteFill, { backgroundColor: strong ? t.glassFillStrong : t.glassFill }]} />
      {/* Specular edge: light catching the top of the pane. */}
      <View
        pointerEvents="none"
        style={[
          styles.sheen,
          {
            borderTopLeftRadius: radius,
            borderTopRightRadius: radius,
            backgroundImage: `linear-gradient(180deg, ${t.glassHighlight} 0%, rgba(255,255,255,0) 100%)`,
          },
        ]}
      />
      {children}
    </View>
  )
}

const styles = StyleSheet.create({
  sheen: { position: 'absolute', top: 0, left: 0, right: 0, height: 28, opacity: 0.18 },
})
