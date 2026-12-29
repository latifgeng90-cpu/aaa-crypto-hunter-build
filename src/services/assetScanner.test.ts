import { describe, expect, it } from 'vitest'
import { isEvmAddress, isBitcoinAddress, isSolanaAddress, isLitecoinAddress, isXrpAddress } from './assetScanner'

describe('wallet address validation', () => {
  it('accepts valid-format EVM addresses and trims whitespace', () => {
    expect(isEvmAddress('0x1234567890abcdef1234567890abcdef12345678')).toBe(true)
    expect(isEvmAddress('  0xABCDEF1234567890ABCDEF1234567890ABCDEF12  ')).toBe(true)
  })
  it('rejects malformed EVM addresses', () => {
    expect(isEvmAddress('1234567890abcdef1234567890abcdef12345678')).toBe(false)
    expect(isEvmAddress('0x1234')).toBe(false)
    expect(isEvmAddress('0x1234567890abcdef1234567890abcdef1234567z')).toBe(false)
  })
  it('accepts common Bitcoin address formats and rejects invalid strings', () => {
    expect(isBitcoinAddress('1BoatSLRHtKNngkdXEeobR76b53LETtpyT')).toBe(true)
    expect(isBitcoinAddress('3J98t1WpEZ73CNmQviecrnyiWrnqRhWNLy')).toBe(true)
    expect(isBitcoinAddress('bc1qw508d6qejxtdg4y5r3zarvary0c5xw7kygt080')).toBe(true)
    expect(isBitcoinAddress('not-a-bitcoin-address')).toBe(false)
  })
  it('accepts common Litecoin address formats and rejects invalid strings', () => {
    expect(isLitecoinAddress('LTC1fake')).toBe(false)
    expect(isLitecoinAddress('Labc123456789ABCDEFGHJKLMNPQRSTUVWXYZ')).toBe(true)
    expect(isLitecoinAddress('not-litecoin')).toBe(false)
  })
  it('validates XRP classic address shape', () => {
    expect(isXrpAddress('rHb9CJAWyB4rj91VRWn96DkukG4bwdtyTh')).toBe(true)
    expect(isXrpAddress('not-xrp')).toBe(false)
  })
  it('accepts base58-shaped Solana addresses and rejects invalid strings', () => {
    expect(isSolanaAddress('11111111111111111111111111111111')).toBe(true)
    expect(isSolanaAddress('0OIl-invalid-address')).toBe(false)
    expect(isSolanaAddress('short')).toBe(false)
  })
})
