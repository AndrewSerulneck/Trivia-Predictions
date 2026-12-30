package com.hightopchallenge.tv

import kotlin.math.PI
import kotlin.math.abs
import kotlin.math.cos

// The logo reveal's timeline, "Spotlight" (docs/tv-logo-reveal-plan.md L8, L10). The same numbers as the website's
// components/venue-screen/logoRevealTimeline.ts; tests/tv-app-contract.test.ts fails if either side drifts. No Android
// classes here, so it's covered by plain JVM unit tests (app/src/test).

/** The reveal itself, from the first movement. The cover never lifts before this. */
const val REVEAL_MIN_MS = 2500L

/** The cover's fade to the screen underneath. */
const val REVEAL_FADE_MS = 350L

/** The chime rings as the star glints. */
const val REVEAL_CHIME_AT_MS = 1680L

/** The cover lifts this long after the page finished loading, if the page never says it's ready (L7). */
const val REVEAL_PAGE_GRACE_MS = 4000L

/** The cover lifts by now whatever happens (L7). */
const val REVEAL_MAX_MS = 15000L

/** While the finished logo waits for the page, the glow breathes between 1 and this (L6). */
const val REVEAL_HOLD_GLOW_LOW = 0.45f
const val REVEAL_HOLD_GLOW_PERIOD_MS = 2600L

/** Animations turned off on the device: the still logo shows this long, then the cover fades. */
const val REVEAL_STILL_MS = 1200L
const val REVEAL_STILL_FADE_MS = 400L

const val REVEAL_STAGE_HEIGHT = 1080f

/** Size on the 1920×1080 stage, and the offset of its centre from its parent's centre. */
class RevealBox(val width: Float, val height: Float, val x: Float, val y: Float)

/** Nesting: glow | logo > (logo picture, band > bright, glint). */
enum class RevealLayer(val box: RevealBox) {
    GLOW(RevealBox(1500f, 1500f, 0f, 0f)),
    LOGO(RevealBox(760f, 760f, 0f, 0f)),
    BAND(RevealBox(200f, 1300f, 0f, 0f)),
    BRIGHT(RevealBox(760f, 760f, 0f, 0f)),
    GLINT(RevealBox(280f, 280f, 11f, -265f)),
}

/** `at` is 0–1 of the track's eased progress; `x` is stage pixels, `rotate` degrees. */
class RevealStop(
    val at: Float,
    val opacity: Float? = null,
    val scale: Float? = null,
    val x: Float? = null,
    val rotate: Float? = null,
)

/** CSS `cubic-bezier(x1, y1, x2, y2)`. */
class RevealEasing(private val x1: Float, private val y1: Float, private val x2: Float, private val y2: Float) {
    fun ease(progress: Float): Float {
        if (progress <= 0f) return 0f
        if (progress >= 1f) return 1f
        // x(s) only ever rises, so halving always converges; 20 rounds is far below one pixel of movement.
        var low = 0f
        var high = 1f
        var s = progress
        for (round in 1..20) {
            val error = curve(s, x1, x2) - progress
            if (abs(error) < 1e-5f) break
            if (error > 0) high = s else low = s
            s = (low + high) / 2
        }
        return curve(s, y1, y2)
    }

    private fun curve(s: Float, a: Float, b: Float): Float {
        val r = 1 - s
        return 3 * r * r * s * a + 3 * r * s * s * b + s * s * s
    }
}

/** The easing covers the whole track; the stops between are linear. */
class RevealTrack(
    val layer: RevealLayer,
    val startMs: Long,
    val endMs: Long,
    val easing: RevealEasing,
    val stops: List<RevealStop>,
)

