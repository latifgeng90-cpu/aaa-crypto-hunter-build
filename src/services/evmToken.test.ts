import { describe, expect, it } from 'vitest'
import { buildErc20TransferData, formatTokenUnits, getVerifiedToken, parseTokenAmount, VERIFIED_EVM_TOKENS } from './evmToken'

describe('EVM stablecoin transfer guard', () => {
  it('contains only issuer-published token contract addresses', () => {
    expect(VERIFIED_EVM_TOKENS).toHaveLength(4)
    expect(getVerifiedToken('USDT', 'ethereum').contract.toLowerCase()).toBe('0xdac17f958d2ee523a2206206994597c13d831ec7')
    expect(getVerifiedToken('USDC', 'ethereum').contract.toLowerCase()).toBe('0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48')
    expect(getVerifiedToken('USDT', 'avalanche').contract.toLowerCase()).toBe('0x9702230a8ea53601f5cd2dc00fdbc13d4df4a8c7')
    expect(getVerifiedToken('USDC', 'avalanche').contract.toLowerCase()).toBe('0xb97ef9ef8734c71904d8002f8b6bc66dd9c48a6e')
  })
  it('rejects token networks without a verified contract entry', () => {
    expect(() => getVerifiedToken('USDT', 'bsc')).toThrow()
    expect(() => getVerifiedToken('USDC', 'bsc')).toThrow()
  })
  it('encodes ERC-20 transfer calldata correctly', () => {
    expect(buildErc20TransferData('0x0000000000000000000000000000000000000001', 1n))
      .toBe('0xa9059cbb' + '0'.repeat(63) + '1' + '0'.repeat(63) + '1')
    expect(() => buildErc20TransferData('0x1234', 1n)).toThrow()
    expect(() => buildErc20TransferData('0x0000000000000000000000000000000000000001', 0n)).toThrow()
  })
  it('formats token balances without floating point rounding', () => {
    expect(formatTokenUnits(12345678n)).toBe('12.345678')
    expect(formatTokenUnits(1000000n)).toBe('1')
  })
  it('parses six-decimal token amounts exactly', () => {
    expect(parseTokenAmount('12.345678')).toBe(12345678n)
    expect(parseTokenAmount('0.000001')).toBe(1n)
    expect(() => parseTokenAmount('1.0000001')).toThrow()
    expect(() => parseTokenAmount('-1')).toThrow()
  })
})
