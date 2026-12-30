package com.hightopchallenge.tv

import android.annotation.SuppressLint
import android.annotation.TargetApi
import android.app.Activity
import android.app.AlertDialog
import android.content.SharedPreferences
import android.graphics.Bitmap
import android.graphics.Color
import android.net.ConnectivityManager
import android.net.Network
import android.net.http.SslError
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import android.util.Log
import android.view.KeyEvent
import android.view.View
import android.view.ViewGroup
import android.view.WindowManager
import android.webkit.ConsoleMessage
import android.webkit.RenderProcessGoneDetail
import android.webkit.SslErrorHandler
import android.webkit.WebChromeClient
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Button
import java.io.ByteArrayInputStream

/**
 * Hightop Challenge TV (docs/fire-tv-app-plan.md Phase 4): one full-screen WebView on /tv-app. Every screen is a page
 * on the website (plan D5); this shell adds only what a browser tab can't do (plan D7):
 *  - the screen never sleeps (FLAG_KEEP_SCREEN_ON while visible),
 *  - a native "Can't connect." screen that retries by itself,
 *  - remote handling: Back and Menu go to the page first (window.HightopTvRemote, docs/tv-remote-control-plan.md D7);
 *    unhandled, Back leaves Try demo or the app and Menu offers Change venue and Reload,
 *  - the remembered venue in app storage (window.HightopTV, lib/tvApp.ts),
 *  - the logo reveal, every time the app appears, over the page while it loads (docs/tv-logo-reveal-plan.md).
 */
class MainActivity : Activity() {
    private lateinit var webView: WebView
    private lateinit var offline: View
    private lateinit var retryButton: Button
    private lateinit var prefs: SharedPreferences
    private lateinit var cover: RevealCover
    private var menu: AlertDialog? = null

    private val handler = Handler(Looper.getMainLooper())
    private val policy by lazy { TvUrlPolicy(BuildConfig.SITE_HOSTS.split(","), BuildConfig.DEV_ORIGIN) }
    private var connectivity: ConnectivityManager? = null
    private var networkCallback: ConnectivityManager.NetworkCallback? = null

    /** The page to load on the next retry: the one that failed, or the one on screen when the network dropped. */
    private var pendingUrl: String = BuildConfig.START_URL
    private val mainFrame = MainFrameLoad()
    private var retryAttempt = 0

    /** In the background nothing retries and nothing is scheduled; onResume picks up where things stand. */
    private var paused = false

    /** The renderer is gone and [webView] destroyed: never touch it again; only a restart of the activity helps. */
    private var webViewGone = false
    private var pausedAtMs = 0L

    /** "Can't connect." is due. It waits its turn while the logo reveal plays ([syncOffline]). */
    private var offlineWanted = false

    /** The logo reveal plays on the next onStart: always, except when this activity replaces one already on screen (L1). */
    private var revealOnStart = true
    private var skipRevealAfterRebuild = false

    /** The app came back and Android had thrown the page away: rebuilding it is part of opening, not a crash. */
    private var cameBackWithoutPage = false

    private val retryRunnable = Runnable { retryNow() }

    /** The open Back / Menu question to the page, and its timeout. */
    private val remoteQuestion = RemoteQuestion()
    private var remoteTimeout: Runnable? = null
    private val networkLostRunnable = Runnable { if (!hasNetwork()) connectionLost() }

    @SuppressLint("SetJavaScriptEnabled", "JavascriptInterface")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        setContentView(R.layout.activity_main)

        webView = findViewById(R.id.web)
        offline = findViewById(R.id.offline)
        retryButton = findViewById(R.id.retry)
        retryButton.setOnClickListener {
            retryAttempt = 0
            rendererRestarts.reset()
            retryNow()
        }
        prefs = getSharedPreferences(TvBridge.PREFS_NAME, MODE_PRIVATE)
        cover = RevealCover(findViewById(R.id.reveal), onChange = ::syncOffline)
        revealOnStart = savedInstanceState?.getBoolean(STATE_SKIP_REVEAL) != true

