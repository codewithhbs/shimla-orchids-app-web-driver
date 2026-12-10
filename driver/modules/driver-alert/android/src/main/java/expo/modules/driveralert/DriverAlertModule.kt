package expo.modules.driveralert

import android.app.NotificationManager
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.PowerManager
import android.provider.Settings
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class DriverAlertModule : Module() {
  private val ctx: Context
    get() = appContext.reactContext?.applicationContext ?: throw Exceptions.ReactContextLost()

  private fun openSettings(action: String, withPackage: Boolean = true) {
    val i = Intent(action).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    if (withPackage) i.data = Uri.parse("package:${ctx.packageName}")
    try { ctx.startActivity(i) } catch (_: Exception) {
      ctx.startActivity(Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:${ctx.packageName}")).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
    }
  }

  override fun definition() = ModuleDefinition {
    Name("DriverAlert")

    Function("ring") { title: String, body: String ->
      Alerts.ring(ctx, title, body)
    }
    Function("stop") {
      Alerts.stop(ctx)
    }
    Function("bringToFront") {
      val intent = Alerts.launchIntent(ctx)
      if (intent != null) ctx.startActivity(intent)
    }

    Function("showBubble") {
      Bubble.show(ctx)
      Unit
    }
    Function("hideBubble") {
      Bubble.hide(ctx)
      Unit
    }

    // Incoming-order screen shows on top of the lock screen and wakes the display
    Function("setShowOnLockScreen") { on: Boolean ->
      val activity = appContext.currentActivity
      activity?.runOnUiThread {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O_MR1) {
          activity.setShowWhenLocked(on)
          activity.setTurnScreenOn(on)
        }
      }
    }

    // Permission checks for the setup checklist
    Function("canDrawOverlays") { Settings.canDrawOverlays(ctx) }
    Function("openOverlaySettings") { openSettings(Settings.ACTION_MANAGE_OVERLAY_PERMISSION) }
    Function("canUseFullScreenIntent") {
      if (Build.VERSION.SDK_INT >= 34) ctx.getSystemService(NotificationManager::class.java).canUseFullScreenIntent() else true
    }
    Function("openFullScreenIntentSettings") {
      if (Build.VERSION.SDK_INT >= 34) openSettings(Settings.ACTION_MANAGE_APP_USE_FULL_SCREEN_INTENT)
      Unit
    }
    Function("isIgnoringBatteryOptimizations") {
      (ctx.getSystemService(Context.POWER_SERVICE) as PowerManager).isIgnoringBatteryOptimizations(ctx.packageName)
    }
    Function("openBatterySettings") { openSettings(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS, withPackage = false) }
  }
}
