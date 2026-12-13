package app.peek.edge.module

import org.junit.Assert.assertEquals
import org.junit.Test

class TokenLogosTest {
  @Test fun keepsSmallImagesWhole() = assertEquals(1, TokenLogos.sampleSize(100, 100, 96))

  @Test fun shrinksLargeImagesByPowersOfTwo() {
    assertEquals(2, TokenLogos.sampleSize(250, 250, 96))
    assertEquals(4, TokenLogos.sampleSize(400, 400, 96))
    assertEquals(4, TokenLogos.sampleSize(800, 400, 96))
  }

  @Test fun ignoresBadSizes() = assertEquals(1, TokenLogos.sampleSize(0, 100, 96))
}