val REVEAL_TRACKS: List<RevealTrack> = listOf(
    RevealTrack(
        RevealLayer.GLOW, 0, 700, RevealEasing(0f, 0f, 0.58f, 1f),
        listOf(RevealStop(0f, opacity = 0f), RevealStop(1f, opacity = 1f)),
    ),
    RevealTrack(
        RevealLayer.LOGO, 150, 850, RevealEasing(0f, 0f, 0.58f, 1f),
        listOf(RevealStop(0f, opacity = 0f), RevealStop(1f, opacity = 1f)),
    ),
    RevealTrack(
        RevealLayer.LOGO, 150, 1400, RevealEasing(0.16f, 0.8f, 0.3f, 1f),
        listOf(RevealStop(0f, scale = 0.94f), RevealStop(1f, scale = 1f)),
    ),
    // The window slides across while the bright logo inside slides back by the same amount, so the logo stays put.
    RevealTrack(
        RevealLayer.BAND, 950, 1650, RevealEasing(0.4f, 0f, 0.2f, 1f),
        listOf(RevealStop(0f, x = -640f, rotate = 18f), RevealStop(1f, x = 640f, rotate = 18f)),
    ),
    RevealTrack(
        RevealLayer.BRIGHT, 950, 1650, RevealEasing(0.4f, 0f, 0.2f, 1f),
        listOf(RevealStop(0f, x = 640f, rotate = -18f), RevealStop(1f, x = -640f, rotate = -18f)),
    ),
    RevealTrack(
        RevealLayer.GLINT, 1500, 2150, RevealEasing(0.42f, 0f, 0.58f, 1f),
        listOf(
            RevealStop(0f, opacity = 0f, scale = 0.1f, rotate = -25f),
            RevealStop(0.35f, opacity = 1f, scale = 1f, rotate = 5f),
            RevealStop(1f, opacity = 0f, scale = 0.1f, rotate = 35f),
        ),
    ),
)

/** Where every layer is at one moment. One object, reused for every frame. */
class RevealFrame {
    class Layer {
        var opacity = 1f
        var scale = 1f
        var x = 0f
        var rotate = 0f
    }

    private val layers = Array(RevealLayer.entries.size) { Layer() }

    operator fun get(layer: RevealLayer): Layer = layers[layer.ordinal]

    /** [elapsedMs] since the first movement. Before a track starts it sits at its first stop, after it at its last. */
    fun moveTo(elapsedMs: Long) {
        for (track in REVEAL_TRACKS) {
            val linear = (elapsedMs - track.startMs).toFloat() / (track.endMs - track.startMs)
            val eased = track.easing.ease(linear)
            var next = 1
            while (next < track.stops.lastIndex && eased > track.stops[next].at) next += 1
            val from = track.stops[next - 1]
            val to = track.stops[next]
            val part = ((eased - from.at) / (to.at - from.at)).coerceIn(0f, 1f)
            val layer = this[track.layer]
            layer.opacity = between(from.opacity, to.opacity, part) ?: layer.opacity
            layer.scale = between(from.scale, to.scale, part) ?: layer.scale
            layer.x = between(from.x, to.x, part) ?: layer.x
            layer.rotate = between(from.rotate, to.rotate, part) ?: layer.rotate
        }
        if (elapsedMs > REVEAL_MIN_MS) this[RevealLayer.GLOW].opacity = holdGlow(elapsedMs - REVEAL_MIN_MS)
    }

    /** The finished logo on plain navy, for a device with animations turned off. */
    fun still() {
        moveTo(REVEAL_MIN_MS)
        this[RevealLayer.GLOW].opacity = 0f
    }

    private fun between(from: Float?, to: Float?, part: Float): Float? =
        if (from == null || to == null) null else from + (to - from) * part
}

/** The slow breathing glow: 1 → low → 1 every period. */
internal fun holdGlow(waitedMs: Long): Float {
    val turn = waitedMs % REVEAL_HOLD_GLOW_PERIOD_MS / REVEAL_HOLD_GLOW_PERIOD_MS.toFloat()
    return 1 - (1 - REVEAL_HOLD_GLOW_LOW) * (1 - cos(2 * PI.toFloat() * turn)) / 2
}
