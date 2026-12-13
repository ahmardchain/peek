package app.peek.edge.module

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Outline
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.os.Handler
import android.os.Looper
import android.util.LruCache
import android.view.Gravity
import android.view.View
import android.view.ViewOutlineProvider
import android.widget.FrameLayout
import android.widget.ImageView
import android.widget.TextView
import okhttp3.Call
import okhttp3.Callback
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.Response
import org.json.JSONObject
import java.io.IOException
import java.util.Locale
import java.util.concurrent.TimeUnit

// Token logos for the panel. The logo URL comes from the Peek API's /check (CoinGecko's image), and
// is remembered per mint so each token is looked up once. Images are decoded small and kept in memory.
object TokenLogos {
  private val client = OkHttpClient.Builder().callTimeout(10, TimeUnit.SECONDS).build()
  private val main = Handler(Looper.getMainLooper())
  private val bitmaps = LruCache<String, Bitmap>(64)
  private val waiting = HashMap<String, MutableList<(Bitmap?) -> Unit>>()
  private const val PREFS = "peek_edge"
  private const val KEY = "logoUrls"
  // Stored for a mint with no logo, so it isn't looked up again on every panel open.
  private const val NONE = ""

  fun remember(ctx: Context, mint: String, url: String?) {
    val prefs = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
    val map = runCatching { JSONObject(prefs.getString(KEY, "{}") ?: "{}") }.getOrDefault(JSONObject())
    map.put(mint, url ?: NONE)
    // Keep the map small: drop the oldest entries past 200 tokens.
    while (map.length() > 200) map.remove(map.keys().next())
    prefs.edit().putString(KEY, map.toString()).apply()
  }

  private fun stored(ctx: Context, mint: String): String? {
    val raw = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString(KEY, "{}") ?: "{}"
    val map = runCatching { JSONObject(raw) }.getOrNull() ?: return null
    return if (map.has(mint)) map.optString(mint) else null
  }

  // Calls done with the logo, or null when there is none or it failed. Always on the main thread.
  fun load(ctx: Context, api: PeekApi, mint: String, knownUrl: String?, done: (Bitmap?) -> Unit) {
    if (knownUrl != null) {
      remember(ctx, mint, knownUrl)
      return fetch(knownUrl, done)
    }
    val saved = stored(ctx, mint)
    when {
      saved == NONE -> done(null)
      saved != null -> fetch(saved, done)
      else -> api.check(mint) { result ->
        val url = result.getOrNull()?.let { if (it.isNull("imageUrl")) null else it.optString("imageUrl").ifBlank { null } }
        // Only remember a definite answer; a failed lookup is tried again next time.
        if (result.isSuccess) remember(ctx, mint, url)
        if (url == null) done(null) else fetch(url, done)
      }
    }
  }

  private fun fetch(url: String, done: (Bitmap?) -> Unit) {
    bitmaps.get(url)?.let { return done(it) }
    val list = waiting[url]
    if (list != null) { list.add(done); return }
    waiting[url] = mutableListOf(done)
    val req = runCatching { Request.Builder().url(url).build() }.getOrNull() ?: return finish(url, null)
    client.newCall(req).enqueue(object : Callback {
      override fun onFailure(call: Call, e: IOException) {
        main.post { finish(url, null) }
      }

      override fun onResponse(call: Call, response: Response) {
        val bytes = response.use { if (it.isSuccessful) it.body?.bytes() else null }
        val bmp = bytes?.let { decodeSmall(it, 96) }
        main.post { finish(url, bmp) }
      }
    })
  }

  private fun finish(url: String, bmp: Bitmap?) {
    if (bmp != null) bitmaps.put(url, bmp)
    waiting.remove(url)?.forEach { it(bmp) }
  }

  private fun decodeSmall(bytes: ByteArray, targetPx: Int): Bitmap? {
    val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
    BitmapFactory.decodeByteArray(bytes, 0, bytes.size, bounds)
    val opts = BitmapFactory.Options().apply { inSampleSize = sampleSize(bounds.outWidth, bounds.outHeight, targetPx) }
    return BitmapFactory.decodeByteArray(bytes, 0, bytes.size, opts)
  }

  // Largest power of two that keeps both sides at or above the target size.
  fun sampleSize(width: Int, height: Int, targetPx: Int): Int {
    if (width <= 0 || height <= 0 || targetPx <= 0) return 1
    var s = 1
    while (width / (s * 2) >= targetPx && height / (s * 2) >= targetPx) s *= 2
    return s
  }
}

// A round token logo. Shows the symbol's first letter until (or unless) the image loads.
class TokenLogoView(ctx: Context, symbol: String, sizePx: Int, fill: Int, textColor: Int) : FrameLayout(ctx) {
  private val image = ImageView(ctx).apply {
    scaleType = ImageView.ScaleType.CENTER_CROP
    visibility = View.GONE
    outlineProvider = object : ViewOutlineProvider() {
      override fun getOutline(view: View, outline: Outline) = outline.setOval(0, 0, view.width, view.height)
    }
    clipToOutline = true
  }

  init {
    background = GradientDrawable().apply { shape = GradientDrawable.OVAL; setColor(fill) }
    addView(TextView(ctx).apply {
      text = symbol.trim().take(1).uppercase(Locale.US)
      setTextColor(textColor)
      textSize = sizePx / resources.displayMetrics.scaledDensity * 0.45f
      typeface = Typeface.DEFAULT_BOLD
      gravity = Gravity.CENTER
    }, LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.MATCH_PARENT))
    addView(image, LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.MATCH_PARENT))
    contentDescription = "$symbol logo"
  }

  fun setLogo(bmp: Bitmap?) {
    if (bmp == null) return
    image.setImageBitmap(bmp)
    image.visibility = View.VISIBLE
  }
}
