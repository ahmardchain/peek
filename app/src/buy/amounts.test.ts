import { describe, expect, it } from 'vitest'
import { formatUnits, usdToBaseUnits } from './amounts'

describe('usdToBaseUnits', () => {
  it('sizes $5 of SOL at $200 as 0.025 SOL', () => {
    expect(usdToBaseUnits(5, 200, 9)).toBe('25000000')
  })
  it('sizes $1 of USDC', () => {
    expect(usdToBaseUnits(1, 1, 6)).toBe('1000000')
  })
  it('refuses to size without a price', () => {
    expect(() => usdToBaseUnits(5, 0, 9)).toThrow(/missing price/)
    expect(() => usdToBaseUnits(5, NaN, 9)).toThrow()
  })
})

describe('formatUnits', () => {
  it('formats whole and fractional amounts', () => {
    expect(formatUnits('25000000', 9)).toBe('0.025')
    expect(formatUnits('123456789000000', 5)).toBe('1,234,567,890')
    expect(formatUnits('1', 9)).toBe('0.000000001')
    expect(formatUnits('0', 6)).toBe('0')
  })
})
