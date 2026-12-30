package com.hightopchallenge.tv

import android.content.SharedPreferences
import android.webkit.JavascriptInterface

/**
 * `window.HightopTV` (lib/tvApp.ts). Remembers the connected venue in the app's own storage, so the TV goes straight
 * to its display even if the WebView's localStorage is cleared. It holds a venue id only: no session, no secret
 * (plan D9). Also carries the page's "I'm on screen" signal, which lifts the logo reveal (docs/tv-logo-reveal-plan.md
 * L6). Called on a WebView background thread; SharedPreferences is thread-safe, [onScreenReady] must switch threads.
 */
class TvBridge(private val prefs: SharedPreferences, private val onScreenReady: () -> Unit) {
    @JavascriptInterface
    fun getVenueId(): String? = prefs.getString(KEY_VENUE_ID, null)?.takeIf { isStorableVenueId(it) }

    @JavascriptInterface
    fun setVenueId(venueId: String?) {
        val value = venueId?.trim()
        if (isStorableVenueId(value)) prefs.edit().putString(KEY_VENUE_ID, value).apply()
    }

    @JavascriptInterface
    fun clearVenueId() {
        prefs.edit().remove(KEY_VENUE_ID).apply()
    }

    @JavascriptInterface
    fun screenReady() = onScreenReady()

    companion object {
        const val PREFS_NAME = "hightop_tv"
        const val KEY_VENUE_ID = "venue_id"
    }
}
