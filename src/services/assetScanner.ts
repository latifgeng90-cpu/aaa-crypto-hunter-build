export type AssetNetwork = 'ethereum' | 'bsc' | 'avalanche'

export type DiscoveredAsset = {
  network: AssetNetwork
  networkLabel: string
  symbol: string
  name: string
  contractAddress?: string
  balance: string
  source: 'native-rpc' | 'erc20-rpc'
}

const NETWORKS: Record<AssetNetwork, { label: string; rpc: string; native: string }> = {
  ethereum: { label: 'Ethereum', rpc: 'https://ethereum-rpc.publicnode.com', native: 'ETH' },
  bsc: { label: 'BNB Smart Chain', rpc: 'https://bsc-rpc.publicnode.com', native: 'BNB' },
  avalanche: { label: 'Avalanche C-Chain', rpc: 'https://avalanche-c-chain-rpc.publicnode.com', native: 'AVAX' }
}

const TOKENS = [
  { network: 'ethereum' as const, symbol: 'USDT', name: 'Tether USD', address: '0xdAC17F958D2ee523a2206206994597C13D831ec7', decimals: 6 },
  { network: 'ethereum' as const, symbol: 'USDC', name: 'USD Coin', address: '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48', decimals: 6 },
  { network: 'avalanche' as const, symbol: 'USDT', name: 'Tether USD', address: '0x9702230a8ea53601f5cd2dc00fdbc13d4df4a8c7', decimals: 6 },
  { network: 'avalanche' as const, symbol: 'USDC', name: 'USD Coin', address: '0xB97EF9Ef8734C71904D8002F8b6Bc66Dd9c48a6E', decimals: 6 },
  { network: 'bsc' as const, symbol: 'USDT', name: 'Tether USD', address: '0x55d398326f99059fF775485246999027B3197955', decimals: 18 }
]

export function isEvmAddress(value: string): boolean {
  return /^0x[a-fA-F0-9]{40}$/.test(value.trim())
}

function quantityToDecimal(quantity: string, decimals: number): string {
  const raw = BigInt(quantity)
  const base = 10n ** BigInt(decimals)
  const whole = raw / base
  const fraction = (raw % base).toString().padStart(decimals, '0').replace(/0+$/, '')
  return fraction ? whole.toString() + '.' + fraction : whole.toString()
}

async function rpc(rpcUrl: string, method: string, params: unknown[]): Promise<string> {
  const response = await fetch(rpcUrl, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params })
  })
  if (!response.ok) throw new Error('RPC tidak tersedia (' + response.status + ')')
  const payload = await response.json() as { result?: string; error?: { message?: string } }
  if (payload.error) throw new Error(payload.error.message || 'Ralat RPC')
  if (typeof payload.result !== 'string') throw new Error('Respons RPC tidak sah')
  return payload.result
}

export async function scanOwnedEvmAssets(address: string): Promise<{ assets: DiscoveredAsset[]; warnings: string[] }> {
  const wallet = address.trim()
  if (!isEvmAddress(wallet) || /^0x0{40}$/i.test(wallet)) throw new Error('Masukkan alamat awam EVM milik anda yang sah.')
  const assets: DiscoveredAsset[] = []
  const warnings: string[] = []
  await Promise.all((Object.entries(NETWORKS) as [AssetNetwork, typeof NETWORKS[AssetNetwork]][]).map(async ([network, config]) => {
    try {
      const balance = await rpc(config.rpc, 'eth_getBalance', [wallet, 'latest'])
      const amount = quantityToDecimal(balance, 18)
      if (BigInt(balance) > 0n) assets.push({ network, networkLabel: config.label, symbol: config.native, name: config.native, balance: amount, source: 'native-rpc' })
    } catch (error) { warnings.push(config.label + ': ' + (error instanceof Error ? error.message : 'gagal dibaca')) }
  }))
  await Promise.all(TOKENS.map(async token => {
    try {
      const config = NETWORKS[token.network]
      const data = '0x70a08231' + wallet.slice(2).toLowerCase().padStart(64, '0')
      const raw = await rpc(config.rpc, 'eth_call', [{ to: token.address, data }, 'latest'])
      const amount = quantityToDecimal(raw, token.decimals)
      if (BigInt(raw) > 0n) assets.push({ network: token.network, networkLabel: config.label, symbol: token.symbol, name: token.name, contractAddress: token.address, balance: amount, source: 'erc20-rpc' })
    } catch (error) { warnings.push(token.network + ' ' + token.symbol + ': ' + (error instanceof Error ? error.message : 'gagal dibaca')) }
  }))
  return { assets, warnings }
}
