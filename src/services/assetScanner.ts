export type AssetNetwork =
  | 'ethereum' | 'optimism' | 'base' | 'arbitrum'
  | 'polygon' | 'gnosis' | 'scroll' | 'zksync' | 'bsc' | 'avalanche' | 'bitcoin' | 'solana' | 'litecoin' | 'xrp' | `chain-${string}`

export type DiscoveredAsset = {
  network: AssetNetwork
  networkLabel: string
  symbol: string
  name: string
  contractAddress?: string
  balance: string
  source: 'native-rpc' | 'explorer-token-index' | 'routescan-index' | 'bitcoin-explorer' | 'solana-rpc' | 'litecoin-explorer' | 'xrp-rpc'
}

type NetworkConfig = {
  label: string
  rpc: string
  native: string
  explorer?: string
}

const NETWORKS: Record<Exclude<AssetNetwork, 'bitcoin' | 'solana' | 'litecoin' | 'xrp' | `chain-${string}`>, NetworkConfig> = {
  ethereum: { label: 'Ethereum', rpc: 'https://ethereum-rpc.publicnode.com', native: 'ETH', explorer: 'https://eth.blockscout.com' },
  optimism: { label: 'Optimism', rpc: 'https://optimism-rpc.publicnode.com', native: 'ETH', explorer: 'https://optimism.blockscout.com' },
  base: { label: 'Base', rpc: 'https://base-rpc.publicnode.com', native: 'ETH', explorer: 'https://base.blockscout.com' },
  arbitrum: { label: 'Arbitrum One', rpc: 'https://arbitrum-one-rpc.publicnode.com', native: 'ETH', explorer: 'https://arbitrum.blockscout.com' },
  polygon: { label: 'Polygon PoS', rpc: 'https://polygon-bor-rpc.publicnode.com', native: 'POL', explorer: 'https://polygon.blockscout.com' },
  gnosis: { label: 'Gnosis Chain', rpc: 'https://gnosis-rpc.publicnode.com', native: 'xDAI', explorer: 'https://gnosis.blockscout.com' },
  scroll: { label: 'Scroll', rpc: 'https://scroll-rpc.publicnode.com', native: 'ETH', explorer: 'https://scroll.blockscout.com' },
  zksync: { label: 'zkSync Era', rpc: 'https://mainnet.era.zksync.io', native: 'ETH', explorer: 'https://zksync.blockscout.com' },
  bsc: { label: 'BNB Smart Chain', rpc: 'https://bsc-rpc.publicnode.com', native: 'BNB' },
  avalanche: { label: 'Avalanche C-Chain', rpc: 'https://avalanche-c-chain-rpc.publicnode.com', native: 'AVAX' }
}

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

type ExplorerToken = {
  value?: string
  token?: {
    address_hash?: string
    decimals?: string | null
    symbol?: string | null
    name?: string | null
    type?: string
  }
}
type ExplorerTokenPage = { items?: ExplorerToken[]; next_page_params?: Record<string, string | number | null> | null }

async function scanExplorerTokens(
  network: AssetNetwork,
  config: NetworkConfig,
  wallet: string
): Promise<DiscoveredAsset[]> {
  const assets: DiscoveredAsset[] = []
  let next: Record<string, string | number | null> | null = null
  // Bound requests per chain; avoid unbounded pagination on mobile data.
  for (let page = 0; page < 5; page++) {
    const url = new URL(config.explorer + '/api/v2/addresses/' + wallet + '/tokens')
    url.searchParams.set('type', 'ERC-20')
    if (next) {
      for (const [key, value] of Object.entries(next)) {
        if (value !== null && value !== undefined) url.searchParams.set(key, String(value))
      }
    }
    const response = await fetch(url.toString(), { headers: { accept: 'application/json' } })
    if (!response.ok) throw new Error('Indeks token ' + response.status)
    const payload = await response.json() as ExplorerTokenPage
    for (const item of payload.items ?? []) {
      const token = item.token
      const decimals = Number(token?.decimals)
      const raw = item.value
      if (!token || !raw || !/^\d+$/.test(raw) || !Number.isInteger(decimals) || decimals < 0 || decimals > 255) continue
      if (BigInt(raw) <= 0n) continue
      assets.push({
        network,
        networkLabel: config.label,
        symbol: (token.symbol || 'TOKEN').trim().slice(0, 24),
        name: (token.name || 'Token tidak bernama').trim().slice(0, 80),
        contractAddress: token.address_hash,
        balance: quantityToDecimal(raw, decimals),
        source: 'explorer-token-index'
      })
    }
    next = payload.next_page_params ?? null
    if (!next || !payload.items?.length) break
  }
  return assets
}