        WebView.setWebContentsDebuggingEnabled(BuildConfig.DEBUG)
        webView.setBackgroundColor(Color.parseColor(CANVAS))
        webView.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            // The display's own sounds play without a tap (docs/venue-display-hype-and-intro-stinger-plan.md).
            mediaPlaybackRequiresUserGesture = false
            allowFileAccess = false
            allowContentAccess = false
            mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
            setSupportMultipleWindows(false)
            javaScriptCanOpenWindowsAutomatically = false
            setGeolocationEnabled(false)
            // The TV screens are laid out for 1920×1080; a large system font size must not reflow them.
            textZoom = 100
            userAgentString = tvUserAgent(userAgentString, BuildConfig.VERSION_NAME)
        }
        // Posted from the bridge's thread. Until the new page has started, a "ready" is the previous page's.
        val bridge = TvBridge(prefs) { handler.post { if (mainFrame.finishedOk()) cover.pageReady() } }
        webView.addJavascriptInterface(bridge, TV_BRIDGE_NAME)
        webView.webViewClient = ShellClient()
        webView.webChromeClient = ShellChromeClient()

        if (savedInstanceState == null || webView.restoreState(savedInstanceState) == null) {
            load(savedInstanceState?.getString(STATE_RESTART_URL) ?: BuildConfig.START_URL)
        }
        webView.requestFocus()
        watchNetwork()
    }

    // ---- loading and the "Can't connect." screen ----

    private fun load(url: String) {
        // The app draws the logo reveal; the page never plays its own.
        val target = withIntroSkipped(url)
        pendingUrl = target
        handler.removeCallbacks(retryRunnable)
        mainFrame.begin(target)
        cover.pageLoading()
        webView.loadUrl(target)
    }

    private fun reload() {
        val url = webView.url
        // Through load(), so the page keeps `intro=skip`.
        if (url.isNullOrBlank()) {
            mainFrame.begin(url)
            cover.pageLoading()
            webView.reload()
        } else {
            load(url)
        }
    }

    private fun retryNow() {
        if (webViewGone) restartAfterCrash() else load(pendingUrl)
    }

    /** A new activity with a new WebView, at once or (after 3 crashes in 5 minutes) when the limit allows. */
    private fun restartAfterCrash() {
        handler.removeCallbacks(retryRunnable)
        if (paused) return
        val waitMs = rendererRestarts.requestRestart(SystemClock.elapsedRealtime())
        if (waitMs == 0L) {
            recreate()
        } else {
            Log.w(TAG, "Renderer keeps crashing; next restart in ${waitMs / 1000} s")
            handler.postDelayed(retryRunnable, waitMs)
            showOverlay()
        }
    }

    private fun connectionLost() {
        if (webViewGone || hasNetwork()) return
        mainFrame.onFailed()
        showOffline(webView.url)
    }

    private fun isOffline() = offlineWanted

    private fun showOffline(failedUrl: String?) {
        if (!failedUrl.isNullOrBlank() && !failedUrl.startsWith("about:")) pendingUrl = failedUrl
        handler.removeCallbacks(retryRunnable)
        if (!paused) {
            handler.postDelayed(retryRunnable, retryDelayMs(retryAttempt))
            retryAttempt += 1
        }
        showOverlay()
    }

    private fun showOverlay() {
        offlineWanted = true
        cover.offline(true)
        syncOffline()
        retryButton.requestFocus()
    }

    private fun hideOffline() {
        handler.removeCallbacks(retryRunnable)
        retryAttempt = 0
        if (isOffline()) {
            offlineWanted = false
            cover.offline(false)
            syncOffline()
            webView.requestFocus()
        }
    }

    /** "Can't connect." shows when it's due and the logo reveal has finished; it fades in as the reveal ends. */
    private fun syncOffline() {
        val show = isOffline() && !cover.covers
        if (show == (offline.visibility == View.VISIBLE)) return
        offline.animate().cancel()
        offline.alpha = 1f
        offline.visibility = if (show) View.VISIBLE else View.GONE
        if (!show) return
        retryButton.requestFocus()
        if (cover.isLifting) {
            offline.alpha = 0f
            offline.animate().alpha(1f).setDuration(REVEAL_FADE_MS)
        }
    }

    private fun hasNetwork(): Boolean = try {
        connectivity?.activeNetwork != null
    } catch (_: SecurityException) {
        true
    }

    private fun watchNetwork() {
        val manager = getSystemService(ConnectivityManager::class.java) ?: return
        connectivity = manager
        val callback = object : ConnectivityManager.NetworkCallback() {
            override fun onAvailable(network: Network) {
                handler.post {
                    handler.removeCallbacks(networkLostRunnable)
                    if (!paused && !webViewGone && isOffline()) {
                        retryAttempt = 0
                        retryNow()
                    }
                }
            }

            override fun onLost(network: Network) {
                handler.post {
                    handler.removeCallbacks(networkLostRunnable)
                    if (!paused) handler.postDelayed(networkLostRunnable, NETWORK_LOSS_GRACE_MS)
                }
            }
        }
        try {
            manager.registerDefaultNetworkCallback(callback)
            networkCallback = callback
        } catch (error: RuntimeException) {
            Log.w(TAG, "Network watch unavailable", error)
        }
    }

    private inner class ShellClient : WebViewClient() {
        override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
            val url = request.url.toString()
            val allowed = if (request.isForMainFrame) policy.allowsPage(url) else policy.allowsFrame(url)
            if (!allowed) Log.w(TAG, "Blocked navigation: $url")
            if (allowed && request.isForMainFrame) {
                mainFrame.follow(url)
                cover.pageLeaving()
            }
            return !allowed
        }

        // Runs on a background thread. Keeps other sites out of iframes; every other request loads as usual.
        override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse? {
            if (request.isForMainFrame || !isFrameDocumentRequest(request.requestHeaders.orEmpty())) return null
            val url = request.url.toString()
            if (policy.allowsFrame(url)) return null
            Log.w(TAG, "Blocked frame: $url")
            return WebResourceResponse("text/plain", "utf-8", 403, "Forbidden", emptyMap(), ByteArrayInputStream(ByteArray(0)))
        }

        override fun onPageStarted(view: WebView, url: String?, favicon: Bitmap?) {
            mainFrame.onStarted(url)
            // Also when the page moves on by itself: /tv-app opening the remembered venue's display.
            cover.pageLoading()
        }

        override fun onReceivedError(view: WebView, request: WebResourceRequest, error: WebResourceError) {
            if (!request.isForMainFrame) return
            mainFrame.onFailed()
            showOffline(request.url.toString())
        }

        override fun onReceivedHttpError(view: WebView, request: WebResourceRequest, response: WebResourceResponse) {
            if (!request.isForMainFrame || !isServerOutage(response.statusCode)) return
            mainFrame.onFailed()
            showOffline(request.url.toString())
        }

        @SuppressLint("WebViewClientOnReceivedSslError")
        override fun onReceivedSslError(view: WebView, handler: SslErrorHandler, error: SslError) {
            // Never proceed past a certificate error.
            handler.cancel()
            if (mainFrame.ownsSslError(error.url)) {
                mainFrame.onFailed()
                showOffline(error.url)
            }
        }

        override fun onPageFinished(view: WebView, url: String?) {
            if (mainFrame.finishedOk()) {
                hideOffline()
                cover.pageFinished()
            } else if (isOffline()) {
                retryButton.requestFocus()
            }
        }

        // A crashed or killed page renderer would otherwise take the app down with it; start over instead.
        // Android calls this on API 26+ only.
        @TargetApi(Build.VERSION_CODES.O)
        override fun onRenderProcessGone(view: WebView, detail: RenderProcessGoneDetail): Boolean {
            Log.w(TAG, "Renderer gone (crash=${detail.didCrash()}); restarting")
            (view.parent as? ViewGroup)?.removeView(view)
            view.destroy()
            webViewGone = true
            pendingUrl = BuildConfig.START_URL
            handler.removeCallbacks(networkLostRunnable)
            // Thrown away for memory just as the app came back is part of opening; anything else is a crash.
            if (!detail.didCrash() && cover.isUp) {
                cameBackWithoutPage = true
                cover.pageLoading()
            } else {
                cover.rendererGone()
            }
            restartAfterCrash()
            return true
        }
    }

    private class ShellChromeClient : WebChromeClient() {
        override fun onConsoleMessage(message: ConsoleMessage): Boolean {
            if (BuildConfig.DEBUG) Log.d(TAG, "console ${message.messageLevel()}: ${message.message()}")
            return BuildConfig.DEBUG
        }
    }

    // ---- remote buttons ----

    override fun dispatchKeyEvent(event: KeyEvent): Boolean {
        when (cover.onKey(event)) {
            RevealKey.PASS -> Unit
            RevealKey.SWALLOW, RevealKey.END_REVEAL -> return true
            RevealKey.LEAVE_APP -> {
                finish()
                return true
            }
        }
        when (event.keyCode) {
            KeyEvent.KEYCODE_MENU -> {
                if (event.action == KeyEvent.ACTION_UP && !event.isCanceled) remotePressed(RemoteButton.MENU)
                return true
            }
            KeyEvent.KEYCODE_BACK -> {
                if (event.action == KeyEvent.ACTION_UP && !event.isCanceled) remotePressed(RemoteButton.BACK)
                return true
            }
        }
        // A retry loading behind the overlay takes the focus; the remote must still press Retry.
        if (isOffline() && !retryButton.hasFocus()) retryButton.requestFocus()
        return super.dispatchKeyEvent(event)
    }

    /**
     * The page gets the first say (its menu closes on Back, opens on Menu). No hooks, `false`, an error or no answer
     * within [REMOTE_ANSWER_TIMEOUT_MS]: today's behaviour, so old and new site versions both work. The page is told the
     * deadline, so a page that gets the question late leaves the press to the shell rather than act as well (F1).
     */
    private fun remotePressed(button: RemoteButton) {
        val ownAction = {
            when (button) {
                RemoteButton.BACK -> handleBack()
                RemoteButton.MENU -> showMenu()
            }
        }
        if (!shouldAskPage(isOffline(), webViewGone)) {
            ownAction()
            return
        }
        val id = remoteQuestion.ask() ?: return
        val timeout = Runnable {
            if (remoteQuestion.settle(id)) {
                remoteTimeout = null
                Log.w(TAG, "No answer from the page for ${button.hook}; using the shell's own")
                ownAction()
            }
        }
        remoteTimeout = timeout
        handler.postDelayed(timeout, REMOTE_ANSWER_TIMEOUT_MS)
        webView.evaluateJavascript(remoteAskScript(button, System.currentTimeMillis() + REMOTE_ANSWER_TIMEOUT_MS)) { result ->
            if (!remoteQuestion.settle(id)) return@evaluateJavascript
            handler.removeCallbacks(timeout)
            remoteTimeout = null
            if (BuildConfig.DEBUG) Log.d(TAG, "Page answered ${button.hook}: $result")
            if (!pageHandledRemote(result)) ownAction()
        }
    }

    private fun cancelRemoteQuestion() {
        remoteQuestion.cancel()
        remoteTimeout?.let { handler.removeCallbacks(it) }
        remoteTimeout = null
    }

    private fun handleBack() {
        if (isOffline() || webViewGone) {
            finish()
            return
        }
        if (BuildConfig.DEBUG) Log.d(TAG, "Back on ${webView.url} (canGoBack=${webView.canGoBack()})")
        when (backActionFor(webView.url)) {
            BackAction.GO_BACK -> if (webView.canGoBack()) {
                mainFrame.follow(null)
                webView.goBack()
            } else {
                load(BuildConfig.START_URL)
            }
            BackAction.EXIT -> finish()
        }
    }

    private fun showMenu() {
        val items = arrayOf(getString(R.string.menu_change_venue), getString(R.string.menu_reload))
        val dialog = AlertDialog.Builder(this, android.R.style.Theme_DeviceDefault_Dialog_Alert)
            .setItems(items) { _, which ->
                when (which) {
                    0 -> changeVenue()
                    1 -> reloadPage()
                }
            }
            .show()
        menu = dialog
        dialog.listView?.apply {
            // Highlight "Change venue" at once: the remote needs a visible focus before the first press.
            setSelection(0)
            requestFocus()
        }
    }

    private fun changeVenue() {
        // The app's copy first; `?change=1` makes the page forget its localStorage copy too.
        prefs.edit().remove(TvBridge.KEY_VENUE_ID).apply()
        retryAttempt = 0
        pendingUrl = changeVenueUrl(BuildConfig.START_URL)
        rendererRestarts.reset()
        retryNow()
    }

    private fun reloadPage() {
        retryAttempt = 0
        rendererRestarts.reset()
        if (webViewGone || isOffline() || webView.url.isNullOrBlank()) retryNow() else reload()
    }

    // ---- lifecycle ----

    // The app appears: a launch, back from Home, or the stick waking up. Never a dialog closing (that's onResume only).
    override fun onStart() {
        super.onStart()
        cameBackWithoutPage = webViewGone
        if (revealOnStart) cover.appear()
        revealOnStart = true
        syncOffline()
    }

    override fun onStop() {
        // A menu left open would sit on top of the reveal when the app comes back.
        menu?.dismiss()
        menu = null
        cover.park()
        syncOffline()
        super.onStop()
    }

    override fun onResume() {
        super.onResume()
        paused = false
        cover.audible = true
        if (webViewGone) {
            // Posted: recreate() from inside onResume would run while this activity is still resuming.
            handler.post(retryRunnable)
            return
        }
        webView.onResume()
        webView.resumeTimers()
        if (isOffline()) {
            retryAttempt = 0
            retryNow()
        } else {
            if (isStaleAfterBackground(pausedAtMs, SystemClock.elapsedRealtime())) reload()
            if (!hasNetwork()) handler.postDelayed(networkLostRunnable, NETWORK_LOSS_GRACE_MS)
        }
        pausedAtMs = 0L
    }

    override fun onPause() {
        // Stops the page's polling while the app is in the background: a TV on the Home screen costs nothing.
        paused = true
        cover.audible = false
        // Android is replacing this activity while it's on screen: a crash restart, or a display change.
        if (isChangingConfigurations) skipRevealAfterRebuild = !playsAfterRebuild(cameBackWithoutPage, cover.isUp)
        handler.removeCallbacks(retryRunnable)
        handler.removeCallbacks(networkLostRunnable)
        cancelRemoteQuestion()
        if (!webViewGone) {
            webView.onPause()
            webView.pauseTimers()
        }
        pausedAtMs = SystemClock.elapsedRealtime()
        super.onPause()
    }

    override fun onSaveInstanceState(outState: Bundle) {
        super.onSaveInstanceState(outState)
        outState.putBoolean(STATE_SKIP_REVEAL, skipRevealAfterRebuild)
        if (webViewGone) outState.putString(STATE_RESTART_URL, pendingUrl) else webView.saveState(outState)
    }

    override fun onDestroy() {
        handler.removeCallbacksAndMessages(null)
        cover.destroy()
        networkCallback?.let { callback ->
            try {
                connectivity?.unregisterNetworkCallback(callback)
            } catch (_: RuntimeException) {
                // Already unregistered.
            }
        }
        networkCallback = null
        if (::webView.isInitialized && webView.parent != null) {
            (webView.parent as? ViewGroup)?.removeView(webView)
            webView.destroy()
        }
        super.onDestroy()
    }

    private companion object {
        const val TAG = "HightopTV"
        const val CANVAS = "#020617"
        const val STATE_RESTART_URL = "restart_url"
        const val STATE_SKIP_REVEAL = "skip_reveal"

        /** Outlives the activity: a restart makes a new one. */
        val rendererRestarts = RestartLimiter()
    }
}
