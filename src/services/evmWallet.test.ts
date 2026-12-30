import { describe, expect, it } from 'vitest'
import { formatNativeAmount, getNetwork, isSameEvmAddress, isValidEvmAddress, parseNativeAmount } from './evmWallet'

describe('EVM native transfer helpers', () => {
  it('parses decimal native coin amounts exactly', () => {
    expect(parseNativeAmount('1.25')).toBe(1250000000000000000n)
    expect(parseNativeAmount('0.00000001')).toBe(10000000000n)
  })
  it('rejects malformed or over-precision amounts', () => {
    expect(() => parseNativeAmount('-1')).toThrow()
    expect(() => parseNativeAmount('1e-5')).toThrow()
    expect(() => parseNativeAmount('0.0000000000000000001')).toThrow()
  })
  it('formats a native coin amount for display', () => {
    expect(formatNativeAmount(1250000000000000000n)).toBe('1.25')
    expect(formatNativeAmount(500000000000n)).toBe('0.0000005')
  })
  it('validates EVM recipient address shape', () => {
    expect(isValidEvmAddress('0x0000000000000000000000000000000000000001')).toBe(true)
    expect(isValidEvmAddress('0x1234')).toBe(false)
  })
  it('compares EVM addresses without case sensitivity', () => {
    expect(isSameEvmAddress('0xAbC', '0xaBc')).toBe(true)
    expect(isSameEvmAddress('0xabc', '0xdef')).toBe(false)
  })
  it('only enables the three supported native networks', () => {
    expect(getNetwork('ETH').chainId).toBe(1)
    expect(getNetwork('BNB').chainId).toBe(56)
    expect(getNetwork('AVAX').chainId).toBe(43114)
    expect(() => getNetwork('BTC')).toThrow()
    expect(() => getNetwork('USDT')).toThrow()
  })
})
