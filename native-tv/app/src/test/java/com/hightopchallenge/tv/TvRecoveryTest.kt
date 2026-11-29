package com.hightopchallenge.tv

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class TvRecoveryTest {
    private val page = "https://hightopchallenge.com/tv-app"
    private val load = MainFrameLoad().apply { begin(page) }

    @Test
    fun aGoodLoadFinishes() {
        load.onStarted(page)
        assertTrue(load.finishedOk())
    }

    @Test
    fun aFailureSurvivesStartThenErrorThenFinish() {
        load.onStarted(page)
        load.onFailed()
        assertFalse(load.finishedOk())
    }

    @Test
    fun aFailureSurvivesErrorThenStartThenFinish() {
        load.onFailed()
        load.onStarted(page)
        assertFalse(load.finishedOk())
    }

    @Test
    fun theNextLoadStartsClean() {
        load.onFailed()
        load.onStarted(page)
        load.begin(page)
        load.onStarted(page)
        assertTrue(load.finishedOk())
    }

    @Test
    fun theFinishOfAReplacedLoadDoesNotCount() {
        load.onStarted(page)
        load.begin(page)
        assertFalse(load.finishedOk())
    }

    @Test
    fun aRedirectWorksWhetherOrNotItStartsAgain() {
        load.onStarted(page)
        load.follow("$page/two")
        assertTrue(load.finishedOk())
        load.onStarted("$page/two")
        assertTrue(load.finishedOk())
    }

    @Test
    fun aFailureAfterARedirectStays() {
        load.follow("$page/two")
        load.onFailed()
        load.onStarted("$page/two")
        assertFalse(load.finishedOk())
    }

    @Test
    fun certificateErrorsBeforeThePageStartsAreThePages() {
        assertTrue(load.ownsSslError("$page/"))
        assertTrue(load.ownsSslError(null))
    }

    @Test
    fun laterCertificateErrorsCountOnlyForThePageItself() {
        load.onStarted(page)
        assertTrue(load.ownsSslError(page))
        assertFalse(load.ownsSslError("https://cdn.example/x.png"))
        load.follow("$page/two")
        assertTrue(load.ownsSslError("$page/two"))
        assertFalse(load.ownsSslError(page))
    }

    @Test
    fun rendererRestartsAreCappedAtThreeInFiveMinutes() {
        val limiter = RestartLimiter()
        assertEquals(0L, limiter.requestRestart(0))
        assertEquals(0L, limiter.requestRestart(10_000))
        assertEquals(0L, limiter.requestRestart(20_000))
        assertEquals(270_000L, limiter.requestRestart(30_000))
        assertEquals("a refused request is not counted", 1L, limiter.requestRestart(299_999))
        assertEquals(0L, limiter.requestRestart(300_000))
        assertEquals(10_000L, limiter.requestRestart(300_000))
    }

    @Test
    fun retryButtonRestartsTheCount() {
        val limiter = RestartLimiter()
        repeat(3) { limiter.requestRestart(0) }
        limiter.reset()
        assertEquals(0L, limiter.requestRestart(1))
    }
}
