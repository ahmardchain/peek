// Converts between USD amounts and token base units without floating point drift in the result.

export function usdToBaseUnits(usd: number, priceUsd: number, decimals: number): string {
  if (!(usd > 0) || !(priceUsd > 0) || !Number.isInteger(decimals) || decimals < 0 || decimals > 18) {
    throw new Error('Cannot size the trade: missing price or decimals')
  }
  const tokens = usd / priceUsd
  // Work in fixed 9-digit precision, then scale to the token's decimals with BigInt.
  const scaled = BigInt(Math.floor(tokens * 1e9))
  const units = decimals >= 9 ? scaled * 10n ** BigInt(decimals - 9) : scaled / 10n ** BigInt(9 - decimals)
  if (units <= 0n) throw new Error('Amount too small')
  return units.toString()
}

export function formatUnits(base: string, decimals: number, maxFraction = 6): string {
  const neg = base.startsWith('-')
  const digits = (neg ? base.slice(1) : base).padStart(decimals + 1, '0')
  const whole = digits.slice(0, digits.length - decimals) || '0'
  let frac = decimals > 0 ? digits.slice(-decimals) : ''
  // Keep significant digits for tiny amounts, otherwise trim to maxFraction.
  const firstSig = frac.search(/[1-9]/)
  const keep = whole === '0' && firstSig >= maxFraction ? firstSig + 3 : maxFraction
  frac = frac.slice(0, keep).replace(/0+$/, '')
  const w = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',')
  return `${neg ? '-' : ''}${w}${frac ? `.${frac}` : ''}`
}

// Reads a typed dollar amount ("2.5", "$3", "1,50"). Returns NaN for anything that isn't a plain
// amount with at most two decimals, so the guardrails block it with "Enter an amount above $0."
export function parseUsdInput(text: string): number {
  const s = text.trim().replace(/^\$/, '').replace(',', '.').trim()
  if (!/^\d+(\.\d{0,2})?$|^\.\d{1,2}$/.test(s)) return NaN
  return Number(s)
}

// A buy amount in dollars: "$5" for whole amounts, "$2.50" otherwise.
export function formatBuyUsd(n: number): string {
  return Number.isInteger(n) ? `$${n}` : `$${n.toFixed(2)}`
}

// Reads a typed slippage percentage ("1", "0.5", "1,5%") as basis points (100 = 1%).
// Returns NaN for anything else; the guardrails then block it with the allowed range.
export function parseSlippageInput(text: string): number {
  const s = text.trim().replace(/%$/, '').replace(',', '.').trim()
  if (!/^\d+(\.\d{0,2})?$|^\.\d{1,2}$/.test(s)) return NaN
  return Math.round(Number(s) * 100)
}