type RoutescanHolding = {
  chainId?: string
  tokenAddress?: string
  tokenName?: string
  tokenSymbol?: string
  tokenDecimals?: number
  tokenQuantity?: string
}
type RoutescanHoldingsPage = { items?: RoutescanHolding[]; link?: { next?: string } }

const ROUTESCAN_CHAIN_LABELS: Record<string, { network: AssetNetwork; label: string }> = {
  '1': { network: 'ethereum', label: 'Ethereum' },
  '10': { network: 'optimism', label: 'Optimism' },
  '56': { network: 'bsc', label: 'BNB Smart Chain' },
  '100': { network: 'gnosis', label: 'Gnosis Chain' },
  '137': { network: 'polygon', label: 'Polygon PoS' },
  '324': { network: 'zksync', label: 'zkSync Era' },
  '8453': { network: 'base', label: 'Base' },
  '42161': { network: 'arbitrum', label: 'Arbitrum One' },
  '43114': { network: 'avalanche', label: 'Avalanche C-Chain' },
  '534352': { network: 'scroll', label: 'Scroll' }
}

async function scanRoutescanAllEvmTokens(wallet: string): Promise<DiscoveredAsset[]> {
  const assets: DiscoveredAsset[] = []
  let next: string | undefined
  // Routescan's documented "all" endpoint searches every EVM chain it indexes.
  for (let page = 0; page < 5; page++) {
    const url = new URL('https://api.routescan.io/v2/network/mainnet/evm/all/address/' + wallet + '/erc20-holdings')
    url.searchParams.set('limit', '100')
    if (next) url.searchParams.set('next', next)
    const response = await fetch(url.toString(), { headers: { accept: 'application/json' } })
    if (!response.ok) throw new Error('Routescan HTTP ' + response.status)
    const payload = await response.json() as RoutescanHoldingsPage
    for (const item of payload.items ?? []) {
      const raw = item.tokenQuantity
      const decimals = item.tokenDecimals
      const chainId = item.chainId
      const address = item.tokenAddress
      if (!raw || !/^\d+$/.test(raw) || BigInt(raw) <= 0n ||
          !Number.isInteger(decimals) || (decimals as number) < 0 || (decimals as number) > 255 ||
          !chainId || !address || !/^0x[a-fA-F0-9]{40}$/.test(address)) continue
      const known = ROUTESCAN_CHAIN_LABELS[chainId]
      assets.push({
        network: known?.network ?? (`chain-${chainId}` as AssetNetwork),
        networkLabel: known?.label ?? `EVM Chain ${chainId}`,
        symbol: (item.tokenSymbol || 'TOKEN').trim().slice(0, 24),
        name: (item.tokenName || 'Token tidak bernama').trim().slice(0, 80),
        contractAddress: address,
        balance: quantityToDecimal(raw, decimals as number),
        source: 'routescan-index'
      })
    }
    next = payload.link?.next
    if (!next || !payload.items?.length) break
  }
  return assets
}

export function isSolanaAddress(value: string): boolean {
  const text = value.trim()
  return /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(text)
}

export function isBitcoinAddress(value: string): boolean {
  const text = value.trim()
  return /^(bc1[ac-hj-np-z02-9]{11,71}|[13][a-km-zA-HJ-NP-Z1-9]{25,34})$/.test(text)
}

async function scanSolanaNative(address: string): Promise<DiscoveredAsset[]> {
  const response = await fetch('https://api.mainnet-beta.solana.com', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'getBalance', params: [address, { commitment: 'confirmed' }] })
  })
  if (!response.ok) throw new Error('Solana RPC HTTP ' + response.status)
  const payload = await response.json() as { result?: { value?: number }; error?: { message?: string } }
  if (payload.error) throw new Error(payload.error.message || 'Solana RPC gagal')
  const lamports = payload.result?.value
  if (typeof lamports !== 'number' || !Number.isSafeInteger(lamports) || lamports < 0) throw new Error('Respons baki SOL tidak sah')
  if (lamports === 0) return []
  return [{
    network: 'solana' as AssetNetwork,
    networkLabel: 'Solana',
    symbol: 'SOL',
    name: 'Solana',
    balance: quantityToDecimal(String(lamports), 9),
    source: 'solana-rpc'
  }]
}


