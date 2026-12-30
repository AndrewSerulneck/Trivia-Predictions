package com.hightopchallenge.tv

import com.hightopchallenge.tv.RevealGate.Phase
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

// docs/tv-logo-reveal-plan.md: L1 (when it plays), L6 (it waits for the page), L7 (it can never trap a TV).
class RevealGateTest {
    private val gate = RevealGate()

    /** The app appeared at 1,000 and the first movement was at 1,400, so the reveal has played at 3,900. */
    private fun playing() {
        gate.appear(1_000)
        gate.started(1_400, REVEAL_MIN_MS)
    }

    private val played = 1_400 + REVEAL_MIN_MS
    private val cap = 1_000 + REVEAL_MAX_MS

    // ---- L7: every way to lift ----

    @Test
    fun aReadyPageLiftsItOnceTheRevealHasPlayed() {
        playing()
        gate.pageReady()
        assertEquals(played, gate.liftAtMs())
        assertFalse(gate.lift(played - 1))
        assertEquals(Phase.UP, gate.phase)
        assertTrue(gate.lift(played))
        assertEquals(Phase.LIFTING, gate.phase)
        assertFalse("only once", gate.lift(played + 1))
        gate.gone()
        assertEquals(Phase.DOWN, gate.phase)
    }

    @Test
    fun aPageThatIsReadyLateLiftsItAtOnce() {
        playing()
        assertFalse(gate.lift(9_000))
        gate.pageReady()
        assertTrue(gate.lift(9_000))
    }

    @Test
    fun aPageThatNeverSignalsLiftsItFourSecondsAfterLoading() {
        playing()
        gate.pageFinished(3_000)
        assertEquals(3_000 + REVEAL_PAGE_GRACE_MS, gate.liftAtMs())
        gate.pageReady()
        assertEquals("the signal still wins", played, gate.liftAtMs())
    }

    @Test
    fun aPageLoadedLongAgoDoesNotCutTheRevealShort() {
        gate.pageFinished(0)
        gate.appear(100_000)
        gate.started(100_100, REVEAL_MIN_MS)
        assertEquals(100_100 + REVEAL_MIN_MS, gate.liftAtMs())
    }

    @Test
    fun cantConnectWaitsForTheWholeReveal() {
        playing()
        gate.offline(true)
        assertEquals(played, gate.liftAtMs())
        assertTrue(gate.covers)
        assertTrue(gate.lift(played))
        assertFalse(gate.covers)
    }

    @Test
    fun aRetryDoesNotTakeCantConnectBack() {
        playing()
        gate.offline(true)
        gate.pageLoading()
        assertEquals(played, gate.liftAtMs())
        gate.offline(false)
        assertEquals("connected again: wait for the page", cap, gate.liftAtMs())
    }

    @Test
    fun aDeadRendererLiftsItAtOnce() {
        playing()
        gate.rendererGone()
        assertTrue(gate.lift(1_500))
    }

    @Test
    fun nothingAtAllStillLiftsItAfterFifteenSeconds() {
        playing()
        assertEquals(cap, gate.liftAtMs())
        gate.pageFinished(cap - 1_000)
        assertEquals("the grace never passes the cap", cap, gate.liftAtMs())
        assertTrue(gate.lift(cap))
    }

    @Test
    fun aRevealThatNeverStartsStillLifts() {
        gate.appear(1_000)
        gate.pageReady()
        gate.offline(true)
        assertEquals(cap, gate.liftAtMs())
    }

    @Test
    fun unusablePicturesDoNotHoldAReadyPageBack() {
        gate.appear(1_000)
        gate.started(1_200, 0)
        gate.pageReady()
        assertEquals(1_200L, gate.liftAtMs())
    }

    @Test
    fun aRevealThatStartsVeryLateIsCutAtTheCap() {
        gate.appear(1_000)
        gate.started(cap - 500, REVEAL_MIN_MS)
        gate.pageReady()
        assertEquals(cap, gate.liftAtMs())
    }

    @Test
    fun theStillLogoIsShorter() {
        gate.appear(1_000)
        gate.started(1_400, REVEAL_STILL_MS)
        gate.pageReady()
        assertEquals(1_400 + REVEAL_STILL_MS, gate.liftAtMs())
    }

    // ---- L6: whose "ready" counts ----

    @Test
    fun aNewLoadForgetsThePreviousPage() {
        playing()
        gate.pageReady()
        gate.pageFinished(2_000)
        gate.pageLoading()
        assertEquals(cap, gate.liftAtMs())
    }

    /** /tv-app has finished loading and moves on to the venue's display, which is slow to answer. */
    private fun leavingAtThreeSeconds() {
        playing()
        gate.pageFinished(3_000)
        gate.pageLeaving()
    }

    @Test
    fun aPageThatIsLeavingNoLongerCounts() {
        leavingAtThreeSeconds()
        assertFalse("the old page's grace is over", gate.lift(13_000))
        assertTrue(gate.covers)
        gate.pageReady()
        gate.pageFinished(3_100)
        assertEquals("nor does anything it still says", cap, gate.liftAtMs())
        assertEquals("a button can't end the reveal over it either", RevealKey.SWALLOW, press(ok))
    }

    @Test
    fun aReadyPageThatIsLeavingNoLongerCounts() {
        playing()
        gate.pageReady()
        gate.pageLeaving()
        assertEquals(cap, gate.liftAtMs())
    }

    @Test
    fun theNextPageLiftsIt() {
        leavingAtThreeSeconds()
        gate.pageLoading()
        gate.pageFinished(9_000)
        assertEquals("the grace starts again", 9_000 + REVEAL_PAGE_GRACE_MS, gate.liftAtMs())
        gate.pageReady()
        assertTrue(gate.lift(9_000))
    }

