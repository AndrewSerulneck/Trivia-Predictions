package com.hightopchallenge.tv

import android.content.Context
import android.content.res.Resources
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.BitmapShader
import android.graphics.Canvas
import android.graphics.Matrix
import android.graphics.Paint
import android.graphics.RectF
import android.graphics.Shader
import android.util.AttributeSet
import android.view.View
import android.view.animation.AnimationUtils
import kotlin.math.abs
import kotlin.math.min

/** The reveal's four pictures, copies of the website's public/brand/web/htc-reveal-*-v1.webp. */
class RevealArt private constructor(val logo: Bitmap, val bright: Bitmap, val glow: Bitmap, val glint: Bitmap) {
    companion object {
        /** Off the main thread. Null if a picture can't be decoded (out of memory): the cover then stays plain navy. */
        fun decode(resources: Resources): RevealArt? = try {
            fun picture(id: Int) = requireNotNull(BitmapFactory.decodeResource(resources, id))
            RevealArt(
                logo = picture(R.drawable.htc_reveal_logo_v1),
                bright = picture(R.drawable.htc_reveal_bright_v1),
                glow = picture(R.drawable.htc_reveal_glow_v1),
                glint = picture(R.drawable.htc_reveal_glint_v1),
            )
        } catch (_: OutOfMemoryError) {
            null
        } catch (_: RuntimeException) {
            null
        }
    }
}

/**
 * Draws the logo reveal: one opaque navy view over the WebView, four pictures moved by a clock (RevealTimeline.kt).
 * A clock and not Android animators, because "animations off" on the device makes those finish at once. It only draws:
 * [RevealCover] decides when it starts and when it goes.
 */
class RevealView @JvmOverloads constructor(context: Context, attrs: AttributeSet? = null) : View(context, attrs) {
    private val frame = RevealFrame()
    private val picturePaint = Paint(Paint.FILTER_BITMAP_FLAG)
    private val lightPaint = Paint(Paint.FILTER_BITMAP_FLAG or Paint.ANTI_ALIAS_FLAG)
    private val lightMatrix = Matrix()
    private val target = RectF()

    private var art: RevealArt? = null
    private var light: BitmapShader? = null

    /** What the next animation frame does; null when nothing moves. */
    private var step: ((Long) -> Unit)? = null
    private val tick = Runnable {
        val now = AnimationUtils.currentAnimationTimeMillis()
        step?.invoke(now)
        if (step != null) nextFrame()
    }

    init {
        setBackgroundColor(context.getColor(R.color.canvas))
    }

    /** Plain navy, at once. */
    fun showPlain() {
        clear()
        visibility = VISIBLE
    }

    /**
     * Shows the reveal, or the finished logo if [still]. The clock starts one frame after the first one is drawn, so
     * building the WebView can't eat the opening. [onFirstMovement] gets that moment (uptime ms).
     */
    fun play(art: RevealArt, still: Boolean, onFirstMovement: (Long) -> Unit) {
        this.art = art
        light = BitmapShader(art.bright, Shader.TileMode.CLAMP, Shader.TileMode.CLAMP)
        // Uploads the pictures to the GPU now rather than in the frame that first needs each one.
        for (picture in listOf(art.logo, art.bright, art.glow, art.glint)) picture.prepareToDraw()
        if (still) frame.still() else frame.moveTo(0)
        invalidate()
        var drawn = false
        var startedAt = 0L
        everyFrame { now ->
            when {
                !drawn -> drawn = true
                startedAt == 0L -> {
                    startedAt = now
                    if (still) stop()
                    onFirstMovement(now)
                }
                else -> {
                    frame.moveTo(now - startedAt)
                    invalidate()
                }
            }
        }
    }

