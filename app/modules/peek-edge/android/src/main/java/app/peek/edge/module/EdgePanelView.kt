package app.peek.edge.module

import android.annotation.SuppressLint
import android.content.ClipboardManager
import android.content.Context
import android.content.res.Configuration
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.graphics.drawable.LayerDrawable
import android.net.Uri
import android.text.InputType
import android.text.TextUtils
import android.util.TypedValue
import android.view.Gravity
import android.view.HapticFeedbackConstants
import android.view.KeyEvent
import android.view.MotionEvent
import android.view.View
import android.view.ViewGroup
import android.view.inputmethod.EditorInfo
import android.widget.Button
import android.widget.EditText
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import org.json.JSONArray
import org.json.JSONObject
import java.util.Locale
import kotlin.math.abs
import kotlin.math.floor
import kotlin.math.log10
import kotlin.math.max
import kotlin.math.min

// The panel itself: native Views (not React Native) so it opens instantly.
@SuppressLint("ViewConstructor", "SetTextI18n")
class EdgePanelView(
  context: Context,
  private val side: EdgeGesture.Side,
  private val api: PeekApi,
  private val onClose: () -> Unit,
  private val openLink: (Uri) -> Unit,
  // True when the window blurs what is behind it (Android 12+ with cross-window blur on).
  // The glass is then more see-through; without blur it is nearly opaque so text stays readable.
  private val blurBehind: Boolean = false,
) : FrameLayout(context) {

  private val dark = (resources.configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK) != Configuration.UI_MODE_NIGHT_NO
  // Liquid glass in the Graphite palette, matching the app (src/ui/theme.ts):
  // a translucent pane with a light rim and a top sheen. Graphite 50 #F8F7F4 … 900 #1F1E1C.
  private val glassAlpha = if (blurBehind) 0xBD else 0xF2
  private val cBg = if (dark) Color.argb(glassAlpha, 0x1F, 0x1E, 0x1C) else Color.argb(glassAlpha, 0xF8, 0xF7, 0xF4)
  private val cSurface = if (dark) Color.argb(0x12, 0xF8, 0xF7, 0xF4) else Color.argb(0x99, 0xFF, 0xFF, 0xFF)
  private val cBorder = if (dark) Color.argb(0x29, 0xF8, 0xF7, 0xF4) else Color.argb(0x1F, 0x1F, 0x1E, 0x1C)
  private val cRim = if (dark) Color.argb(0x33, 0xF8, 0xF7, 0xF4) else Color.argb(0xE6, 0xFF, 0xFF, 0xFF)
  private val cSheen = if (dark) Color.argb(0x1A, 0xF8, 0xF7, 0xF4) else Color.argb(0x80, 0xFF, 0xFF, 0xFF)
  private val cText = if (dark) 0xFFF8F7F4.toInt() else 0xFF1F1E1C.toInt() // 50 / 900
  private val cMuted = if (dark) 0xFFA3A19F.toInt() else 0xFF6D6C69.toInt() // 400 / 600
  private val cLink = if (dark) 0xFFD9D7D4.toInt() else 0xFF3B3A38.toInt() // 200 / 800
  private val cAccent = if (dark) 0xFFECEBE8.toInt() else 0xFF1F1E1C.toInt() // main buttons: 100 / 900
  private val cOnAccent = if (dark) 0xFF1F1E1C.toInt() else 0xFFF8F7F4.toInt()

  private val panel = LinearLayout(context).apply { orientation = LinearLayout.VERTICAL }
  private val scroll = ScrollView(context)
  private val watchBox = LinearLayout(context).apply { orientation = LinearLayout.VERTICAL }
  private val resultBox = LinearLayout(context).apply { orientation = LinearLayout.VERTICAL }
  private val input = EditText(context)
  private var downX = 0f
  private var downY = 0f

  init {
    isFocusableInTouchMode = true
    // Scrim: a tap outside the panel closes it.
    setBackgroundColor(Color.argb(if (blurBehind) 40 else 90, 0, 0, 0))
    setOnClickListener { close() }

    // The pane floats a little off the screen edges, with rounded corners.
    scroll.background = glassPane()
    scroll.clipToOutline = true
    scroll.isClickable = true // keep taps inside from reaching the scrim
    scroll.addView(panel, ViewGroup.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT))
    val lp = LayoutParams(dp(320), ViewGroup.LayoutParams.MATCH_PARENT, if (side == EdgeGesture.Side.RIGHT) Gravity.END else Gravity.START)
    lp.setMargins(dp(10), dp(36), dp(10), dp(24))
    addView(scroll, lp)
    panel.setPadding(dp(16), dp(28), dp(16), dp(16))
    buildContent()
  }

  // ---- lifecycle -------------------------------------------------------------------------------

  fun open() {
    performHapticFeedback(HapticFeedbackConstants.VIRTUAL_KEY)
    val from = if (side == EdgeGesture.Side.RIGHT) dp(340).toFloat() else -dp(340).toFloat()
    scroll.translationX = from
    scroll.animate().translationX(0f).setDuration(180).start()
    requestFocus()
    loadWatchlist()
  }

  fun close() {
    val to = if (side == EdgeGesture.Side.RIGHT) dp(340).toFloat() else -dp(340).toFloat()
    scroll.animate().translationX(to).setDuration(150).withEndAction { onClose() }.start()
  }

  override fun dispatchKeyEvent(event: KeyEvent): Boolean {
    if (event.keyCode == KeyEvent.KEYCODE_BACK && event.action == KeyEvent.ACTION_UP) {
      close()
      return true
    }
    return super.dispatchKeyEvent(event)
  }

  // A swipe towards the edge closes the panel; everything else goes to the children.
  override fun onInterceptTouchEvent(ev: MotionEvent): Boolean {
    when (ev.actionMasked) {
      MotionEvent.ACTION_DOWN -> { downX = ev.rawX; downY = ev.rawY }
      MotionEvent.ACTION_MOVE -> {
        if (EdgeGesture.shouldClosePanel(px2dp(ev.rawX - downX), px2dp(ev.rawY - downY), side)) {
          close()
          return true
        }
      }
    }
    return false
  }

  // ---- content ---------------------------------------------------------------------------------

  private fun buildContent() {
    val header = row()
    header.addView(text("Peek", 20f, cText, bold = true), LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
    header.addView(smallButton("Close") { close() })
    panel.addView(header)

    panel.addView(label("Watchlist"))
    panel.addView(watchBox)
    val skrRow = row()
    skrRow.addView(button("Stack SKR $1", primary = true) { open("peek://buy?mint=SKR&usd=1") }, weight())
    skrRow.addView(spacer(8))
    skrRow.addView(button("Open Peek") { open("peek://") }, weight())
    panel.addView(skrRow)

    panel.addView(label("Check a token"))
    input.apply {
      hint = "Paste a token address"
      setHintTextColor(cMuted)
      setTextColor(cText)
      textSize = 15f
      isSingleLine = true
      inputType = InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_FLAG_NO_SUGGESTIONS
      imeOptions = EditorInfo.IME_ACTION_GO
      background = box(cSurface, cBorder)
      setPadding(dp(12), dp(10), dp(12), dp(10))
      setOnEditorActionListener { _, _, _ -> check(text.toString()); true }
    }
    panel.addView(input)
    val actions = row()
    actions.addView(button("Paste") { pasteAndCheck() }, weight())
    actions.addView(spacer(8))
    actions.addView(button("Check", primary = true) { check(input.text.toString()) }, weight())
    panel.addView(actions)
    panel.addView(resultBox)

    panel.addView(link("Data by CoinGecko") { openLink(Uri.parse("https://www.coingecko.com/?utm_source=peek&utm_medium=referral")) })
  }

  private fun loadWatchlist() {
    watchBox.removeAllViews()
    val items = PeekPrefs.watchlist(context)
    if (items.isEmpty()) {
      watchBox.addView(text("Open Peek once to load your watchlist.", 13f, cMuted))
      return
    }
    watchBox.addView(text("Loading…", 13f, cMuted))
    api.watch(items.map { it.mint }) { result ->
      watchBox.removeAllViews()
      result.onFailure { watchBox.addView(text("Couldn't load", 13f, cMuted)) }
      result.onSuccess { rows -> renderWatch(items, rows) }
    }
  }

  private fun renderWatch(items: List<WatchItem>, rows: JSONArray) {
    val byMint = HashMap<String, JSONObject>()
    for (i in 0 until rows.length()) rows.getJSONObject(i).let { byMint[it.getString("mint")] = it }
    for (item in items) {
      val r = byMint[item.mint]
      val line = row().apply { minimumHeight = dp(40); gravity = Gravity.CENTER_VERTICAL }
      line.addView(text(item.symbol, 15f, cText, bold = true), LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
      line.addView(num(fmtPrice(r?.optNullableDouble("priceUsd")), cText))
      val ch = r?.optNullableDouble("change24hPct")
      line.addView(num(fmtPct(ch), if (ch == null) cMuted else if (ch >= 0) VERDICT_REAL else VERDICT_COPYCAT).apply { minWidth = dp(64); gravity = Gravity.END })
      line.addView(num(r?.optNullableDouble("liquidityUsd")?.let { fmtUsd(it) } ?: "", cMuted).apply { minWidth = dp(56); gravity = Gravity.END })
      line.setOnClickListener { open("peek://token/${item.mint}") }
      watchBox.addView(line)
    }
  }

  private fun pasteAndCheck() {
    // Reading the clipboard is allowed here because this window has focus and the user tapped Paste.
    val cm = context.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
    val clip = cm.primaryClip?.takeIf { it.itemCount > 0 }?.getItemAt(0)?.coerceToText(context)?.toString().orEmpty()
    input.setText(clip)
    check(clip)
  }

  private fun check(raw: String) {
    resultBox.removeAllViews()
    val mint = MINT.find(raw)?.value
    if (mint == null) {
      resultBox.addView(text("No Solana token address found.", 14f, VERDICT_COPYCAT))
      return
    }
    resultBox.addView(text("Checking…", 14f, cMuted))
    api.check(mint) { result ->
      resultBox.removeAllViews()
      result.onFailure { e ->
        val msg = when (e.message) {
          "not_found" -> "CoinGecko does not know this token."
          "rate_limited", "rate_limited_upstream" -> "Too many requests. Try again in a minute."
          else -> "Couldn't load"
        }
        resultBox.addView(text(msg, 14f, VERDICT_COPYCAT))
      }
      result.onSuccess { renderResult(it) }
    }
  }

  private fun renderResult(c: JSONObject) {
    val v = c.optJSONObject("verdict") ?: run {
      resultBox.addView(text("Couldn't load", 14f, VERDICT_COPYCAT)); return
    }
    val label = v.optString("label", "Unknown")
    val mint = c.getString("mint")
    val symbol = c.optNullableString("symbol")
    val card = LinearLayout(context).apply {
      orientation = LinearLayout.VERTICAL
      background = box(cSurface, cBorder)
      setPadding(dp(12), dp(12), dp(12), dp(12))
    }
    val top = row().apply { gravity = Gravity.CENTER_VERTICAL }
    top.addView(text(symbol?.let { "$" + it.uppercase(Locale.US) } ?: shortMint(mint), 17f, cText, bold = true), LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
    top.addView(chip(label))
    card.addView(top)
    val liq = v.optNullableDouble("liquidityUsd")?.let { fmtUsd(it) } ?: "—"
    val age = v.optNullableDouble("ageDays")?.let { if (it < 1) "${max(1, floor(it * 24).toInt())}h" else "${floor(it).toInt()}d" } ?: "—"
    val listed = if (v.optBoolean("listed")) "Listed ✓" else "Not listed ✗"
    card.addView(num("Liquidity $liq · Pool $age · $listed", cMuted).apply { setPadding(0, dp(6), 0, dp(6)) })
    val reasons = v.optJSONArray("reasons") ?: JSONArray()
    for (i in 0 until min(2, reasons.length())) card.addView(text("• " + reasons.getString(i), 14f, cText))

    val alt = v.optJSONObject("realAlternative")
    val buttons = row().apply { setPadding(0, dp(8), 0, 0) }
    if (label == "Copycat") {
      if (alt != null) {
        card.addView(text("The real $${alt.optString("symbol").uppercase(Locale.US)} is ${shortMint(alt.getString("mint"))}", 14f, cText, bold = true))
        buttons.addView(button("Check the real one", primary = true) {
          input.setText(alt.getString("mint")); check(alt.getString("mint"))
        }, weight())
      }
    } else {
      buttons.addView(button("Buy $1", primary = true) { open("peek://buy?mint=$mint&usd=1") }, weight())
      buttons.addView(spacer(8))
      buttons.addView(button("Buy $5", primary = true) { open("peek://buy?mint=$mint&usd=5") }, weight())
    }
    card.addView(buttons)
    val more = row().apply { setPadding(0, dp(8), 0, 0) }
    more.addView(button("Open in Peek") { open("peek://token/$mint") }, weight())
    more.addView(spacer(8))
    more.addView(button("Add to watchlist") {
      PeekPrefs.addToWatchlist(context, WatchItem(mint, symbol ?: shortMint(mint)))
      loadWatchlist()
    }, weight())
    card.addView(more)
    resultBox.addView(card, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply { topMargin = dp(10) })
  }

  private fun open(uri: String) {
    openLink(Uri.parse(uri))
    close()
  }

  // ---- view helpers ----------------------------------------------------------------------------

  private fun dp(v: Int) = TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, v.toFloat(), resources.displayMetrics).toInt()
  private fun px2dp(px: Float) = px / resources.displayMetrics.density
  private fun weight() = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f)
  private fun spacer(w: Int) = View(context).apply { layoutParams = LinearLayout.LayoutParams(dp(w), 1) }
  private fun row() = LinearLayout(context).apply { orientation = LinearLayout.HORIZONTAL; setPadding(0, dp(4), 0, dp(4)) }

  // Pane: tinted fill, a sheen fading down from the top edge, and a bright hairline rim.
  private fun glassPane(): LayerDrawable {
    val radius = dp(28).toFloat()
    val fill = GradientDrawable().apply { setColor(cBg); cornerRadius = radius }
    val sheen = GradientDrawable(GradientDrawable.Orientation.TOP_BOTTOM, intArrayOf(cSheen, Color.TRANSPARENT, Color.TRANSPARENT)).apply { cornerRadius = radius }
    val rim = GradientDrawable().apply { setColor(Color.TRANSPARENT); setStroke(dp(1), cRim); cornerRadius = radius }
    return LayerDrawable(arrayOf(fill, sheen, rim))
  }

  private fun box(fill: Int, stroke: Int, radius: Int = 16) = GradientDrawable().apply {
    setColor(fill); setStroke(dp(1), stroke); cornerRadius = dp(radius).toFloat()
  }

  private fun text(s: String, size: Float, color: Int, bold: Boolean = false) = TextView(context).apply {
    text = s; textSize = size; setTextColor(color)
    if (bold) setTypeface(typeface, Typeface.BOLD)
  }

  // 15sp numbers with tabular figures.
  private fun num(s: String, color: Int) = TextView(context).apply {
    text = s; textSize = 15f; setTextColor(color); fontFeatureSettings = "tnum"; maxLines = 1; ellipsize = TextUtils.TruncateAt.END
  }

  private fun label(s: String) = text(s.uppercase(Locale.US), 12f, cMuted).apply { letterSpacing = 0.05f; setPadding(0, dp(16), 0, dp(6)) }

  private fun link(s: String, onClick: () -> Unit) = text(s, 12f, cMuted).apply {
    paintFlags = paintFlags or android.graphics.Paint.UNDERLINE_TEXT_FLAG
    gravity = Gravity.CENTER
    setPadding(0, dp(20), 0, dp(8))
    setOnClickListener { onClick() }
  }

  private fun button(s: String, primary: Boolean = false, onClick: () -> Unit) = Button(context).apply {
    text = s; isAllCaps = false; textSize = 14f
    setTextColor(if (primary) cOnAccent else cText)
    background = if (primary) {
      // Tinted glass: accent with a light sheen from the top and a bright rim.
      val r = dp(16).toFloat()
      LayerDrawable(arrayOf(
        GradientDrawable().apply { setColor(cAccent); cornerRadius = r },
        GradientDrawable(GradientDrawable.Orientation.TOP_BOTTOM, intArrayOf(Color.argb(if (dark) 0x99 else 0x2E, 255, 255, 255), Color.TRANSPARENT)).apply { cornerRadius = r },
        GradientDrawable().apply { setColor(Color.TRANSPARENT); setStroke(dp(1), Color.argb(if (dark) 0xB3 else 0x38, 255, 255, 255)); cornerRadius = r },
      ))
    } else {
      box(cSurface, cBorder)
    }
    stateListAnimator = null
    minHeight = dp(46); minimumHeight = dp(46)
    setOnClickListener { onClick() }
  }

  private fun smallButton(s: String, onClick: () -> Unit) = text(s, 14f, cLink).apply {
    setPadding(dp(8), dp(8), dp(8), dp(8)); setOnClickListener { onClick() }
  }

  // Colour plus the text label, never colour alone.
  private fun chip(label: String): TextView {
    val color = when (label) { "Real" -> VERDICT_REAL; "Risky" -> VERDICT_RISKY; "Copycat" -> VERDICT_COPYCAT; else -> VERDICT_UNKNOWN }
    return text(label, 14f, color, bold = true).apply {
      background = box((color and 0x00FFFFFF) or 0x22000000, color, 999)
      setPadding(dp(10), dp(4), dp(10), dp(4))
    }
  }

  companion object {
    val MINT = Regex("[1-9A-HJ-NP-Za-km-z]{32,44}")
    const val VERDICT_REAL = 0xFF2FB463.toInt()
    const val VERDICT_RISKY = 0xFFE3A008.toInt()
    const val VERDICT_COPYCAT = 0xFFE5484D.toInt()
    const val VERDICT_UNKNOWN = 0xFF8A9099.toInt()

    fun shortMint(m: String) = if (m.length > 10) "${m.take(4)}…${m.takeLast(4)}" else m

    fun fmtUsd(n: Double): String = when {
      n >= 1e9 -> String.format(Locale.US, "$%.1fB", n / 1e9)
      n >= 1e6 -> String.format(Locale.US, "$%.1fM", n / 1e6)
      n >= 1e3 -> String.format(Locale.US, "$%.1fk", n / 1e3)
      else -> String.format(Locale.US, "$%.0f", n)
    }

    fun fmtPrice(n: Double?): String = when {
      n == null -> "—"
      n >= 1 -> String.format(Locale.US, "$%,.2f", n)
      n <= 0 -> "$0"
      else -> {
        val digits = min(12, max(2, -floor(log10(n)).toInt() + 3))
        String.format(Locale.US, "$%.${digits}f", n)
      }
    }

    fun fmtPct(n: Double?): String = if (n == null) "—" else String.format(Locale.US, "%s%.2f%%", if (n >= 0) "+" else "", n)

    private fun JSONObject.optNullableDouble(key: String): Double? =
      if (!has(key) || isNull(key)) null else optDouble(key).takeIf { !it.isNaN() && abs(it) != Double.POSITIVE_INFINITY }

    private fun JSONObject.optNullableString(key: String): String? = if (!has(key) || isNull(key)) null else optString(key)
  }
}
