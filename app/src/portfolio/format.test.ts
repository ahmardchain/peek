import { describe, expect, it } from 'vitest'
import { fmtAmount, fmtMoney, fmtSignedMoney, timeAgo } from './format'

describe('portfolio formatting', () => {
  it('formats dollars with grouping', () => expect(fmtMoney(1284.5)).toBe('$1,284.50'))
  it('keeps zero as zero', () => expect(fmtMoney(0)).toBe('$0.00'))
  it('shows dust as under a cent', () => expect(fmtMoney(0.0031)).toBe('<$0.01'))
  it('signs gains and losses with a real minus', () => {
    expect(fmtSignedMoney(42.58)).toBe('+$42.58')
    expect(fmtSignedMoney(-37.14)).toBe('−$37.14')
  })
  it('shows a sub-cent move with its direction', () => {
    expect(fmtSignedMoney(-0.0004)).toBe('−<$0.01')
    expect(fmtSignedMoney(0.003)).toBe('+<$0.01')
  })
  it('shows no move as flat', () => expect(fmtSignedMoney(0)).toBe('±$0.00'))
  it('says how long ago', () => {
    const now = Date.parse('2026-12-13T12:00:00Z')
    expect(timeAgo('2026-12-13T11:55:00Z', now)).toBe('5m')
    expect(timeAgo('2026-12-13T09:00:00Z', now)).toBe('3h')
    expect(timeAgo('2026-12-11T12:00:00Z', now)).toBe('2d')
    expect(timeAgo('nope', now)).toBe('')
  })
  it('shortens big balances', () => {
    expect(fmtAmount(1_234_567)).toBe('1.23M')
    expect(fmtAmount(3400)).toBe('3,400')
    expect(fmtAmount(0.0042)).toBe('0.0042')
  })
})
