package app.peek.edge.module

import org.junit.Assert.assertEquals
import org.junit.Test

class MoneyFormatTest {
  @Test fun formatsDollars() = assertEquals("$1,284.50", EdgePanelView.fmtMoney(1284.5))
  @Test fun zeroIsZero() = assertEquals("$0.00", EdgePanelView.fmtMoney(0.0))
  @Test fun dustIsUnderACent() = assertEquals("<$0.01", EdgePanelView.fmtMoney(0.0031))
  @Test fun signedGain() = assertEquals("+$42.58", EdgePanelView.fmtSignedMoney(42.58))
  @Test fun signedLoss() = assertEquals("−$37.14", EdgePanelView.fmtSignedMoney(-37.14))
  @Test fun tinyMoveKeepsDirection() = assertEquals("−<$0.01", EdgePanelView.fmtSignedMoney(-0.0004))
  @Test fun tinyGainKeepsDirection() = assertEquals("+<$0.01", EdgePanelView.fmtSignedMoney(0.003))
  @Test fun noMoveIsFlat() = assertEquals("±$0.00", EdgePanelView.fmtSignedMoney(0.0))
}
