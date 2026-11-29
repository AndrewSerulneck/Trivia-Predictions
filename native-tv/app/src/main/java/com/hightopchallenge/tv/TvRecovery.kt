package com.hightopchallenge.tv

// When the shell shows, keeps or clears "Can't connect." (docs/fire-tv-app-plan.md Phase CR1.7). No Android classes
// here, so every callback order is covered by plain JVM unit tests (app/src/test).

/**
 * The main-frame load in progress. A failure belongs to its load and lasts until the NEXT load starts: current WebViews
 * report a 5xx before `onPageStarted`, older ones after it, and `onPageFinished` always follows, so neither of those
 * two callbacks may clear it.
 */
class MainFrameLoad {
    private var failed = false
    private var started = false
    private var url: String? = null

    /** The shell starts a load (first page, retry, reload, change venue). */
    fun begin(url: String?) {
        this.url = url
        failed = false
        started = false
    }

    /** The page moves on by itself (redirect, link, `location.replace`, Back). */
    fun follow(url: String?) {
        this.url = url
        failed = false
    }

    fun onStarted(url: String?) {
        started = true
        if (!failed && url != null) this.url = url
    }

    fun onFailed() {
        failed = true
    }

    /** True when the page that just finished is really on screen. A load the shell replaced also "finishes". */
    fun finishedOk(): Boolean = started && !failed

    /**
     * Certificate errors don't say which frame they're for. Before the page has started nothing else can be loading;
     * after that, only the page's own URL counts (a subresource's error never covers the display).
     */
    fun ownsSslError(errorUrl: String?): Boolean = !started || url == null || errorUrl == url
}

/** A page that crashes its renderer every time must not restart for ever: 3 restarts in any 5 minutes, then wait. */
class RestartLimiter(
    private val maxRestarts: Int = MAX_RENDERER_RESTARTS,
    private val windowMs: Long = RENDERER_RESTART_WINDOW_MS,
) {
    private val restarts = ArrayDeque<Long>()

    /** 0 = restart now (and it is counted). Otherwise how long to wait before asking again. */
    fun requestRestart(nowMs: Long): Long {
        while (restarts.isNotEmpty() && nowMs - restarts.first() >= windowMs) restarts.removeFirst()
        if (restarts.size >= maxRestarts) return restarts.first() + windowMs - nowMs
        restarts.addLast(nowMs)
        return 0L
    }

    /** Someone pressed Retry: start counting again. */
    fun reset() = restarts.clear()
}

const val MAX_RENDERER_RESTARTS = 3
const val RENDERER_RESTART_WINDOW_MS = 5 * 60_000L
