// Money formatting for the portfolio. Same rules as the edge panel (EdgePanelView.fmtMoney / fmtSignedMoney).

// "$1,284.50". Dust (more than zero but under a cent) reads "<$0.01" rather than a misleading "$0.00".
export function fmtMoney(n: number): string {
  if (n !== 0 && Math.abs(n) < 0.01) return `${n < 0 ? '−' : ''}<$0.01`
  return `${n < 0 ? '−' : ''}$${Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

// "+$12.34" / "−$3.25" (a real minus sign); "±$0.00" when the move rounds to nothing.
export function fmtSignedMoney(n: number): string {
  if (n === 0) return '±$0.00'
  // A real move that rounds to nothing still shows its direction.
  if (Math.abs(n) < 0.005) return `${n < 0 ? '−' : '+'}<$0.01`
  return `${n < 0 ? '−' : '+'}$${Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

// "5m", "3h", "2d" since an ISO time; "" if it can't be read.
export function timeAgo(iso: string, now: number = Date.now()): string {
  const t = Date.parse(iso)
  if (!Number.isFinite(t)) return ''
  const mins = Math.max(0, Math.floor((now - t) / 60_000))
  if (mins < 60) return `${mins}m`
  if (mins < 60 * 24) return `${Math.floor(mins / 60)}h`
  return `${Math.floor(mins / (60 * 24))}d`
}

// "1.2M", "3,400", "0.0042": a token balance, short enough for a row.
export function fmtAmount(n: number): string {
  const a = Math.abs(n)
  if (a >= 1e9) return `${(n / 1e9).toFixed(2)}B`
  if (a >= 1e6) return `${(n / 1e6).toFixed(2)}M`
  if (a >= 1) return n.toLocaleString('en-US', { maximumFractionDigits: 2 })
  if (a === 0) return '0'
  return n.toPrecision(2)
}
