package app.peek.edge.module

import kotlin.math.abs

// Pure gesture rules for the edge handle and panel, kept free of Android types so they are unit-tested.
object EdgeGesture {
  const val OPEN_SWIPE_DP = 24f
  const val CLOSE_SWIPE_DP = 56f
  const val TAP_SLOP_DP = 8f
  const val MAX_TAP_MS = 300L

  enum class Side { RIGHT, LEFT }
  enum class Action { OPEN, DRAG, NONE }

  // dx/dy are finger movement in dp since touch down (positive dx = rightwards).
  fun classifyHandle(dxDp: Float, dyDp: Float, durationMs: Long, side: Side): Action {
    val inward = if (side == Side.RIGHT) -dxDp else dxDp
    if (abs(dxDp) < TAP_SLOP_DP && abs(dyDp) < TAP_SLOP_DP && durationMs <= MAX_TAP_MS) return Action.OPEN
    if (inward >= OPEN_SWIPE_DP && abs(dxDp) > abs(dyDp)) return Action.OPEN
    if (abs(dyDp) >= TAP_SLOP_DP && abs(dyDp) > abs(dxDp)) return Action.DRAG
    return Action.NONE
  }

  // True when a horizontal swipe on the open panel should close it (towards its edge).
  fun shouldClosePanel(dxDp: Float, dyDp: Float, side: Side): Boolean {
    val outward = if (side == Side.RIGHT) dxDp else -dxDp
    return outward >= CLOSE_SWIPE_DP && abs(dxDp) > abs(dyDp) * 1.5f
  }

  // Keeps the dragged handle on screen.
  fun clampHandleY(yPx: Int, handlePx: Int, screenPx: Int): Int = yPx.coerceIn(0, maxOf(0, screenPx - handlePx))
}
