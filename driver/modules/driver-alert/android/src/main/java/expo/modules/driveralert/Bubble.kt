package expo.modules.driveralert

import android.animation.ValueAnimator
import android.annotation.SuppressLint
import android.content.Context
import android.graphics.Color
import android.graphics.PixelFormat
import android.graphics.drawable.GradientDrawable
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.provider.Settings
import android.view.Gravity
import android.view.MotionEvent
import android.view.View
import android.view.ViewConfiguration
import android.view.ViewOutlineProvider
import android.view.WindowManager
import android.view.animation.DecelerateInterpolator
import android.widget.ImageView
import kotlin.math.abs

// Floating app-icon bubble shown over other apps while the rider is online and the app is in the
// background (like Zomato/Swiggy rider apps). Drag to move, it snaps to the nearest edge; tap opens the app.
// It is a plain overlay window: the location foreground service keeps the process alive.
object Bubble {
  private var view: View? = null
  private val main = Handler(Looper.getMainLooper())

  private fun dp(ctx: Context, v: Int) = (v * ctx.resources.displayMetrics.density).toInt()

  fun show(ctx: Context) {
    main.post { showNow(ctx) }
  }

  @SuppressLint("ClickableViewAccessibility")
  private fun showNow(ctx: Context) {
    if (view != null || !Settings.canDrawOverlays(ctx)) return
    val wm = ctx.getSystemService(Context.WINDOW_SERVICE) as WindowManager
    val size = dp(ctx, 58)
    val screenW = ctx.resources.displayMetrics.widthPixels
    val screenH = ctx.resources.displayMetrics.heightPixels
    val icon = ImageView(ctx).apply {
      setImageDrawable(ctx.packageManager.getApplicationIcon(ctx.packageName))
      background = GradientDrawable().apply {
        shape = GradientDrawable.OVAL
        setColor(Color.WHITE)
        setStroke(dp(ctx, 3), Color.parseColor("#1F5A2E"))
      }
      val pad = dp(ctx, 5)
      setPadding(pad, pad, pad, pad)
      outlineProvider = ViewOutlineProvider.BACKGROUND
      clipToOutline = true
      elevation = dp(ctx, 8).toFloat()
      contentDescription = "Open rider app"
    }
    @Suppress("DEPRECATION")
    val type = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY else WindowManager.LayoutParams.TYPE_PHONE
    val lp = WindowManager.LayoutParams(
      size, size, type,
      WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS,
      PixelFormat.TRANSLUCENT,
    ).apply {
      gravity = Gravity.TOP or Gravity.START
      x = screenW - size - dp(ctx, 6)
      y = screenH / 3
    }
    val slop = ViewConfiguration.get(ctx).scaledTouchSlop
    var downX = 0f; var downY = 0f; var startX = 0; var startY = 0; var dragging = false
    icon.setOnTouchListener { v, e ->
      when (e.action) {
        MotionEvent.ACTION_DOWN -> {
          downX = e.rawX; downY = e.rawY; startX = lp.x; startY = lp.y; dragging = false
          v.animate().scaleX(0.9f).scaleY(0.9f).setDuration(90).start()
        }
        MotionEvent.ACTION_MOVE -> {
          val dx = e.rawX - downX; val dy = e.rawY - downY
          if (!dragging && (abs(dx) > slop || abs(dy) > slop)) dragging = true
          if (dragging) {
            lp.x = startX + dx.toInt()
            lp.y = (startY + dy.toInt()).coerceIn(0, screenH - size)
            try { wm.updateViewLayout(v, lp) } catch (_: Exception) {}
          }
        }
        MotionEvent.ACTION_UP, MotionEvent.ACTION_CANCEL -> {
          v.animate().scaleX(1f).scaleY(1f).setDuration(120).start()
          if (!dragging && e.action == MotionEvent.ACTION_UP) {
            Alerts.launchIntent(ctx)?.let { ctx.startActivity(it) }
          } else {
            // Snap to the closest side
            val target = if (lp.x + size / 2 < screenW / 2) dp(ctx, 6) else screenW - size - dp(ctx, 6)
            ValueAnimator.ofInt(lp.x, target).apply {
              duration = 220
              interpolator = DecelerateInterpolator()
              addUpdateListener { a -> lp.x = a.animatedValue as Int; try { wm.updateViewLayout(v, lp) } catch (_: Exception) {} }
              start()
            }
          }
        }
      }
      true
    }
    try {
      wm.addView(icon, lp)
      view = icon
      icon.scaleX = 0f; icon.scaleY = 0f
      icon.animate().scaleX(1f).scaleY(1f).setDuration(220).start()
    } catch (_: Exception) { view = null }
  }

  fun hide(ctx: Context) {
    main.post { hideNow(ctx) }
  }

  private fun hideNow(ctx: Context) {
    val v = view ?: return
    view = null
    try { (ctx.getSystemService(Context.WINDOW_SERVICE) as WindowManager).removeView(v) } catch (_: Exception) {}
  }
}