async function scanSolanaTokens(address: string): Promise<DiscoveredAsset[]> {
  const response = await fetch('https://api.mainnet-beta.solana.com', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      jsonrpc: '2.0', id: 2, method: 'getTokenAccountsByOwner',
      params: [address, { programId: 'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA' }, { encoding: 'jsonParsed', commitment: 'confirmed' }]
    })
  })
  if (!response.ok) throw new Error('Solana token RPC HTTP ' + response.status)
  const payload = await response.json() as {
    result?: { value?: Array<{ account?: { data?: { parsed?: { info?: {
      mint?: string
      tokenAmount?: { amount?: string; decimals?: number; uiAmountString?: string }
    } } } } }> }
    error?: { message?: string }
  }
  if (payload.error) throw new Error(payload.error.message || 'Solana token RPC gagal')
  const assets: DiscoveredAsset[] = []
  for (const row of payload.result?.value ?? []) {
    const info = row.account?.data?.parsed?.info
    const amount = info?.tokenAmount
    const mint = info?.mint
    const rawAmount = amount?.amount
    if (!mint || !amount || !rawAmount || !/^\d+$/.test(rawAmount) || !Number.isInteger(amount.decimals) || (amount.decimals as number) < 0 || (amount.decimals as number) > 18) continue
    if (BigInt(rawAmount) <= 0n) continue
    assets.push({
      network: 'solana',
      networkLabel: 'Solana',
      symbol: 'SPL',
      name: 'Token SPL · ' + mint,
      contractAddress: mint,
      balance: amount.uiAmountString ?? quantityToDecimal(rawAmount, amount.decimals as number),
      source: 'solana-rpc'
    })
  }
  return assets
}

async function scanBitcoinNative(address: string): Promise<DiscoveredAsset[]> {
  const response = await fetch('https://blockstream.info/api/address/' + encodeURIComponent(address))
  if (!response.ok) throw new Error('Blockstream HTTP ' + response.status)
  const payload = await response.json() as {
    chain_stats?: { funded_txo_sum?: number; spent_txo_sum?: number }
    mempool_stats?: { funded_txo_sum?: number; spent_txo_sum?: number }
  }
  const chain = payload.chain_stats ?? {}
  const mempool = payload.mempool_stats ?? {}
  const sats = (chain.funded_txo_sum ?? 0) - (chain.spent_txo_sum ?? 0) +
    (mempool.funded_txo_sum ?? 0) - (mempool.spent_txo_sum ?? 0)
  if (!Number.isSafeInteger(sats) || sats < 0) throw new Error('Respons baki BTC tidak sah')
  if (sats === 0) return []
  return [{
    network: 'bitcoin' as AssetNetwork,
    networkLabel: 'Bitcoin',
    symbol: 'BTC',
    name: 'Bitcoin',
    balance: quantityToDecimal(String(sats), 8),
    source: 'bitcoin-explorer'
  }]
}


export function isLitecoinAddress(value: string): boolean {
  return /^[LM3][a-km-zA-HJ-NP-Z1-9]{25,34}$/.test(value.trim()) || /^ltc1[ac-hj-np-z02-9]{11,71}$/.test(value.trim())
}

export function isXrpAddress(value: string): boolean {
  return /^r[1-9A-HJ-NP-Za-km-z]{24,34}$/.test(value.trim())
}

async function scanLitecoinNative(address: string): Promise<DiscoveredAsset[]> {
  const response = await fetch('https://api.blockcypher.com/v1/ltc/main/addrs/' + encodeURIComponent(address) + '/balance')
  if (!response.ok) throw new Error('Litecoin explorer HTTP ' + response.status)
  const payload = await response.json() as { final_balance?: number; balance?: number }
  const litoshis = payload.final_balance ?? payload.balance
  if (!Number.isSafeInteger(litoshis) || (litoshis as number) < 0) throw new Error('Respons baki LTC tidak sah')
  if (litoshis === 0) return []
  return [{ network: 'litecoin' as AssetNetwork, networkLabel: 'Litecoin', symbol: 'LTC', name: 'Litecoin', balance: quantityToDecimal(String(litoshis), 8), source: 'litecoin-explorer' }]
}

