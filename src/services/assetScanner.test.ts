import { describe, expect, it } from 'vitest'
import { isEvmAddress } from './assetScanner'

describe('isEvmAddress', () => {
  it('accepts a 20-byte hexadecimal EVM address', () => {
    expect(isEvmAddress('0x1234567890abcdef1234567890abcdef12345678')).toBe(true)
  })

  it('accepts uppercase hexadecimal characters', () => {
    expect(isEvmAddress('0xABCDEF1234567890ABCDEF1234567890ABCDEF12')).toBe(true)
  })

  it('rejects an address with an invalid prefix or length', () => {
    expect(isEvmAddress('1234567890abcdef1234567890abcdef12345678')).toBe(false)
    expect(isEvmAddress('0x1234')).toBe(false)
    expect(isEvmAddress('0x1234567890abcdef1234567890abcdef1234567z')).toBe(false)
  })

  it('trims surrounding whitespace', () => {
    expect(isEvmAddress('  0x1234567890abcdef1234567890abcdef12345678  ')).toBe(true)
  })
})
