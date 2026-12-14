// A 24h price line drawn with plain Views (one rotated segment per hour), so it needs no SVG library.
import { View } from 'react-native'

export function Sparkline({ points, width, height, color }: { points: number[]; width: number; height: number; color: string }) {
  if (points.length < 2) return <View style={{ width, height }} />
  const min = Math.min(...points)
  const max = Math.max(...points)
  const range = max - min || 1
  const step = width / (points.length - 1)
  const xy = points.map((p, i) => ({ x: i * step, y: height - ((p - min) / range) * height }))
  return (
    <View style={{ width, height }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {xy.slice(1).map((b, i) => {
        const a = xy[i]
        const dx = b.x - a.x
        const dy = b.y - a.y
        const len = Math.sqrt(dx * dx + dy * dy)
        return (
          <View
            key={i}
            style={{
              position: 'absolute',
              left: (a.x + b.x) / 2 - len / 2,
              top: (a.y + b.y) / 2 - 0.75,
              width: len,
              height: 1.5,
              borderRadius: 1,
              backgroundColor: color,
              transform: [{ rotate: `${Math.atan2(dy, dx)}rad` }],
            }}
          />
        )
      })}
    </View>
  )
}