async function scanXrpNative(address: string): Promise<DiscoveredAsset[]> {
  const response = await fetch('https://xrplcluster.com/', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ method: 'account_info', params: [{ account: address, ledger_index: 'validated' }] })
  })
  if (!response.ok) throw new Error('XRPL RPC HTTP ' + response.status)
  const payload = await response.json() as { result?: { account_data?: { Balance?: string } }; error?: string }
  if (payload.error) throw new Error(payload.error)
  const drops = payload.result?.account_data?.Balance
  if (typeof drops !== 'string' || !/^\d+$/.test(drops)) {
    if ((payload as { result?: { error?: string } }).result?.error === 'actNotFound') return []
    throw new Error('Respons baki XRP tidak sah atau akaun belum wujud')
  }
  if (BigInt(drops) <= 0n) return []
  return [{ network: 'xrp' as AssetNetwork, networkLabel: 'XRP Ledger', symbol: 'XRP', name: 'XRP', balance: quantityToDecimal(drops, 6), source: 'xrp-rpc' }]
}

export async function scanOwnedOtherAssets(addresses: { bitcoin?: string; solana?: string; litecoin?: string; xrp?: string }): Promise<{ assets: DiscoveredAsset[]; warnings: string[] }> {
  const assets: DiscoveredAsset[] = []
  const warnings: string[] = []
  const bitcoin = addresses.bitcoin?.trim()
  const solana = addresses.solana?.trim()
  const litecoin = addresses.litecoin?.trim()
  const xrp = addresses.xrp?.trim()
  if (bitcoin) {
    if (!isBitcoinAddress(bitcoin)) warnings.push('Alamat Bitcoin tidak sah.')
    else { try { assets.push(...await scanBitcoinNative(bitcoin)) } catch (error) { warnings.push('Bitcoin: ' + (error instanceof Error ? error.message : 'gagal dibaca')) } }
  }
  if (solana) {
    if (!isSolanaAddress(solana)) warnings.push('Alamat Solana tidak sah.')
    else {
      try { assets.push(...await scanSolanaNative(solana)); assets.push(...await scanSolanaTokens(solana)) }
      catch (error) { warnings.push('Solana: ' + (error instanceof Error ? error.message : 'gagal dibaca')) }
    }
  }
  if (litecoin) {
    if (!isLitecoinAddress(litecoin)) warnings.push('Alamat Litecoin tidak sah.')
    else { try { assets.push(...await scanLitecoinNative(litecoin)) } catch (error) { warnings.push('Litecoin: ' + (error instanceof Error ? error.message : 'gagal dibaca')) } }
  }
  if (xrp) {
    if (!isXrpAddress(xrp)) warnings.push('Alamat XRP tidak sah.')
    else { try { assets.push(...await scanXrpNative(xrp)) } catch (error) { warnings.push('XRP Ledger: ' + (error instanceof Error ? error.message : 'gagal dibaca')) } }
  }
  return { assets, warnings }
}

export async function scanOwnedEvmAssets(address: string): Promise<{ assets: DiscoveredAsset[]; warnings: string[] }> {
  const wallet = address.trim()
  if (!isEvmAddress(wallet) || /^0x0{40}$/i.test(wallet)) throw new Error('Masukkan alamat awam EVM milik anda yang sah.')
  const assets: DiscoveredAsset[] = []
  const warnings: string[] = []
  try {
    assets.push(...await scanRoutescanAllEvmTokens(wallet))
  } catch (error) {
    warnings.push('Routescan multi-chain token index: ' + (error instanceof Error ? error.message : 'gagal dibaca'))
  }
  await Promise.all((Object.entries(NETWORKS) as [AssetNetwork, NetworkConfig][]).map(async ([network, config]) => {
    try {
      const balance = await rpc(config.rpc, 'eth_getBalance', [wallet, 'latest'])
      if (BigInt(balance) > 0n) assets.push({
        network, networkLabel: config.label, symbol: config.native, name: config.native,
        balance: quantityToDecimal(balance, 18), source: 'native-rpc'
      })
    } catch (error) {
      warnings.push(config.label + ' coin utama: ' + (error instanceof Error ? error.message : 'gagal dibaca'))
    }
    // Never query an unrelated explorer: token indexing must match the selected chain.
    if (!config.explorer) {
      warnings.push(config.label + ' token: belum disambungkan kepada indeks token yang sah untuk rangkaian ini; baki coin utama sahaja diperiksa.')
    } else {
      try {
        assets.push(...await scanExplorerTokens(network, config, wallet))
      } catch (error) {
        warnings.push(config.label + ' token: ' + (error instanceof Error ? error.message : 'gagal dibaca'))
      }
    }
  }))
  return { assets, warnings }
}
