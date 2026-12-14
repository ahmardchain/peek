// Animated loading screen shown over the app for four seconds at launch: the edge handle swipes in, the brackets
// open around the P, then "Peek" and "Crypto edge panel" fade up. It replaces the native splash, which shows only
// the background colour so the logo does not appear twice. The brackets overshoot and bounce before settling. With reduced motion on, it shows the final frame briefly.
import { useEffect } from 'react'
import { StyleSheet, useWindowDimensions, View } from 'react-native'
import * as SplashScreen from 'expo-splash-screen'
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSequence,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated'

const BG = '#1F1E1C'
const INK = '#F8F7F4'
export const LOADING_MS = 4000
const FADE_OUT_MS = 200
const OUT = Easing.bezier(0.2, 0.9, 0.25, 1)

// Logo parts, positioned in the logo's own 1024-unit grid (left edge of "<" = 0, top of the P = 0).
const LOGO_W = 642
const LOGO_H = 303
const PARTS = {
  left: { src: require('@/assets/images/loading/left.png'), x: 0, y: 27, w: 158, h: 250 },
  p: { src: require('@/assets/images/loading/p.png'), x: 206, y: 0, w: 254, h: 303 },
  right: { src: require('@/assets/images/loading/right.png'), x: 484, y: 27, w: 158, h: 250 },
}

function useStep(delay: number, duration: number, reduced: boolean, easing = OUT): SharedValue<number> {
  const v = useSharedValue(reduced ? 1 : 0)
  useEffect(() => {
    if (!reduced) v.value = withDelay(delay, withTiming(1, { duration, easing }))
  }, [delay, duration, easing, reduced, v])
  return v
}

export function LoadingScreen({ onDone }: { onDone: () => void }) {
  const { width, height } = useWindowDimensions()
  const reduced = useReducedMotion()
  const unit = (0.62 * Math.min(width, height)) / 1024
  const logoTop = height * 0.44 - (LOGO_H * unit) / 2

  const edge = useStep(0, 680, reduced, Easing.bezier(0.5, 0, 0.75, 0))
  // Bracket offset in logo units: starts on top of the P, overshoots outwards, then bounces back to rest at 0.
  const bounce = useSharedValue(reduced ? 0 : 200)
  const bracketsIn = useStep(480, 570, reduced)
  useEffect(() => {
    if (reduced) return
    const io = Easing.inOut(Easing.ease)
    bounce.value = withDelay(
      480,
      withSequence(
        withTiming(-60, { duration: 570, easing: Easing.bezier(0.3, 0, 0.6, 1) }),
        withTiming(22, { duration: 300, easing: Easing.bezier(0.4, 0, 0.6, 1) }),
        withTiming(-8, { duration: 200, easing: io }),
        withTiming(0, { duration: 200, easing: io }),
      ),
    )
  }, [bounce, reduced])
  const p = useStep(720, 780, reduced)
  const word = useStep(1200, 570, reduced)
  const tag = useStep(2000, 1200, reduced, Easing.bezier(0.4, 0, 0.2, 1))
  const screen = useSharedValue(1)

  useEffect(() => {
    const total = reduced ? 600 : LOADING_MS
    const fade = setTimeout(() => {
      screen.value = withTiming(0, { duration: FADE_OUT_MS })
    }, total)
    const done = setTimeout(onDone, total + FADE_OUT_MS)
    return () => {
      clearTimeout(fade)
      clearTimeout(done)
    }
  }, [onDone, reduced, screen])

  const screenStyle = useAnimatedStyle(() => ({ opacity: screen.value }))
  const edgeStyle = useAnimatedStyle(() => ({
    opacity: 0.9 * (1 - edge.value),
    transform: [{ translateX: -0.45 * width * edge.value }],
  }))
  const leftStyle = useAnimatedStyle(() => ({
    opacity: bracketsIn.value,
    transform: [{ translateX: bounce.value * unit }],
  }))
  const rightStyle = useAnimatedStyle(() => ({
    opacity: bracketsIn.value,
    transform: [{ translateX: -bounce.value * unit }],
  }))
  const pStyle = useAnimatedStyle(() => ({
    opacity: p.value,
    transform: [{ scale: 0.6 + 0.4 * p.value }],
  }))
  const wordStyle = useAnimatedStyle(() => ({
    opacity: word.value,
    transform: [{ translateY: 14 * (1 - word.value) }],
  }))
  const tagStyle = useAnimatedStyle(() => ({
    opacity: tag.value,
    transform: [{ translateY: 6 * (1 - tag.value) }],
  }))

  const vmin = Math.min(width, height) / 100
  const part = (k: keyof typeof PARTS) => ({
    position: 'absolute' as const,
    left: PARTS[k].x * unit,
    top: PARTS[k].y * unit,
    width: PARTS[k].w * unit,
    height: PARTS[k].h * unit,
  })

  return (
    <Animated.View
      style={[StyleSheet.absoluteFill, styles.bg, screenStyle]}
      onLayout={() => SplashScreen.hideAsync().catch(() => {})}
      accessible
      accessibilityLabel="Peek, crypto edge panel. Loading."
    >
      <Animated.View
        style={[
          styles.edge,
          { width: 1.1 * vmin, height: 13 * vmin, top: height / 2 - 6.5 * vmin, borderTopLeftRadius: vmin, borderBottomLeftRadius: vmin },
          edgeStyle,
        ]}
      />
      <View style={{ position: 'absolute', top: logoTop, left: (width - LOGO_W * unit) / 2, width: LOGO_W * unit, height: LOGO_H * unit }}>
        <Animated.Image source={PARTS.left.src} style={[part('left'), leftStyle]} />
        <Animated.Image source={PARTS.right.src} style={[part('right'), rightStyle]} />
        <Animated.Image source={PARTS.p.src} style={[part('p'), pStyle]} />
      </View>
      <Animated.Text
        style={[styles.word, { top: height * 0.44 + 13 * vmin, fontSize: 9 * vmin, letterSpacing: -0.45 * vmin }, wordStyle]}
      >
        Peek
      </Animated.Text>
      <Animated.Text style={[styles.tag, { top: height * 0.44 + 25 * vmin, fontSize: 3.6 * vmin }, tagStyle]}>
        Crypto edge panel
      </Animated.Text>
    </Animated.View>
  )
}

const styles = StyleSheet.create({
  bg: { backgroundColor: BG, zIndex: 10, elevation: 10 },
  edge: { position: 'absolute', right: 0, backgroundColor: INK },
  word: { position: 'absolute', left: 0, right: 0, textAlign: 'center', color: INK, fontWeight: '700' },
  tag: { position: 'absolute', left: 0, right: 0, textAlign: 'center', color: 'rgba(248,247,244,0.6)', fontWeight: '500', letterSpacing: 0.5 },
})
