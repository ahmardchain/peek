package app.peek.edge.module

import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

// Bridge to JavaScript: modules/peek-edge/index.ts.
class PeekEdgeModule : Module() {
  private val context get() = requireNotNull(appContext.reactContext) { "React context is not available" }

  override fun definition() = ModuleDefinition {
    Name("PeekEdge")

    Function("hasOverlayPermission") { Settings.canDrawOverlays(context) }

    Function("requestOverlayPermission") {
      val intent = Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:${context.packageName}"))
        .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      context.startActivity(intent)
    }

    Function("start") { config: Map<String, Any?> ->
      PeekPrefs.saveConfig(
        context,
        apiUrl = config["apiUrl"] as? String ?: "",
        side = config["side"] as? String ?: "right",
        handleHeightDp = (config["handleHeightDp"] as? Number)?.toInt() ?: 96,
      )
      val intent = Intent(context, PeekEdgeService::class.java)
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) context.startForegroundService(intent) else context.startService(intent)
    }

    Function("stop") {
      context.stopService(Intent(context, PeekEdgeService::class.java))
    }

    Function("isRunning") { PeekEdgeService.running }

    Function("setWatchlist") { json: String -> PeekPrefs.setWatchlistJson(context, json) }

    Function("getWatchlist") { PeekPrefs.watchlistJson(context) }

    Function("setWallet") { address: String? -> PeekPrefs.setWallet(context, address) }
  }
}
