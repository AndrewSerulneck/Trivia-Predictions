package com.hightopchallenge.tv

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

// How the timeline moves. Its numbers are pinned to the website's in tests/tv-app-contract.test.ts.
class RevealTimelineTest {
    private val frame = RevealFrame()
    private fun at(ms: Long) = frame.apply { moveTo(ms) }

    @Test
    fun easingMatchesCssCubicBezier() {
        val linear = RevealEasing(0f, 0f, 1f, 1f)
        for (p in listOf(0.1f, 0.5f, 0.9f)) assertEquals(p, linear.ease(p), 1e-3f)
        // Known values of CSS ease-in-out: symmetric around the middle.
        val easeInOut = RevealEasing(0.42f, 0f, 0.58f, 1f)
        assertEquals(0.5f, easeInOut.ease(0.5f), 1e-3f)
        assertEquals(0.1292f, easeInOut.ease(0.25f), 1e-3f)
        assertEquals(0.8708f, easeInOut.ease(0.75f), 1e-3f)
        assertEquals(0f, easeInOut.ease(-1f), 0f)
        assertEquals(1f, easeInOut.ease(2f), 0f)
    }

    @Test
    fun itOpensOnPlainNavy() {
        at(0)
        assertEquals(0f, frame[RevealLayer.GLOW].opacity, 0f)
        assertEquals(0f, frame[RevealLayer.LOGO].opacity, 0f)
        assertEquals(0.94f, frame[RevealLayer.LOGO].scale, 0f)
        assertEquals(0f, frame[RevealLayer.GLINT].opacity, 0f)
    }

    @Test
    fun itEndsOnTheFinishedLogoAlone() {
        at(REVEAL_MIN_MS)
        assertEquals(1f, frame[RevealLayer.GLOW].opacity, 0f)
        assertEquals(1f, frame[RevealLayer.LOGO].opacity, 0f)
        assertEquals(1f, frame[RevealLayer.LOGO].scale, 0f)
        assertEquals(0f, frame[RevealLayer.GLINT].opacity, 0f)
        assertEquals(640f, frame[RevealLayer.BAND].x, 0f)
    }

    @Test
    fun theLogoInsideTheLightNeverMoves() {
        for (ms in 900L..1_700L step 10) {
            at(ms)
            assertEquals(0f, frame[RevealLayer.BAND].x + frame[RevealLayer.BRIGHT].x, 1e-3f)
            assertEquals(0f, frame[RevealLayer.BAND].rotate + frame[RevealLayer.BRIGHT].rotate, 0f)
        }
    }

    @Test
    fun theStarPeaksAtTheChime() {
        val brightest = (1_500L..2_150L).maxByOrNull { at(it)[RevealLayer.GLINT].opacity } ?: 0L
        assertTrue("peak at $brightest", brightest in REVEAL_CHIME_AT_MS..REVEAL_CHIME_AT_MS + 120)
        assertEquals(1f, at(brightest)[RevealLayer.GLINT].scale, 0.02f)
    }

    @Test
    fun theWaitingGlowBreathesWithoutAJump() {
        assertEquals(1f, holdGlow(0), 1e-3f)
        assertEquals(REVEAL_HOLD_GLOW_LOW, holdGlow(REVEAL_HOLD_GLOW_PERIOD_MS / 2), 1e-3f)
        assertEquals(1f, holdGlow(REVEAL_HOLD_GLOW_PERIOD_MS), 1e-3f)
        var last = 1f
        for (ms in REVEAL_MIN_MS..REVEAL_MAX_MS step 16) {
            val glow = at(ms)[RevealLayer.GLOW].opacity
            assertTrue(kotlin.math.abs(glow - last) < 0.02f)
            last = glow
        }
    }

    @Test
    fun theStillLogoHasNoGlowLightOrStar() {
        frame.still()
        assertEquals(1f, frame[RevealLayer.LOGO].opacity, 0f)
        assertEquals(1f, frame[RevealLayer.LOGO].scale, 0f)
        assertEquals(0f, frame[RevealLayer.GLOW].opacity, 0f)
        assertEquals(0f, frame[RevealLayer.GLINT].opacity, 0f)
        assertEquals(640f, frame[RevealLayer.BAND].x, 0f)
    }
}
