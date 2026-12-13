package app.peek.edge.module

import app.peek.edge.module.EdgeGesture.Action
import app.peek.edge.module.EdgeGesture.Side
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class EdgeGestureTest {
  @Test fun tapOpens() {
    assertEquals(Action.OPEN, EdgeGesture.classifyHandle(2f, 3f, 120, Side.RIGHT))
  }

  @Test fun slowTapDoesNotOpen() {
    assertEquals(Action.NONE, EdgeGesture.classifyHandle(2f, 3f, 900, Side.RIGHT))
  }

  @Test fun swipeInwardFromRightOpensAtThreshold() {
    assertEquals(Action.NONE, EdgeGesture.classifyHandle(-15f, 0f, 200, Side.RIGHT))
    assertEquals(Action.OPEN, EdgeGesture.classifyHandle(-16f, 0f, 200, Side.RIGHT))
  }

  @Test fun swipeOutwardDoesNotOpen() {
    assertEquals(Action.NONE, EdgeGesture.classifyHandle(40f, 0f, 200, Side.RIGHT))
  }

  @Test fun leftEdgeMirrors() {
    assertEquals(Action.OPEN, EdgeGesture.classifyHandle(30f, 4f, 200, Side.LEFT))
    assertEquals(Action.NONE, EdgeGesture.classifyHandle(-30f, 4f, 200, Side.LEFT))
  }

  @Test fun verticalMoveDrags() {
    assertEquals(Action.DRAG, EdgeGesture.classifyHandle(-5f, 40f, 400, Side.RIGHT))
  }

  @Test fun quickDiagonalSwipeOpens() {
    assertEquals(Action.OPEN, EdgeGesture.classifyHandle(-30f, 50f, 150, Side.RIGHT))
  }

  @Test fun quickVerticalFlickDoesNotDrag() {
    assertEquals(Action.NONE, EdgeGesture.classifyHandle(-3f, 30f, 150, Side.RIGHT))
  }

  @Test fun steepSlowMoveDrags() {
    assertEquals(Action.DRAG, EdgeGesture.classifyHandle(-20f, 80f, 500, Side.RIGHT))
  }

  @Test fun panelClosesOnOutwardSwipeOnly() {
    assertTrue(EdgeGesture.shouldClosePanel(60f, 5f, Side.RIGHT))
    assertFalse(EdgeGesture.shouldClosePanel(-60f, 5f, Side.RIGHT))
    assertFalse(EdgeGesture.shouldClosePanel(60f, 50f, Side.RIGHT))
    assertTrue(EdgeGesture.shouldClosePanel(-60f, 5f, Side.LEFT))
  }

  @Test fun handleStaysOnScreen() {
    assertEquals(0, EdgeGesture.clampHandleY(-50, 200, 2000))
    assertEquals(1800, EdgeGesture.clampHandleY(1950, 200, 2000))
    assertEquals(700, EdgeGesture.clampHandleY(700, 200, 2000))
  }
}
