package app.peek.edge.module

import android.content.Context
import android.graphics.Canvas
import android.graphics.Paint
import android.graphics.Path
import android.view.View

// A small line of hourly closes (from CoinGecko OHLCV) for a token's last 24h. No axes: it shows the shape.
class SparklineView(context: Context, private val values: List<Double>, color: Int) : View(context) {
  private val paint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
    style = Paint.Style.STROKE
    strokeWidth = resources.displayMetrics.density * 1.5f
    strokeJoin = Paint.Join.ROUND
    strokeCap = Paint.Cap.ROUND
    this.color = color
  }
  private val path = Path()

  override fun onDraw(canvas: Canvas) {
    super.onDraw(canvas)
    if (values.size < 2) return
    val lo = values.min()
    val hi = values.max()
    val span = if (hi > lo) hi - lo else 1.0
    val pad = paint.strokeWidth
    val w = width - pad * 2
    val h = height - pad * 2
    path.reset()
    values.forEachIndexed { i, v ->
      val x = pad + w * i / (values.size - 1)
      // A flat line sits in the middle.
      val y = if (hi > lo) pad + h * (1 - ((v - lo) / span)).toFloat() else pad + h / 2
      if (i == 0) path.moveTo(x, y) else path.lineTo(x, y)
    }
    canvas.drawPath(path, paint)
  }
}
