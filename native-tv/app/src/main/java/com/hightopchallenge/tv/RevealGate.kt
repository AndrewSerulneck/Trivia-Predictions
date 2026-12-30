package com.hightopchallenge.tv

// When the logo reveal's cover goes up, and when it must come down (docs/tv-logo-reveal-plan.md L1, L6, L7). No Android
// classes here, so every rule is covered by plain JVM unit tests (app/src/test).

/** What to do with a remote button while the cover is, or just was, up. */
enum class RevealKey { PASS, SWALLOW, END_REVEAL, LEAVE_APP }

/**
 * The cover can never trap a TV. Once up, it lifts at whichever comes first: the reveal has played and the page is
 * ready; it has played and the page finished loading [REVEAL_PAGE_GRACE_MS] ago; it has played and "Can't connect."
 * is waiting; the page's renderer died; a button was pressed over a ready page; or [REVEAL_MAX_MS] after it went up.
 *
 * All times are one clock's ms. The shell asks [liftAtMs] after every event and calls [lift] then.
 */
class RevealGate {
    /** DOWN: gone. PARKED: plain navy while the app is off screen. UP: playing or waiting. LIFTING: fading away. */
    enum class Phase { DOWN, PARKED, UP, LIFTING }

    var phase = Phase.DOWN
        private set
    var offline = false
        private set
    private var wentUpAt = 0L
    private var playedAt: Long? = null
    private var liftNow = false

    /** Facts about the page on screen; they outlive the cover, so a short trip to Home keeps "ready". */
    private var pageReady = false
    private var pageFinishedAt: Long? = null

    /** The page on screen is moving on and the next one hasn't answered yet. */
    private var leaving = false

    private var heldKey: Int? = null
    private var heldKeyLeaves = false

    /** True while nothing under the cover is visible, "Can't connect." included. */
    val covers: Boolean get() = phase == Phase.PARKED || phase == Phase.UP

    /** The app appeared (L1). */
    fun appear(nowMs: Long) {
        phase = Phase.UP
        wentUpAt = nowMs
        playedAt = null
        liftNow = false
        heldKey = null
    }

    /** The app left the screen. The next [appear] is certain: a stopped activity comes back through onStart or not at all. */
    fun park() {
        phase = Phase.PARKED
        heldKey = null
    }

    /** The first movement, and how long the reveal lasts (0: its pictures are unusable, so don't wait for it). */
    fun started(nowMs: Long, lastsMs: Long) {
        if (phase == Phase.UP) playedAt = nowMs + lastsMs
    }

    /** A new page is on its way: whatever the previous one said no longer counts. */
    fun pageLoading() {
        pageReady = false
        pageFinishedAt = null
        leaving = false
    }

    /**
     * The page is moving on by itself. Android reports the next one ([pageLoading]) only when its first bytes arrive,
     * which can take seconds; until then the old page can still finish or say "ready", and neither counts.
     */
    fun pageLeaving() {
        pageLoading()
        leaving = true
    }

    fun pageFinished(nowMs: Long) {
        if (!leaving) pageFinishedAt = nowMs
    }

    fun pageReady() {
        if (!leaving) pageReady = true
    }

    /** "Can't connect." is wanted, or no longer. */
    fun offline(wanted: Boolean) {
        offline = wanted
    }

    fun rendererGone() {
        pageLoading()
        liftNow = true
    }

    /** When the cover should lift, as things stand; null while there's nothing to lift. A past time means now. */
    fun liftAtMs(): Long? {
        if (phase != Phase.UP) return null
        if (liftNow) return wentUpAt
        val cap = wentUpAt + REVEAL_MAX_MS
        val played = playedAt ?: return cap
        val finished = pageFinishedAt
        return when {
            pageReady || offline -> minOf(cap, played)
            finished != null -> minOf(cap, maxOf(played, finished + REVEAL_PAGE_GRACE_MS))
            else -> cap
        }
    }

    /** True once, when it's time: start the fade, then call [gone]. */
    fun lift(nowMs: Long): Boolean {
        val at = liftAtMs() ?: return false
        if (nowMs < at) return false
        phase = Phase.LIFTING
        return true
    }

    fun gone() {
        if (phase == Phase.LIFTING) phase = Phase.DOWN
    }

    /**
     * Over a ready page any press ends the reveal and does nothing else. Before that, Back leaves the app and every
     * other button does nothing. The release belongs to its press: the page never sees half of one.
     */
    fun onKey(key: Int, down: Boolean, repeat: Boolean, canceled: Boolean, isBack: Boolean): RevealKey {
        val held = key == heldKey
        if (!down) {
            if (held) heldKey = null
            return when {
                held && heldKeyLeaves && !canceled -> RevealKey.LEAVE_APP
                held || phase != Phase.DOWN -> RevealKey.SWALLOW
                else -> RevealKey.PASS
            }
        }
        if (repeat && held) return RevealKey.SWALLOW
        if (phase == Phase.DOWN) {
            heldKey = null
            return RevealKey.PASS
        }
        if (repeat) return RevealKey.SWALLOW
        heldKey = key
        val endsReveal = phase == Phase.UP && pageReady && !offline
        heldKeyLeaves = phase == Phase.UP && !endsReveal && isBack
        if (!endsReveal) return RevealKey.SWALLOW
        liftNow = true
        return RevealKey.END_REVEAL
    }
}

/**
 * Whether the activity Android is about to rebuild in place should play the reveal. It's on screen already, so no (a
 * crash restart, a display change), unless the app had just come back to a page Android had thrown away: then nobody
 * has seen the reveal yet.
 */
fun playsAfterRebuild(cameBackWithoutPage: Boolean, coverStillUp: Boolean): Boolean = cameBackWithoutPage && coverStillUp
