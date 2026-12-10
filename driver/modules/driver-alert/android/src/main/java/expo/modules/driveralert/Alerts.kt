package expo.modules.driveralert

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.media.AudioAttributes
import android.net.Uri
import android.os.Build
import android.provider.Settings
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat

// "New delivery" ring. Works from a killed app (called by the FCM headless handler):
//  - INSISTENT notification on a high-importance channel → the 25 s tone keeps looping until
//    the rider opens/clears it or stop() is called
//  - full-screen intent → opens the app over the lock screen / shows a heads-up while in use
//  - with "Display over other apps" granted, Android allows starting the activity directly,
//    so the app pops open even while the rider is in another app
object Alerts {
  const val CHANNEL = "delivery_alert"
  private const val ID = 4242

  private fun ensureChannel(ctx: Context) {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
    val nm = ctx.getSystemService(NotificationManager::class.java)
    if (nm.getNotificationChannel(CHANNEL) != null) return
    val sound = Uri.parse("android.resource://${ctx.packageName}/raw/delivery_alert")
    val attrs = AudioAttributes.Builder()
      .setUsage(AudioAttributes.USAGE_NOTIFICATION_RINGTONE)
      .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
      .build()
    val ch = NotificationChannel(CHANNEL, "New delivery alerts", NotificationManager.IMPORTANCE_HIGH).apply {
      description = "Rings when a new order is assigned to you"
      setSound(sound, attrs)
      enableVibration(true)
      vibrationPattern = longArrayOf(0, 900, 500, 900, 500, 900)
      lockscreenVisibility = Notification.VISIBILITY_PUBLIC
    }
    nm.createNotificationChannel(ch)
  }

  fun launchIntent(ctx: Context): Intent? =
    ctx.packageManager.getLaunchIntentForPackage(ctx.packageName)?.apply {
      addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_REORDER_TO_FRONT)
    }

  private fun smallIcon(ctx: Context): Int {
    val res = ctx.resources.getIdentifier("notification_icon", "drawable", ctx.packageName)
    return if (res != 0) res else ctx.applicationInfo.icon
  }

  fun ring(ctx: Context, title: String, body: String) {
    ensureChannel(ctx)
    val intent = launchIntent(ctx) ?: return
    val pi = PendingIntent.getActivity(ctx, ID, intent, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
    val n = NotificationCompat.Builder(ctx, CHANNEL)
      .setSmallIcon(smallIcon(ctx))
      .setContentTitle(title)
      .setContentText(body)
      .setPriority(NotificationCompat.PRIORITY_MAX)
      .setCategory(NotificationCompat.CATEGORY_CALL)
      .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
      .setAutoCancel(true)
      .setOngoing(true)
      .setContentIntent(pi)
      .setFullScreenIntent(pi, true)
      .setTimeoutAfter(90_000) // stop ringing after 90 s even if ignored
      .build()
    n.flags = n.flags or Notification.FLAG_INSISTENT
    try { NotificationManagerCompat.from(ctx).notify(ID, n) } catch (_: SecurityException) { /* notifications denied */ }
    if (Settings.canDrawOverlays(ctx)) {
      try { ctx.startActivity(intent) } catch (_: Exception) { /* OEM blocked: notification still rings */ }
    }
  }

  fun stop(ctx: Context) {
    NotificationManagerCompat.from(ctx).cancel(ID)
  }
}
