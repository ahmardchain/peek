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
