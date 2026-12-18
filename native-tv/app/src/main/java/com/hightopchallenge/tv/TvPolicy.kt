package com.hightopchallenge.tv

import java.net.URI
import java.net.URLDecoder

// Pure rules for the TV shell (docs/fire-tv-app-plan.md Phase 4). No Android classes here, so every rule is covered
// by plain JVM unit tests (app/src/test).

/** The user-agent token lib/tvApp.ts reads. Never the phone app's token: proxy.ts would swap the display out. */
const val TV_UA_TOKEN = "HightopChallengeTV/"

/** Name of the JS bridge on `window` (lib/tvApp.ts `readBridge`). */
const val TV_BRIDGE_NAME = "HightopTV"

/** WebView default UA + ` HightopChallengeTV/<version>`, with any earlier TV token removed first. */
fun tvUserAgent(defaultUserAgent: String, versionName: String): String {
    val base = defaultUserAgent.replace(Regex("""\s*HightopChallengeTV/\S*"""), "").trim()
    return "$base $TV_UA_TOKEN$versionName".trim()
}

/** Paths a TV must never open: a TV sits in a public room and never holds a partner or admin session (plan D9). */
private val BLOCKED_PATH_PREFIXES = listOf("/owner", "/admin")

/**
 * The path as a lenient server might read it, for the block list only: decoded (also twice-encoded), lower case, no
 * `;params`, no repeated slashes, no dot segments.
 */
internal fun normalizedPath(rawPath: String): String {
    var path = rawPath
    for (round in 1..3) {
        val decoded = try {
            URLDecoder.decode(path.replace("+", "%2B"), "UTF-8")
        } catch (_: IllegalArgumentException) {
            break
        }
        if (decoded == path) break
        path = decoded
    }
    val segments = ArrayList<String>()
    for (raw in path.replace('\\', '/').split('/')) {
        when (val segment = raw.substringBefore(';')) {
            "", "." -> Unit
            ".." -> segments.removeLastOrNull()
            else -> segments.add(segment.lowercase())
        }
    }
    return "/" + segments.joinToString("/")
}

private fun matchesPrefix(path: String, prefix: String) = path == prefix || path.startsWith("$prefix/")

/**
 * Which pages may load in the WebView. Only https pages on the site's own hosts; everything else is blocked and
 * never handed to another app (a TV has no browser to open it in).
 *
 * `devOrigin` is a debug build's `-PtvStartUrl` (e.g. http://10.0.2.2:3117/tv-app): its exact scheme, host and port
 * are allowed too. Release builds pass "".
 */
class TvUrlPolicy(siteHosts: Collection<String>, devOrigin: String = "") {
    private val hosts = siteHosts.map { it.trim().lowercase() }.filter { it.isNotEmpty() }.toSet()
    private val dev: Origin? = parse(devOrigin)?.let { Origin.of(it) }

    /** A top-level navigation (link, redirect, `location.replace`). */
    fun allowsPage(url: String): Boolean {
        val uri = parse(url) ?: return false
        if (uri.rawUserInfo != null) return false
        val path = normalizedPath(uri.rawPath.orEmpty())
        if (BLOCKED_PATH_PREFIXES.any { matchesPrefix(path, it) }) return false
        if (dev != null && Origin.of(uri) == dev) return true
        val scheme = uri.scheme?.lowercase() ?: return false
        val host = uri.host?.lowercase() ?: return false
        return scheme == "https" && host in hosts && (uri.port == -1 || uri.port == 443)
    }

    /** An iframe: our own pages only, because the bridge (`window.HightopTV`) is injected into every frame. */
    fun allowsFrame(url: String): Boolean {
        val uri = parse(url) ?: return false
        if (uri.scheme.equals("about", ignoreCase = true)) return uri.schemeSpecificPart == "blank"
        return allowsPage(url)
    }

    private data class Origin(val scheme: String, val host: String, val port: Int) {
        companion object {
            fun of(uri: URI): Origin? {
                val scheme = uri.scheme?.lowercase() ?: return null
                val host = uri.host?.lowercase() ?: return null
                val port = when {
                    uri.port != -1 -> uri.port
                    scheme == "https" -> 443
                    scheme == "http" -> 80
                    else -> -1
                }
                return Origin(scheme, host, port)
            }
        }
    }

    private companion object {
        fun parse(url: String): URI? = try {
            if (url.isBlank()) null else URI(url.trim())
        } catch (_: Exception) {
            null
        }
    }
}

/**
 * Whether a subframe/subresource request is for an iframe's document. WebView asks `shouldOverrideUrlLoading` about
 * iframes only for non-http URLs, so http(s) iframes are recognized by what Chromium sends with a navigation.
 */
fun isFrameDocumentRequest(headers: Map<String, String>): Boolean = headers.any { (name, value) ->
    when (name.lowercase()) {
        "upgrade-insecure-requests" -> value.trim() == "1"
        "sec-fetch-dest" -> value.trim().lowercase() in setOf("iframe", "frame", "fencedframe")
        "accept" -> value.trim().lowercase().startsWith("text/html")
        else -> false
    }
}

enum class BackAction { GO_BACK, EXIT }

