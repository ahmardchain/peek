package app.peek.edge.module

import android.annotation.SuppressLint
import android.app.Dialog
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.graphics.PixelFormat
import android.graphics.Rect
import android.graphics.drawable.GradientDrawable
import android.graphics.drawable.InsetDrawable
import android.net.Uri
import android.os.Build
import android.os.IBinder
import android.provider.Settings
import android.util.TypedValue
import android.view.Gravity
import android.view.MotionEvent
import android.view.View
import android.view.WindowInsets
import android.view.WindowManager

// Foreground service that owns the two overlay windows: the small edge handle and, when open, the panel.
class PeekEdgeService : Service() {
  private lateinit var wm: WindowManager
  private var handle: View? = null
  private var handleParams: WindowManager.LayoutParams? = null
  private var panel: EdgePanelView? = null
  private var panelDialog: Dialog? = null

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
    running = false
    closePanel()
    removeHandle()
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
    // A 24dp-wide touch target with a slim 5dp bar drawn at the screen edge, so touches elsewhere still reach the app below.
    val bar = GradientDrawable().apply {
      setColor(0xCCECEBE8.toInt()) // Graphite 100
      cornerRadius = dp(3).toFloat()
    }
    val inset = dp(HANDLE_TOUCH_DP) - dp(5)
    val view = View(this).apply {
      background = if (side == EdgeGesture.Side.RIGHT) InsetDrawable(bar, inset, 0, 0, 0) else InsetDrawable(bar, 0, 0, inset, 0)
      contentDescription = "Open Peek"
    }
    // With gesture navigation, a swipe in from the edge is the system Back gesture. Exclude the handle's
    // strip so the swipe reaches Peek (Android 10+; the system allows up to 200dp per edge).
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
      view.addOnLayoutChangeListener { v, l, t, r, b, _, _, _, _ ->
        v.systemGestureExclusionRects = listOf(Rect(0, 0, r - l, b - t))
      }
    }
    val params = WindowManager.LayoutParams(
      dp(HANDLE_TOUCH_DP), heightPx,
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
            dragging = false
            v.post { openPanel() }
          }
        }
        MotionEvent.ACTION_UP -> {
          if (dragging) {
            PeekPrefs.setHandleY(this, params.y)
          } else {
            val action = EdgeGesture.classifyHandle((e.rawX - downX) / density, (e.rawY - downY) / density, e.eventTime - downT, side)
            if (action == EdgeGesture.Action.OPEN) v.post { openPanel() }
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
    // A panel that is no longer on screen (closed some way we did not see) must not block the next open.
    if (panel != null && panelDialog?.isShowing == true) return
    resetPanel()
    runCatching { showPanel() }.onFailure { resetPanel() }
  }

  private fun showPanel() {
    // Clear liquid glass: the panel gets its own pane-sized window whose background blur frosts only
    // what is under the pane (Android 12+, and not in battery saver). Without blur the tint is nearly opaque.
    val blur = Build.VERSION.SDK_INT >= Build.VERSION_CODES.S && wm.isCrossWindowBlurEnabled
    val side = PeekPrefs.side(this)
    val view = EdgePanelView(
      context = this,
      side = side,
      api = PeekApi(PeekPrefs.apiUrl(this)),
      onClose = { closePanel() },
      openLink = { uri -> openUri(uri) },
      blurBehind = blur,
    )
    // A Dialog gives us a Window, which is what carries background blur. It is touch-modal, so a tap
    // outside the pane cancels it, and so does the back key.
    val dialog = Dialog(this, android.R.style.Theme_Translucent_NoTitleBar)
    dialog.setContentView(view)
    dialog.setCanceledOnTouchOutside(true)
    dialog.setOnCancelListener { closePanel() }
    // However the window goes away (cancel, dismiss, system), forget it and bring the handle back.
    dialog.setOnDismissListener { if (panelDialog === dialog) resetPanel() }
    val window = dialog.window ?: return
    window.setType(WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY)
    window.clearFlags(WindowManager.LayoutParams.FLAG_DIM_BEHIND)
    window.setBackgroundDrawable(view.windowBackground())
    // Only as tall as its content (up to the screen height), centred on its side.
    window.setGravity(Gravity.CENTER_VERTICAL or if (side == EdgeGesture.Side.RIGHT) Gravity.END else Gravity.START)
    window.setLayout(dp(PANE_WIDTH_DP), WindowManager.LayoutParams.WRAP_CONTENT)
    view.maxHeightPx = paneHeight()
    window.attributes = window.attributes.apply {
      x = dp(PANE_MARGIN_DP)
      y = 0
      softInputMode = WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE
      windowAnimations = android.R.style.Animation_Dialog
    }
    if (blur && Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) window.setBackgroundBlurRadius(BLUR_RADIUS_PX)
    dialog.show()
    panel = view
    panelDialog = dialog
    // Take the handle window away while the panel is up; a fresh one is added when it closes, so no
    // touch or gesture state from this swipe can carry over to the next one.
    removeHandle()
    view.open()
  }

  // Screen height inside the system bars, less a margin top and bottom.
  private fun paneHeight(): Int {
    val usable = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
      val m = wm.currentWindowMetrics
      val bars = m.windowInsets.getInsetsIgnoringVisibility(WindowInsets.Type.systemBars())
      m.bounds.height() - bars.top - bars.bottom
    } else {
      resources.displayMetrics.heightPixels
    }
    return usable - dp(PANE_MARGIN_DP) * 2
  }

  private fun closePanel() {
    val dialog = panelDialog
    resetPanel()
    if (dialog?.isShowing == true) runCatching { dialog.dismiss() }
  }

  private fun resetPanel() {
    panelDialog = null
    panel = null
    if (running && handle == null) runCatching { addHandle() }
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
    // How strongly what is under the panel is frosted, in pixels.
    const val BLUR_RADIUS_PX = 48
    const val PANE_WIDTH_DP = 288
    const val HANDLE_TOUCH_DP = 24
    const val PANE_MARGIN_DP = 10
    const val ACTION_STOP = "app.peek.edge.STOP"
    private const val CHANNEL = "peek_edge"
    private const val NOTIFICATION_ID = 7341

    @Volatile
    var running = false
      private set
  }
}
