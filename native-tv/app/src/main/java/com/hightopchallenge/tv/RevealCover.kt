package com.hightopchallenge.tv

import android.content.Context
import android.media.AudioAttributes
import android.media.SoundPool
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import android.provider.Settings
import android.util.Log
import android.view.KeyEvent
import kotlin.concurrent.thread

/**
 * The logo reveal over the WebView (docs/tv-logo-reveal-plan.md Phase 3): ties the rules ([RevealGate]) to the picture
 * ([RevealView]) and the chime. The activity reports what happens; the cover puts itself up and takes itself down, on
 * its own clock. Main thread only. [onChange]: "Can't connect." may show, or must hide.
 */
class RevealCover(private val view: RevealView, private val onChange: () -> Unit) {
    private val gate = RevealGate()
    private val handler = Handler(Looper.getMainLooper())
    private val chime = Chime(view.context)
    private val liftRunnable = Runnable { liftIfDue() }
    private val chimeRunnable = Runnable { if (audible) chime.ring() }

    /** Pictures decoded for an earlier appearance are dropped. */
    private var appearance = 0
    private var fadeMs = REVEAL_FADE_MS

    /** Only while the activity is resumed: no chime over another app. */
    var audible = false
        set(value) {
            field = value
            if (!value) chime.stop()
        }

    val isUp: Boolean get() = gate.phase == RevealGate.Phase.UP
    val isLifting: Boolean get() = gate.phase == RevealGate.Phase.LIFTING
    val covers: Boolean get() = gate.covers

    fun appear() {
        handler.removeCallbacksAndMessages(null)
        appearance += 1
        val mine = appearance
        log("up")
        gate.appear(SystemClock.uptimeMillis())
        view.showPlain()
        schedule()
        val still = animationsOff()
        fadeMs = if (still) REVEAL_STILL_FADE_MS else REVEAL_FADE_MS
        val resources = view.resources
        // While the main thread builds the WebView.
        thread(name = "reveal-art") {
            val art = RevealArt.decode(resources)
            handler.post { if (mine == appearance && isUp) play(art, still) }
        }
    }

    private fun play(art: RevealArt?, still: Boolean) {
        if (art == null) {
            gate.started(SystemClock.uptimeMillis(), 0)
            schedule()
            return
        }
        view.play(art, still) { startedAt ->
            log(if (still) "still logo" else "playing")
            gate.started(startedAt, if (still) REVEAL_STILL_MS else REVEAL_MIN_MS)
            if (!still) handler.postAtTime(chimeRunnable, startedAt + REVEAL_CHIME_AT_MS)
            schedule()
        }
    }

    /** The app left the screen: plain navy, so the old screen never flashes on return. */
    fun park() {
        log("parked")
        handler.removeCallbacksAndMessages(null)
        chime.stop()
        gate.park()
        view.showPlain()
    }

    fun pageLoading() = gate.pageLoading().also { schedule() }
    fun pageLeaving() = gate.pageLeaving().also { log("page leaving") }.also { schedule() }
    fun pageFinished() = gate.pageFinished(SystemClock.uptimeMillis()).also { schedule() }
    fun pageReady() = gate.pageReady().also { log("page ready") }.also { schedule() }
    fun offline(wanted: Boolean) = gate.offline(wanted).also { schedule() }
    fun rendererGone() = gate.rendererGone().also { schedule() }

    /** The remote. The volume buttons always do their own job. */
    fun onKey(event: KeyEvent): RevealKey {
        if (event.keyCode in VOLUME_KEYS) return RevealKey.PASS
        val result = gate.onKey(
            key = event.keyCode,
            down = event.action == KeyEvent.ACTION_DOWN,
            repeat = event.repeatCount > 0,
            canceled = event.isCanceled,
            isBack = event.keyCode == KeyEvent.KEYCODE_BACK,
        )
        if (result == RevealKey.END_REVEAL) schedule()
        return result
    }

    fun destroy() {
        handler.removeCallbacksAndMessages(null)
        appearance += 1
        view.stop()
        chime.release()
    }

    private fun schedule() {
        handler.removeCallbacks(liftRunnable)
        gate.liftAtMs()?.let { handler.postAtTime(liftRunnable, maxOf(it, SystemClock.uptimeMillis())) }
    }

    private fun liftIfDue() {
        if (!gate.lift(SystemClock.uptimeMillis())) return
        handler.removeCallbacks(chimeRunnable)
        log(if (gate.offline) "lifting to Can't connect" else "lifting")
        // "Can't connect." fades in over the frozen logo instead: the page behind it may be a browser error.
        if (gate.offline) view.stop() else view.fadeOut(fadeMs)
        // By the clock, not by the fade's last frame: a view that gets no frames still goes.
        handler.postDelayed({
            gate.gone()
            log("gone")
            view.hide()
            onChange()
        }, fadeMs + FADE_MARGIN_MS)
        onChange()
    }

    /** Debug builds only: `adb logcat -s HightopTV` tells the reveal's story with times. */
    private fun log(what: String) {
        if (BuildConfig.DEBUG) Log.d("HightopTV", "reveal $what")
    }

    private fun animationsOff(): Boolean =
        Settings.Global.getFloat(view.context.contentResolver, Settings.Global.ANIMATOR_DURATION_SCALE, 1f) == 0f

    /** Best-effort: not loaded in time, or no sound on the device, is silence. */
    private class Chime(context: Context) {
        private val pool = SoundPool.Builder()
            .setMaxStreams(1)
            .setAudioAttributes(
                AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_MEDIA)
                    .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                    .build(),
            )
            .build()
        private val sound = pool.load(context, R.raw.htc_reveal_chime_v1, 1)
        private var stream = 0

        fun ring() {
            stream = pool.play(sound, 1f, 1f, 1, 0, 1f)
        }

        fun stop() {
            if (stream != 0) pool.stop(stream)
            stream = 0
        }

        fun release() = pool.release()
    }

    private companion object {
        const val FADE_MARGIN_MS = 34L
        val VOLUME_KEYS = setOf(KeyEvent.KEYCODE_VOLUME_UP, KeyEvent.KEYCODE_VOLUME_DOWN, KeyEvent.KEYCODE_VOLUME_MUTE)
    }
}