/**
 * The remote's Back button. Inside a /tv-app sub-page (Try demo) it goes back; on the Connect screen and on the
 * display it leaves the app. Android never delivers Back to the page itself.
 */
fun backActionFor(url: String?): BackAction {
    val path = try {
        URI(url.orEmpty().trim()).rawPath.orEmpty()
    } catch (_: Exception) {
        ""
    }
    return if (path.startsWith("/tv-app/")) BackAction.GO_BACK else BackAction.EXIT
}

// ---- Back and ☰: the page first (docs/tv-remote-control-plan.md D7) ----

/** The page's hooks, `window.HightopTvRemote` (lib/tvApp.ts `registerTvRemote`). */
const val TV_REMOTE_NAME = "HightopTvRemote"

/**
 * A hung page can't trap the remote: after this long without an answer the shell does its own thing. Long enough that
 * a merely slow page still gets its say (Phase 9.4).
 */
const val REMOTE_ANSWER_TIMEOUT_MS = 1000L

enum class RemoteButton(val hook: String) { BACK("back"), MENU("menu") }

/**
 * Asks the page whether it handled the press. Evaluates to `true` only then; never throws inside the page.
 * [deadlineMs] is the epoch ms at which the shell stops waiting: a page that runs the question too late answers `false`
 * without acting, so one press never does two things (lib/tvApp.ts `registerTvRemote`, Phase 9.4).
 */
fun remoteAskScript(button: RemoteButton, deadlineMs: Long): String =
    "(function(){try{var r=window.$TV_REMOTE_NAME;" +
        "return !!(r&&typeof r.${button.hook}===\"function\"&&r.${button.hook}($deadlineMs)===true);" +
        "}catch(e){return false;}})()"

/** `evaluateJavascript`'s JSON result: only a literal `true` means the page handled it. */
fun pageHandledRemote(result: String?): Boolean = result?.trim() == "true"

/** "Can't connect." and a gone renderer keep today's behaviour without asking (there is no page to ask). */
fun shouldAskPage(offlineShown: Boolean, webViewGone: Boolean): Boolean = !offlineShown && !webViewGone

/**
 * One question at a time, settled once: by the page's answer or by the timeout, whichever comes first. A press while a
 * question is open is dropped (it lasts at most [REMOTE_ANSWER_TIMEOUT_MS]).
 */
class RemoteQuestion {
    private var lastId = 0
    private var openId: Int? = null

    /** A new question's id, or null while one is open. */
    fun ask(): Int? {
        if (openId != null) return null
        lastId += 1
        openId = lastId
        return lastId
    }

    /** True for the first settle of the open question; false for a late or stale one. */
    fun settle(id: Int): Boolean {
        if (openId != id) return false
        openId = null
        return true
    }

    /** The app left the screen: nothing pending may act later. */
    fun cancel() {
        openId = null
    }
}

/** The Connect screen with "forget the remembered venue" (TvConnectScreen reads `?change=1`). */
fun changeVenueUrl(startUrl: String): String {
    val base = startUrl.substringBefore('#').substringBefore('?')
    return "$base?change=1"
}

/**
 * The same page without the intro (docs/tv-app-smoothness-plan.md D4): the intro plays only when the app is opened,
 * not after Reload, a venue change, a crash restart or a "Can't connect." retry. `/tv-app` forwards `intro` to the
 * display. A URL that already says what it wants for `intro` is left alone.
 */
fun withIntroSkipped(url: String): String {
    val hashAt = url.indexOf('#')
    val base = if (hashAt >= 0) url.substring(0, hashAt) else url
    val fragment = if (hashAt >= 0) url.substring(hashAt) else ""
    val query = base.substringAfter('?', "")
    if (query.split('&').any { it.startsWith("intro=") }) return url
    return "$base${if (base.contains('?')) "&" else "?"}intro=skip$fragment"
}

/**
 * A venue id the bridge will store. `venues.id` is text; real ids are uuids or short slugs. Anything else is
 * refused, and the page still remembers the venue in its own localStorage.
 */
fun isStorableVenueId(value: String?): Boolean =
    value != null && value.length in 1..100 && value.all { it.isLetterOrDigit() && it.code < 128 || it == '-' || it == '_' }

/** Retry delays for the "Can't connect." screen: 2, 4, 8, 16, then 30 s for every later try. */
fun retryDelayMs(attempt: Int): Long {
    val safe = attempt.coerceIn(0, 10)
    return minOf(2_000L shl safe, MAX_RETRY_DELAY_MS)
}

const val MAX_RETRY_DELAY_MS = 30_000L

/** After this long in the background (Home, sleep, HDMI off) the page reloads on return: its code may be old. */
const val STALE_AFTER_BACKGROUND_MS = 5 * 60_000L

/** Wi-Fi blips shorter than this don't cover the display with "Can't connect.". */
const val NETWORK_LOSS_GRACE_MS = 10_000L

fun isStaleAfterBackground(pausedAtMs: Long, nowMs: Long): Boolean =
    pausedAtMs > 0 && nowMs - pausedAtMs >= STALE_AFTER_BACKGROUND_MS

/** A main-frame HTTP status that means "the site is down", not "this page doesn't exist". */
fun isServerOutage(statusCode: Int): Boolean = statusCode >= 500