    @Test
    fun aNextPageThatNeverComesStillLiftsIt() {
        leavingAtThreeSeconds()
        assertFalse(gate.lift(cap - 1))
        assertTrue("by fifteen seconds", gate.lift(cap))
    }

    @Test
    fun aNextPageThatFailsOrCrashesStillLiftsIt() {
        leavingAtThreeSeconds()
        gate.offline(true)
        assertEquals("Can't connect.", played, gate.liftAtMs())
        gate.offline(false)
        gate.rendererGone()
        assertTrue(gate.lift(4_000))
    }

    @Test
    fun aShortTripToHomeKeepsReady() {
        playing()
        gate.pageReady()
        gate.lift(played)
        gate.gone()
        gate.park()
        gate.appear(50_000)
        gate.started(50_100, REVEAL_MIN_MS)
        assertEquals(50_100 + REVEAL_MIN_MS, gate.liftAtMs())
    }

    // ---- L1: when it plays ----

    @Test
    fun itIsDownUntilTheAppAppears() {
        assertEquals(Phase.DOWN, gate.phase)
        gate.pageReady()
        gate.rendererGone()
        assertNull(gate.liftAtMs())
        assertFalse(gate.lift(Long.MAX_VALUE))
    }

    @Test
    fun parkedItCoversAndNeverLifts() {
        playing()
        gate.park()
        gate.pageReady()
        gate.offline(true)
        gate.rendererGone()
        assertTrue(gate.covers)
        assertNull(gate.liftAtMs())
        gate.appear(9_000)
        gate.started(9_100, REVEAL_MIN_MS)
        assertEquals("the crash before it came back is forgotten", 9_100 + REVEAL_MIN_MS, gate.liftAtMs())
    }

    @Test
    fun parkingDuringTheFadeCoversAgain() {
        playing()
        gate.pageReady()
        gate.lift(played)
        gate.park()
        gate.gone()
        assertEquals(Phase.PARKED, gate.phase)
    }

    @Test
    fun aLateStartFromBeforeParkingIsIgnored() {
        gate.appear(1_000)
        gate.park()
        gate.started(1_100, REVEAL_MIN_MS)
        gate.appear(5_000)
        assertEquals(5_000 + REVEAL_MAX_MS, gate.liftAtMs())
    }

    @Test
    fun aRebuiltActivityPlaysOnlyIfNobodySawTheReveal() {
        assertFalse("crash or display change mid-game", playsAfterRebuild(cameBackWithoutPage = false, coverStillUp = false))
        assertFalse("crash during the reveal", playsAfterRebuild(cameBackWithoutPage = false, coverStillUp = true))
        assertTrue("back from Home to a page Android threw away", playsAfterRebuild(cameBackWithoutPage = true, coverStillUp = true))
        assertFalse("a later restart, long after", playsAfterRebuild(cameBackWithoutPage = true, coverStillUp = false))
    }

    // ---- the remote ----

    private val ok = 23
    private val back = 4

    private fun press(key: Int) = gate.onKey(key, down = true, repeat = false, canceled = false, isBack = key == back)
    private fun hold(key: Int) = gate.onKey(key, down = true, repeat = true, canceled = false, isBack = key == back)
    private fun release(key: Int, canceled: Boolean = false) =
        gate.onKey(key, down = false, repeat = false, canceled = canceled, isBack = key == back)

    @Test
    fun anyPressOverAReadyPageEndsTheRevealAndNothingElse() {
        for (key in listOf(ok, back)) {
            playing()
            gate.pageReady()
            assertEquals(RevealKey.END_REVEAL, press(key))
            assertTrue(gate.lift(1_500))
            gate.gone()
            assertEquals(RevealKey.SWALLOW, hold(key))
            assertEquals("the release never reaches the page or leaves the app", RevealKey.SWALLOW, release(key))
            assertEquals("the next press is the page's", RevealKey.PASS, press(key))
            assertEquals(RevealKey.PASS, release(key))
        }
    }

    @Test
    fun beforeThePageIsReadyOnlyBackDoesAnything() {
        playing()
        assertEquals(RevealKey.SWALLOW, press(ok))
        assertEquals(RevealKey.SWALLOW, release(ok))
        assertEquals(RevealKey.SWALLOW, press(back))
        assertEquals(RevealKey.LEAVE_APP, release(back))
        assertEquals("nothing lifted it", cap, gate.liftAtMs())
    }

    @Test
    fun backBeforeCantConnectShowsLeaves() {
        playing()
        gate.pageReady()
        gate.offline(true)
        assertEquals(RevealKey.SWALLOW, press(back))
        assertEquals(RevealKey.LEAVE_APP, release(back))
    }

    @Test
    fun aCanceledBackDoesNotLeave() {
        playing()
        press(back)
        assertEquals(RevealKey.SWALLOW, release(back, canceled = true))
    }

    @Test
    fun theReleaseOfThePressThatOpenedTheAppIsNotAPress() {
        playing()
        gate.pageReady()
        assertEquals(RevealKey.SWALLOW, hold(ok))
        assertEquals(RevealKey.SWALLOW, release(ok))
        assertEquals(played, gate.liftAtMs())
    }

    @Test
    fun aSecondPressDuringTheFadeIsSwallowed() {
        playing()
        gate.pageReady()
        gate.lift(played)
        assertEquals(RevealKey.SWALLOW, press(back))
        gate.gone()
        assertEquals(RevealKey.SWALLOW, release(back))
    }

    @Test
    fun withoutACoverEveryButtonPasses() {
        for (key in listOf(ok, back)) {
            assertEquals(RevealKey.PASS, press(key))
            assertEquals(RevealKey.PASS, hold(key))
            assertEquals(RevealKey.PASS, release(key))
        }
    }
}
