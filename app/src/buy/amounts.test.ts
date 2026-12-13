import { describe, expect, it } from 'vitest'
import { formatBuyUsd, formatUnits, parseSlippageInput, parseUsdInput, usdToBaseUnits } from './amounts'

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

describe('parseUsdInput', () => {
  it.each([
    ['5', 5],
    ['2.5', 2.5],
    ['$3', 3],
    [' 1,50 ', 1.5],
    ['.75', 0.75],
    ['4.', 4],
  ])('reads %j as %d', (text, want) => expect(parseUsdInput(text)).toBe(want))

  it.each(['', 'abc', '1.234', '-2', '1e3', '$', '2..5'])('rejects %j', (text) => expect(parseUsdInput(text)).toBeNaN())
})

describe('formatBuyUsd', () => {
  it('shows cents only when there are some', () => {
    expect(formatBuyUsd(5)).toBe('$5')
    expect(formatBuyUsd(2.5)).toBe('$2.50')
  })
})

describe('parseSlippageInput', () => {
  it.each([
    ['1', 100],
    ['0.5', 50],
    ['1,5%', 150],
    ['.25', 25],
    ['3%', 300],
  ])('reads %j as %d bps', (text, want) => expect(parseSlippageInput(text)).toBe(want))

  it.each(['', 'abc', '0.125', '-1', '%'])('rejects %j', (text) => expect(parseSlippageInput(text)).toBeNaN())
})