    /** Fades to the screen underneath from the picture as it stands: a layer, so the GPU redraws nothing. */
    fun fadeOut(durationMs: Long) {
        setLayerType(LAYER_TYPE_HARDWARE, null)
        var startedAt = 0L
        everyFrame { now ->
            if (startedAt == 0L) startedAt = now
            alpha = 1 - ((now - startedAt).toFloat() / durationMs).coerceIn(0f, 1f)
        }
    }

    /** Freezes the picture. */
    fun stop() {
        step = null
        removeCallbacks(tick)
    }

    /** Off the screen, and its pictures out of memory: the display runs for hours. */
    fun hide() {
        clear()
        visibility = GONE
    }

    private fun clear() {
        stop()
        art = null
        light = null
        lightPaint.shader = null
        alpha = 1f
        setLayerType(LAYER_TYPE_NONE, null)
        invalidate()
    }

    private fun everyFrame(onFrame: (Long) -> Unit) {
        step = onFrame
        nextFrame()
    }

    private fun nextFrame() {
        removeCallbacks(tick)
        postOnAnimation(tick)
    }

    override fun onDraw(canvas: Canvas) {
        val art = art ?: return
        val stage = min(width, height) / REVEAL_STAGE_HEIGHT
        canvas.save()
        canvas.translate(width / 2f, height / 2f)
        canvas.scale(stage, stage)
        drawPicture(canvas, art.glow, RevealLayer.GLOW, frame[RevealLayer.GLOW].opacity)

        // The logo's scale and opacity carry the light and the glint.
        val logo = frame[RevealLayer.LOGO]
        canvas.scale(logo.scale, logo.scale)
        drawPicture(canvas, art.logo, RevealLayer.LOGO, logo.opacity)
        drawLight(canvas, art.bright, logo.opacity)
        val glint = frame[RevealLayer.GLINT]
        canvas.translate(RevealLayer.GLINT.box.x, RevealLayer.GLINT.box.y)
        canvas.rotate(glint.rotate)
        canvas.scale(glint.scale, glint.scale)
        drawPicture(canvas, art.glint, RevealLayer.GLINT, logo.opacity * glint.opacity)
        canvas.restore()
    }

    /**
     * The band of light: a tilted window sliding over the brighter logo. Drawn as one rectangle filled with that
     * picture, which has smooth edges and needs no clipping. The window moves then turns; the picture inside undoes the
     * turn before its own move, so it stays exactly on the logo.
     */
    private fun drawLight(canvas: Canvas, bright: Bitmap, opacity: Float) {
        val band = frame[RevealLayer.BAND]
        if (abs(band.x) >= LIGHT_OFF_LOGO) return
        val inside = frame[RevealLayer.BRIGHT]
        val window = RevealLayer.BAND.box
        val picture = RevealLayer.BRIGHT.box
        lightMatrix.setRotate(inside.rotate)
        lightMatrix.preTranslate(inside.x - picture.width / 2, -picture.height / 2)
        lightMatrix.preScale(picture.width / bright.width, picture.height / bright.height)
        light?.setLocalMatrix(lightMatrix)
        lightPaint.shader = light
        lightPaint.alpha = alphaOf(opacity)
        canvas.save()
        canvas.translate(band.x, 0f)
        canvas.rotate(band.rotate)
        canvas.drawRect(-window.width / 2, -window.height / 2, window.width / 2, window.height / 2, lightPaint)
        canvas.restore()
    }

    private fun drawPicture(canvas: Canvas, picture: Bitmap, layer: RevealLayer, opacity: Float) {
        val alpha = alphaOf(opacity)
        if (alpha == 0) return
        picturePaint.alpha = alpha
        target.set(-layer.box.width / 2, -layer.box.height / 2, layer.box.width / 2, layer.box.height / 2)
        canvas.drawBitmap(picture, null, target, picturePaint)
    }

    private fun alphaOf(opacity: Float) = (opacity * 255 + 0.5f).toInt().coerceIn(0, 255)

    private companion object {
        /** The light starts and ends clear of the logo; there it has nothing to draw. */
        const val LIGHT_OFF_LOGO = 640f
    }
}
