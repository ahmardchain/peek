package app.peek.edge.module

import android.annotation.SuppressLint
import android.content.ClipboardManager
import android.content.Context
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.Drawable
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
  // True when the panel's window frosts what is behind it (Android 12+ with cross-window blur on).
  // The glass is then clear; without blur it is nearly opaque so text stays readable.
  private val blurBehind: Boolean = false,
) : FrameLayout(context) {

  // Peek is dark only (clear dark glass), whatever the system theme.
  private val dark = true
  // Liquid glass in the Graphite palette, matching the app (src/ui/theme.ts):
  // a translucent pane with a light rim and a top sheen. Graphite 50 #F8F7F4 … 900 #1F1E1C.
  private val glassAlpha = if (blurBehind) 0x4D else 0xF0 // ~30% tint over the frost
  private val cBg = if (dark) Color.argb(glassAlpha, 0x1F, 0x1E, 0x1C) else Color.argb(glassAlpha, 0xF8, 0xF7, 0xF4)
  private val cSurface = if (dark) Color.argb(0x38, 0x1F, 0x1E, 0x1C) else Color.argb(0x99, 0xFF, 0xFF, 0xFF)
  private val cBorder = if (dark) Color.argb(0x29, 0xF8, 0xF7, 0xF4) else Color.argb(0x1F, 0x1F, 0x1E, 0x1C)
  private val cRim = if (dark) Color.argb(0x47, 0xF8, 0xF7, 0xF4) else Color.argb(0xE6, 0xFF, 0xFF, 0xFF)
  private val cSheen = if (dark) Color.argb(0x29, 0xF8, 0xF7, 0xF4) else Color.argb(0x80, 0xFF, 0xFF, 0xFF)
  private val cText = if (dark) 0xFFF8F7F4.toInt() else 0xFF1F1E1C.toInt() // 50 / 900
  private val cMuted = if (dark) 0xFFA3A19F.toInt() else 0xFF6D6C69.toInt() // 400 / 600
  private val cLink = if (dark) 0xFFD9D7D4.toInt() else 0xFF3B3A38.toInt() // 200 / 800
  private val cAccent = if (dark) 0xFFECEBE8.toInt() else 0xFF1F1E1C.toInt() // main buttons: 100 / 900
  private val cOnAccent = if (dark) 0xFF1F1E1C.toInt() else 0xFFF8F7F4.toInt()

  private val panel = LinearLayout(context).apply { orientation = LinearLayout.VERTICAL }
  private val scroll = ScrollView(context)
  private val portfolioBox = LinearLayout(context).apply { orientation = LinearLayout.VERTICAL }
  private val watchBox = LinearLayout(context).apply { orientation = LinearLayout.VERTICAL }
  private val resultBox = LinearLayout(context).apply { orientation = LinearLayout.VERTICAL }
  private val input = EditText(context)
  private var downX = 0f
  private var downY = 0f

  init {
    isFocusableInTouchMode = true
    // This view is the pane itself: PeekEdgeService shows it in a pane-sized window whose background
    // (windowBackground) is the tint and whose blur frosts only what is under the pane.
    // Here we add the light: a sheen from the top and a bright rim.
    background = glassLight()
    clipToOutline = true
    scroll.addView(panel, ViewGroup.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT))
    addView(scroll, LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT))
    panel.setPadding(dp(14), dp(18), dp(14), dp(12))
    buildContent()
  }

  // The pane is only as tall as its content, up to this (set by PeekEdgeService); beyond that it scrolls.
  var maxHeightPx = Int.MAX_VALUE

  override fun onMeasure(widthMeasureSpec: Int, heightMeasureSpec: Int) {
    val size = MeasureSpec.getSize(heightMeasureSpec)
    val cap = if (MeasureSpec.getMode(heightMeasureSpec) == MeasureSpec.UNSPECIFIED) maxHeightPx else min(size, maxHeightPx)
    super.onMeasure(widthMeasureSpec, MeasureSpec.makeMeasureSpec(cap, MeasureSpec.AT_MOST))
  }

  // ---- lifecycle -------------------------------------------------------------------------------

  fun open() {
    performHapticFeedback(HapticFeedbackConstants.VIRTUAL_KEY)
    requestFocus()
    loadPortfolio()
    loadWatchlist()
  }

  // The window fades out as it closes (see PeekEdgeService).
  fun close() = onClose()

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
    header.addView(text("Peek", 18f, cText, bold = true), LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
    header.addView(smallButton("Close") { close() })
    panel.addView(header)

    panel.addView(label("Portfolio"))
    panel.addView(portfolioBox)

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

  // ---- portfolio --------------------------------------------------------------------------------

  private fun loadPortfolio() {
    portfolioBox.removeAllViews()
    val wallet = PeekPrefs.wallet(context)
    if (wallet == null) {
      portfolioBox.addView(text("Connect a wallet in Peek to see what your holdings are worth.", 13f, cMuted))
      return
    }
    portfolioBox.addView(text("Loading…", 13f, cMuted))
    api.portfolio(wallet) { result ->
      portfolioBox.removeAllViews()
      result.onFailure { e ->
        val msg = when (e.message) {
          "plan_does_not_cover" -> "Wallet data needs a CoinGecko Analyst plan or higher on the Peek server."
          "rate_limited", "rate_limited_upstream" -> "Too many requests. Try again in a minute."
          else -> "Couldn't load"
        }
        portfolioBox.addView(text(msg, 13f, cMuted))
      }
      result.onSuccess { renderPortfolio(it) }
    }
  }

  private fun renderPortfolio(p: JSONObject) {
    val total = p.optNullableDouble("totalValueUsd")
    portfolioBox.addView(text(total?.let { fmtMoney(it) } ?: "—", 26f, cText, bold = true).apply { fontFeatureSettings = "tnum" })

    val ch = p.optNullableDouble("change24hUsd")
    val chPct = p.optNullableDouble("change24hPct")
    val chText = if (ch == null) "24h change unavailable" else fmtSignedMoney(ch) + (chPct?.let { " (${fmtPct(it)})" } ?: "") + " today"
    portfolioBox.addView(num(chText, signColor(ch)).apply { textSize = 13f })

    val missing = p.optJSONArray("missing")?.let { a -> (0 until a.length()).map { a.getString(it) } } ?: emptyList()
    val pnl = row().apply { setPadding(0, dp(10), 0, dp(2)) }
    pnl.addView(pnlCell("Realised PnL", p.optNullableDouble("realizedPnlUsd")), weight())
    pnl.addView(spacer(8))
    pnl.addView(pnlCell("Unrealised PnL", p.optNullableDouble("unrealizedPnlUsd")), weight())
    portfolioBox.addView(pnl)

    val holdings = p.optJSONArray("holdings") ?: JSONArray()
    if (holdings.length() == 0) {
      portfolioBox.addView(text("No tokens in this wallet.", 13f, cMuted).apply { setPadding(0, dp(6), 0, 0) })
    } else {
      // Your tokens, biggest first, with what each is worth and its unrealised PnL.
      val list = (0 until holdings.length()).map { holdings.getJSONObject(it) }
        .sortedByDescending { it.optNullableDouble("valueUsd") ?: -1.0 }
      portfolioBox.addView(subLabel("Your tokens"))
      for (h in list.take(MAX_PANEL_HOLDINGS)) {
        val mint = h.getString("mint")
        val sym = h.optString("symbol").ifBlank { shortMint(mint) }
        val line = row().apply { minimumHeight = dp(36); gravity = Gravity.CENTER_VERTICAL }
        line.addView(logo(mint, sym, size = 22), logoParams(22))
        line.addView(text(sym, 14f, cText, bold = true).apply { maxLines = 1; ellipsize = TextUtils.TruncateAt.END; minWidth = dp(40) }, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
        val value = h.optNullableDouble("valueUsd")
        val counted = !h.optBoolean("overLiquidity")
        // Muted when it is left out of the total (worth more than its pools); the note below says why.
        line.addView(num(value?.let { fmtMoney(it) } ?: "—", if (counted) cText else cMuted).apply { textSize = 13f }, gap(6))
        val upnl = h.optNullableDouble("unrealizedPnlUsd")
        line.addView(num(upnl?.let { fmtSignedMoney(it) } ?: "—", signColor(upnl)).apply { textSize = 12f; minWidth = dp(58); gravity = Gravity.END }, gap(10))
        line.setOnClickListener { open("peek://token/$mint") }
        portfolioBox.addView(line)
      }
      if (list.size > MAX_PANEL_HOLDINGS) {
        portfolioBox.addView(link("+${list.size - MAX_PANEL_HOLDINGS} more in Peek") { open("peek://portfolio") })
      }
    }

    val movers = p.optJSONArray("movers") ?: JSONArray()
    if (movers.length() > 0) {
      portfolioBox.addView(subLabel("What moved it today"))
      for (i in 0 until movers.length()) {
        val m = movers.getJSONObject(i)
        val usd = m.optNullableDouble("change24hUsd")
        val line = row().apply { minimumHeight = dp(36); gravity = Gravity.CENTER_VERTICAL }
        line.addView(logo(m.getString("mint"), m.optString("symbol"), size = 22), logoParams(22))
        line.addView(text(m.optString("symbol"), 14f, cText, bold = true).apply { maxLines = 1; ellipsize = TextUtils.TruncateAt.END }, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
        val spark = m.optJSONArray("spark")
        if (spark != null && spark.length() >= 2) {
          val values = (0 until spark.length()).map { spark.getDouble(it) }
          // Colour by today's change, like the number next to it; the line's own ends can disagree when CoinGecko returns fewer hours.
          val up = (usd ?: (values.last() - values.first())) >= 0
          line.addView(SparklineView(context, values, if (up) VERDICT_REAL else VERDICT_COPYCAT), LinearLayout.LayoutParams(dp(64), dp(22)).apply { marginEnd = dp(8) })
        }
        line.addView(num(usd?.let { fmtSignedMoney(it) } ?: "—", signColor(usd)).apply { textSize = 14f; minWidth = dp(64); gravity = Gravity.END })
        line.addView(num(fmtPct(m.optNullableDouble("change24hPct")), cMuted).apply { textSize = 12f; minWidth = dp(52); gravity = Gravity.END })
        val mint = m.getString("mint")
        line.setOnClickListener { open("peek://token/$mint") }
        portfolioBox.addView(line)
      }
    }

    val trades = p.optJSONArray("trades") ?: JSONArray()
    if (trades.length() > 0) {
      portfolioBox.addView(subLabel("Recent trades"))
      for (i in 0 until min(3, trades.length())) {
        val t = trades.getJSONObject(i)
        val buy = t.optString("kind") == "buy"
        val line = row().apply { minimumHeight = dp(32); gravity = Gravity.CENTER_VERTICAL }
        line.addView(text((if (buy) "Bought " else "Sold ") + t.optString("symbol"), 13f, cText), LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
        line.addView(num(t.optNullableDouble("usd")?.let { fmtMoney(it) } ?: "—", cText).apply { textSize = 13f })
        line.addView(num(timeAgo(t.optString("time")), cMuted).apply { textSize = 12f; minWidth = dp(40); gravity = Gravity.END })
        val tx = t.getString("tx")
        line.setOnClickListener { openLink(Uri.parse("https://solscan.io/tx/$tx")) }
        portfolioBox.addView(line)
      }
    }

    val leftOut = p.optJSONArray("leftOut")?.let { arr -> (0 until arr.length()).map { arr.getString(it) } } ?: emptyList()
    if (leftOut.isNotEmpty()) {
      portfolioBox.addView(text("Not counted: ${leftOut.joinToString(", ")} (worth more than all its pool liquidity).", 12f, cMuted).apply { setPadding(0, dp(4), 0, 0) })
    }

    if (missing.isNotEmpty()) {
      val names = missing.joinToString(", ") { when (it) { "pnl" -> "PnL"; "trades" -> "trades"; else -> it } }
      portfolioBox.addView(text("CoinGecko didn't return: $names.", 12f, cMuted).apply { setPadding(0, dp(4), 0, 0) })
    }
  }

  private fun pnlCell(title: String, value: Double?) = LinearLayout(context).apply {
    orientation = LinearLayout.VERTICAL
    background = box(cSurface, cBorder, 14)
    setPadding(dp(10), dp(8), dp(10), dp(8))
    addView(text(title, 11f, cMuted))
    addView(num(value?.let { fmtSignedMoney(it) } ?: "—", signColor(value)))
  }

  private fun subLabel(s: String) = text(s, 12f, cMuted, bold = true).apply { setPadding(0, dp(10), 0, dp(2)) }

  private fun signColor(n: Double?) = when {
    n == null || n == 0.0 -> cMuted
    n > 0 -> VERDICT_REAL
    else -> VERDICT_COPYCAT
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
      line.addView(logo(item.mint, item.symbol), logoParams())
      // Smaller numbers with gaps between them, so the name keeps room and the columns never touch.
      line.addView(text(item.symbol, 15f, cText, bold = true).apply { maxLines = 1; ellipsize = TextUtils.TruncateAt.END; minWidth = dp(48) }, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
      line.addView(num(fmtPrice(r?.optNullableDouble("priceUsd")), cText).apply { textSize = 13f }, gap(6))
      val ch = r?.optNullableDouble("change24hPct")
      line.addView(num(fmtPct(ch), if (ch == null) cMuted else if (ch >= 0) VERDICT_REAL else VERDICT_COPYCAT).apply { textSize = 12f; minWidth = dp(50); gravity = Gravity.END }, gap(10))
      line.addView(num(r?.optNullableDouble("liquidityUsd")?.let { fmtUsd(it) } ?: "", cMuted).apply { textSize = 12f; minWidth = dp(44); gravity = Gravity.END }, gap(10))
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
    // /check already says whether there's a logo; remember that answer either way.
    val imageUrl = c.optNullableString("imageUrl")
    if (imageUrl == null) TokenLogos.remember(context, mint, null)
    top.addView(logo(mint, symbol ?: "?", imageUrl, size = 28), logoParams(28))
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
  // A round logo that fills in when the image arrives; the first letter shows until then.
  private fun logo(mint: String, symbol: String, knownUrl: String? = null, size: Int = 24): View {
    val v = TokenLogoView(context, symbol, dp(size), cBorder, cText)
    TokenLogos.load(context, api, mint, knownUrl) { v.setLogo(it) }
    return v
  }

  private fun logoParams(size: Int = 24) = LinearLayout.LayoutParams(dp(size), dp(size)).apply { marginEnd = dp(10) }

  private fun gap(startDp: Int) = LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply { marginStart = dp(startDp) }

  private fun row() = LinearLayout(context).apply { orientation = LinearLayout.HORIZONTAL; setPadding(0, dp(4), 0, dp(4)) }

  // Window background: the graphite tint. Its rounded shape is also the shape of the window blur.
  fun windowBackground(): Drawable = GradientDrawable().apply { setColor(cBg); cornerRadius = dp(PANE_RADIUS_DP).toFloat() }

  // Light on the glass: a sheen down from the top edge, a glint along the bottom, and a bright hairline rim.
  private fun glassLight(): LayerDrawable {
    val radius = dp(PANE_RADIUS_DP).toFloat()
    val sheen = GradientDrawable(GradientDrawable.Orientation.TOP_BOTTOM, intArrayOf(cSheen, Color.TRANSPARENT, Color.TRANSPARENT, Color.argb(0x14, 0xF8, 0xF7, 0xF4))).apply { cornerRadius = radius }
    val rim = GradientDrawable().apply { setColor(Color.TRANSPARENT); setStroke(dp(1), cRim); cornerRadius = radius }
    return LayerDrawable(arrayOf(sheen, rim))
  }

  private fun box(fill: Int, stroke: Int, radius: Int = 16) = GradientDrawable().apply {
    setColor(fill); setStroke(dp(1), stroke); cornerRadius = dp(radius).toFloat()
  }

  private fun text(s: String, size: Float, color: Int, bold: Boolean = false) = TextView(context).apply {
    text = s; textSize = size; setTextColor(color)
    if (bold) setTypeface(typeface, Typeface.BOLD)
    // A faint shadow keeps text readable over whatever shows through the glass.
    setShadowLayer(dp(2).toFloat(), 0f, dp(1).toFloat(), 0x59000000)
  }

  // 15sp numbers with tabular figures.
  private fun num(s: String, color: Int) = TextView(context).apply {
    text = s; textSize = 15f; setTextColor(color); fontFeatureSettings = "tnum"; maxLines = 1; ellipsize = TextUtils.TruncateAt.END
  }

  private fun label(s: String) = text(s.uppercase(Locale.US), 11f, cMuted).apply { letterSpacing = 0.05f; setPadding(0, dp(12), 0, dp(4)) }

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
    minHeight = dp(42); minimumHeight = dp(42)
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
    const val PANE_RADIUS_DP = 32
    val MINT = Regex("[1-9A-HJ-NP-Za-km-z]{32,44}")
    const val VERDICT_REAL = 0xFF2FB463.toInt()
    const val VERDICT_RISKY = 0xFFE3A008.toInt()
    const val VERDICT_COPYCAT = 0xFFE5484D.toInt()
    const val VERDICT_UNKNOWN = 0xFF8A9099.toInt()

    const val MAX_PANEL_HOLDINGS = 5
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

    // Dust (more than zero but under a cent) reads "<$0.01" rather than a misleading "$0.00".
    fun fmtMoney(n: Double): String =
      if (n != 0.0 && abs(n) < 0.01) (if (n < 0) "\u2212" else "") + "<$0.01" else String.format(Locale.US, "$%,.2f", n)

    // "+$12.34" / "−$3.25" (a real minus sign); "±$0.00" when the move rounds to nothing.
    fun fmtSignedMoney(n: Double): String = when {
      n == 0.0 -> "\u00B1$0.00"
      // A real move that rounds to nothing still shows its direction.
      abs(n) < 0.005 -> (if (n < 0) "\u2212" else "+") + "<$0.01"
      else -> (if (n < 0) "\u2212" else "+") + String.format(Locale.US, "$%,.2f", abs(n))
    }

    // "5m", "3h", "2d" since an ISO-8601 UTC time; "" if it can't be read.
    fun timeAgo(iso: String, now: Long = System.currentTimeMillis()): String {
      val t = runCatching {
        java.text.SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss", Locale.US).apply { timeZone = java.util.TimeZone.getTimeZone("UTC") }.parse(iso.take(19))!!.time
      }.getOrNull() ?: return ""
      val mins = max(0L, (now - t) / 60_000)
      return when {
        mins < 60 -> "${mins}m"
        mins < 60 * 24 -> "${mins / 60}h"
        else -> "${mins / (60 * 24)}d"
      }
    }

    fun fmtPct(n: Double?): String = if (n == null) "—" else String.format(Locale.US, "%s%.2f%%", if (n >= 0) "+" else "", n)

    private fun JSONObject.optNullableDouble(key: String): Double? =
      if (!has(key) || isNull(key)) null else optDouble(key).takeIf { !it.isNaN() && abs(it) != Double.POSITIVE_INFINITY }

    private fun JSONObject.optNullableString(key: String): String? = if (!has(key) || isNull(key)) null else optString(key)
  }
}
