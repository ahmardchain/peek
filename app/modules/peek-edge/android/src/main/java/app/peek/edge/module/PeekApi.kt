package app.peek.edge.module

import android.content.Context
import android.os.Handler
import android.os.Looper
import okhttp3.Call
import okhttp3.Callback
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.Response
import org.json.JSONArray
import org.json.JSONObject
import java.io.IOException
import java.util.concurrent.TimeUnit

// Calls the Peek API (never CoinGecko or Jupiter directly) and delivers results on the main thread.
class PeekApi(private val baseUrl: String) {
  private val client = OkHttpClient.Builder().callTimeout(10, TimeUnit.SECONDS).build()
  private val main = Handler(Looper.getMainLooper())

  fun check(mint: String, done: (Result<JSONObject>) -> Unit) = get("/check/$mint", done) { JSONObject(it) }

  fun watch(mints: List<String>, done: (Result<JSONArray>) -> Unit) =
    get("/watch?mints=${mints.joinToString(",")}", done) { JSONArray(it) }

  fun portfolio(wallet: String, done: (Result<JSONObject>) -> Unit) = get("/portfolio/$wallet", done) { JSONObject(it) }

  private fun <T> get(path: String, done: (Result<T>) -> Unit, parse: (String) -> T) {
    if (baseUrl.isBlank()) {
      done(Result.failure(IOException("no_api_url")))
      return
    }
    val req = Request.Builder().url(baseUrl.trimEnd('/') + path).build()
    client.newCall(req).enqueue(object : Callback {
      override fun onFailure(call: Call, e: IOException) {
        main.post { done(Result.failure(e)) }
      }

      override fun onResponse(call: Call, response: Response) {
        val body = response.body?.string().orEmpty()
        val result = if (response.isSuccessful) {
          runCatching { parse(body) }
        } else {
          val code = runCatching { JSONObject(body).optString("error") }.getOrDefault("")
          Result.failure(IOException(code.ifBlank { "http_${response.code}" }))
        }
        response.close()
        main.post { done(result) }
      }
    })
  }
}

data class WatchItem(val mint: String, val symbol: String)

object PeekPrefs {
  private const val FILE = "peek_edge"
  private fun prefs(ctx: Context) = ctx.getSharedPreferences(FILE, Context.MODE_PRIVATE)

  fun apiUrl(ctx: Context) = prefs(ctx).getString("apiUrl", "") ?: ""
  fun side(ctx: Context) = if (prefs(ctx).getString("side", "right") == "left") EdgeGesture.Side.LEFT else EdgeGesture.Side.RIGHT
  fun handleHeightDp(ctx: Context) = prefs(ctx).getInt("handleHeightDp", 96)
  fun handleY(ctx: Context) = prefs(ctx).getInt("handleY", -1)
  fun setHandleY(ctx: Context, y: Int) = prefs(ctx).edit().putInt("handleY", y).apply()

  fun saveConfig(ctx: Context, apiUrl: String, side: String, handleHeightDp: Int) {
    prefs(ctx).edit().putString("apiUrl", apiUrl).putString("side", side).putInt("handleHeightDp", handleHeightDp).apply()
  }

  // The connected wallet's public address, set by the app; the panel reads its portfolio. Never a key.
  fun wallet(ctx: Context) = prefs(ctx).getString("wallet", null)
  fun setWallet(ctx: Context, address: String?) = prefs(ctx).edit().apply { if (address == null) remove("wallet") else putString("wallet", address) }.apply()

  fun watchlistJson(ctx: Context) = prefs(ctx).getString("watchlist", "[]") ?: "[]"
  fun setWatchlistJson(ctx: Context, json: String) = prefs(ctx).edit().putString("watchlist", json).apply()

  fun watchlist(ctx: Context): List<WatchItem> = runCatching {
    val arr = JSONArray(watchlistJson(ctx))
    (0 until arr.length()).map { i -> arr.getJSONObject(i).let { WatchItem(it.getString("mint"), it.optString("symbol", "")) } }
  }.getOrDefault(emptyList())

  fun addToWatchlist(ctx: Context, item: WatchItem) {
    val items = watchlist(ctx).filter { it.mint != item.mint } + item
    val arr = JSONArray()
    items.forEach { arr.put(JSONObject().put("mint", it.mint).put("symbol", it.symbol)) }
    setWatchlistJson(ctx, arr.toString())
  }
}
