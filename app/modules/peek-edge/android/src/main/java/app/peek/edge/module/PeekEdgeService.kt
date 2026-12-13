package app.peek.edge.module

import android.annotation.SuppressLint
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.graphics.PixelFormat
import android.graphics.drawable.GradientDrawable
import android.net.Uri
import android.os.Build
import android.os.IBinder
import android.provider.Settings
import android.util.TypedValue
import android.view.Gravity
import android.view.MotionEvent
import android.view.View
import android.view.WindowManager

// Foreground service that owns the two overlay windows: the small edge handle and, when open, the panel.
class PeekEdgeService : Service() {
  private lateinit var wm: WindowManager
  private var handle: View? = null
  private var handleParams: WindowManager.LayoutParams? = null
  private var panel: EdgePanelView? = null

  override fun onBind(intent: Intent?): IBinder? = null

  override fun onCreate() {
    super.onCreate()
    wm = getSystemService(Context.WINDOW_SERVICE) as WindowManager
  }

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    if (intent?.action == ACTION_STOP) {
      stopSelf()
      return START_NOT_STICKY
    }
    startInForeground()
    if (!Settings.canDrawOverlays(this)) {
      stopSelf()
      return START_NOT_STICKY
    }
    removeHandle()
    addHandle()
    running = true
    return START_STICKY
  }

  override fun onDestroy() {
    closePanel()
    removeHandle()
    running = false
    super.onDestroy()
  }

  // ---- notification ----------------------------------------------------------------------------

  private fun startInForeground() {
    val nm = getSystemService(NotificationManager::class.java)
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      nm.createNotificationChannel(NotificationChannel(CHANNEL, "Edge panel", NotificationManager.IMPORTANCE_MIN))
    }
    val stop = PendingIntent.getService(
      this, 1, Intent(this, PeekEdgeService::class.java).setAction(ACTION_STOP),
      PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
    )
    val openApp = packageManager.getLaunchIntentForPackage(packageName)?.let {
      PendingIntent.getActivity(this, 2, it, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
    }
    val builder = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) Notification.Builder(this, CHANNEL) else @Suppress("DEPRECATION") Notification.Builder(this)
    val notification = builder
      .setContentTitle("Peek is on the edge")
      .setContentText("Swipe from the edge in any app.")
      .setSmallIcon(applicationInfo.icon)
      .setOngoing(true)
      .setContentIntent(openApp)
      .addAction(Notification.Action.Builder(null, "Stop", stop).build())
      .build()
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
      startForeground(NOTIFICATION_ID, notification, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE)
    } else {
      startForeground(NOTIFICATION_ID, notification)
    }
  }

  // ---- handle ----------------------------------------------------------------------------------

  private fun dp(v: Int) = TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, v.toFloat(), resources.displayMetrics).toInt()

  @SuppressLint("ClickableViewAccessibility")
  private fun addHandle() {
    val side = PeekPrefs.side(this)
    val heightPx = dp(PeekPrefs.handleHeightDp(this))
    val screenH = resources.displayMetrics.heightPixels
    val savedY = PeekPrefs.handleY(this)
    // 12dp x 96dp touch target with a slimmer visible bar, so touches elsewhere still reach the app below.
    val view = View(this).apply {
      background = GradientDrawable().apply {
        setColor(0xCC7AA2FF.toInt())
        cornerRadius = dp(6).toFloat()
      }
      contentDescription = "Open Peek"
    }
    val params = WindowManager.LayoutParams(
      dp(12), heightPx,
      WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY,
      WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL,
      PixelFormat.TRANSLUCENT,
    ).apply {
      gravity = Gravity.TOP or (if (side == EdgeGesture.Side.RIGHT) Gravity.END else Gravity.START)
      y = EdgeGesture.clampHandleY(if (savedY >= 0) savedY else screenH / 3, heightPx, screenH)
    }

    var downX = 0f
    var downY = 0f
    var downT = 0L
    var startY = 0
    var dragging = false
    view.setOnTouchListener { v, e ->
      val density = resources.displayMetrics.density
      when (e.actionMasked) {
        MotionEvent.ACTION_DOWN -> {
          downX = e.rawX; downY = e.rawY; downT = e.eventTime; startY = params.y; dragging = false
        }
        MotionEvent.ACTION_MOVE -> {
          val dxDp = (e.rawX - downX) / density
          val action = EdgeGesture.classifyHandle(dxDp, (e.rawY - downY) / density, e.eventTime - downT, side)
          if (action == EdgeGesture.Action.DRAG || dragging) {
            dragging = true
            params.y = EdgeGesture.clampHandleY(startY + (e.rawY - downY).toInt(), heightPx, resources.displayMetrics.heightPixels)
            wm.updateViewLayout(v, params)
          } else if (action == EdgeGesture.Action.OPEN && kotlin.math.abs(dxDp) >= EdgeGesture.TAP_SLOP_DP) {
            // Open as soon as the swipe passes the threshold; taps are handled on ACTION_UP.
            openPanel()
          }
        }
        MotionEvent.ACTION_UP -> {
          if (dragging) {
            PeekPrefs.setHandleY(this, params.y)
          } else {
            val action = EdgeGesture.classifyHandle((e.rawX - downX) / density, (e.rawY - downY) / density, e.eventTime - downT, side)
            if (action == EdgeGesture.Action.OPEN) openPanel()
          }
        }
      }
      true
    }
    wm.addView(view, params)
    handle = view
    handleParams = params
  }

  private fun removeHandle() {
    handle?.let { runCatching { wm.removeView(it) } }
    handle = null
  }

  // ---- panel -----------------------------------------------------------------------------------

  private fun openPanel() {
    if (panel != null) return
    // Liquid glass: blur the app behind the panel where the device allows it (Android 12+, and off in battery saver).
    val blurBehind = Build.VERSION.SDK_INT >= Build.VERSION_CODES.S && wm.isCrossWindowBlurEnabled
    val view = EdgePanelView(
      context = this,
      side = PeekPrefs.side(this),
      api = PeekApi(PeekPrefs.apiUrl(this)),
      onClose = { closePanel() },
      openLink = { uri -> openUri(uri) },
      blurBehind = blurBehind,
    )
    // Focusable while open so the paste field and keyboard work; it covers the screen so it takes all touches.
    val params = WindowManager.LayoutParams(
      WindowManager.LayoutParams.MATCH_PARENT, WindowManager.LayoutParams.MATCH_PARENT,
      WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY,
      WindowManager.LayoutParams.FLAG_WATCH_OUTSIDE_TOUCH,
      PixelFormat.TRANSLUCENT,
    ).apply {
      softInputMode = WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE
      if (blurBehind && Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
        flags = flags or WindowManager.LayoutParams.FLAG_BLUR_BEHIND
        blurBehindRadius = BLUR_RADIUS_PX
      }
    }
    wm.addView(view, params)
    panel = view
    handle?.visibility = View.GONE
    view.open()
  }

  private fun closePanel() {
    panel?.let { runCatching { wm.removeView(it) } }
    panel = null
    handle?.visibility = View.VISIBLE
  }

  // Wallet actions run in the React Native app via deep links (peek://buy?mint=...&usd=5).
  // Apps holding SYSTEM_ALERT_WINDOW may start activities from the background.
  private fun openUri(uri: Uri) {
    val intent = Intent(Intent.ACTION_VIEW, uri).apply {
      setPackage(packageName)
      addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
    }
    runCatching { startActivity(intent) }.onFailure {
      // Not a Peek route (e.g. coingecko.com): let the system pick the browser.
      runCatching { startActivity(Intent(Intent.ACTION_VIEW, uri).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)) }
    }
  }

  companion object {
    // How strongly the app behind the open panel is blurred, in pixels.
    const val BLUR_RADIUS_PX = 60
    const val ACTION_STOP = "app.peek.edge.STOP"
    private const val CHANNEL = "peek_edge"
    private const val NOTIFICATION_ID = 7341

    @Volatile
    var running = false
      private set
  }
}
