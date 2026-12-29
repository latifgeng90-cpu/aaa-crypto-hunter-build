export type EvmNetwork = {
  id: string
  name: string
  chainId: number
  nativeSymbol: 'ETH' | 'BNB' | 'AVAX'
  decimals: number
}

export const EVM_NETWORKS: EvmNetwork[] = [
  { id: 'ethereum', name: 'Ethereum Mainnet', chainId: 1, nativeSymbol: 'ETH', decimals: 18 },
  { id: 'bsc', name: 'BNB Smart Chain', chainId: 56, nativeSymbol: 'BNB', decimals: 18 },
  { id: 'avalanche', name: 'Avalanche C-Chain', chainId: 43114, nativeSymbol: 'AVAX', decimals: 18 }
]

export type Eip1193Provider = {
  request(args: { method: string; params?: unknown[] | object }): Promise<unknown>
}

declare global {
  interface Window { ethereum?: Eip1193Provider }
}

export type TransferQuote = {
  from: string
  to: string
  amount: string
  symbol: string
  balanceWei: bigint
  amountWei: bigint
  gasLimit: bigint
  gasPriceWei: bigint
  feeWei: bigint
  totalWei: bigint
  createdAtMs: number
}

export function parseNativeAmount(value: string, decimals = 18): bigint {
  const trimmed = value.trim()
  if (!/^\d+(\.\d+)?$/.test(trimmed)) throw new Error('Jumlah coin tidak sah.')
  const [whole, fraction = ''] = trimmed.split('.')
  if (fraction.length > decimals) throw new Error('Terlalu banyak angka perpuluhan.')
  return BigInt(whole) * (10n ** BigInt(decimals)) +
    BigInt((fraction + '0'.repeat(decimals)).slice(0, decimals) || '0')
}

function asBigIntHex(value: unknown, label: string): bigint {
  if (typeof value !== 'string' || !/^0x[0-9a-f]+$/i.test(value)) {
    throw new Error('Respons rangkaian tidak sah: ' + label)
  }
  return BigInt(value)
}

function requireProvider(): Eip1193Provider {
  if (!window.ethereum) {
    throw new Error('Wallet EVM tidak dikesan. Buka aplikasi melalui pelayar wallet yang menyokong sambungan Web3.')
  }
  return window.ethereum
}

export function getNetwork(symbol: string): EvmNetwork {
  const network = EVM_NETWORKS.find(item => item.nativeSymbol === symbol)
  if (!network) throw new Error('Coin ini belum disokong untuk pemindahan terus.')
  return network
}

export function isValidEvmAddress(address: string): boolean {
  return /^0x[a-fA-F0-9]{40}$/.test(address.trim())
}

export function isSameEvmAddress(first: string, second: string): boolean {
  return first.trim().toLowerCase() === second.trim().toLowerCase()
}

async function ensureNetwork(provider: Eip1193Provider, network: EvmNetwork) {
  const chainHex = await provider.request({ method: 'eth_chainId' })
  const chainId = Number(BigInt(String(chainHex)))
  if (chainId !== network.chainId) {
    await provider.request({
      method: 'wallet_switchEthereumChain',
      params: [{ chainId: '0x' + network.chainId.toString(16) }]
    })
  }
  const verified = await provider.request({ method: 'eth_chainId' })
  if (Number(BigInt(String(verified))) !== network.chainId) {
    throw new Error('Rangkaian wallet tidak sepadan. Tiada transaksi dibuat.')
  }
}

export async function connectEvmWallet(symbol: string): Promise<{ account: string; network: EvmNetwork }> {
  const network = getNetwork(symbol)
  const provider = requireProvider()
  const accounts = await provider.request({ method: 'eth_requestAccounts' })
  if (!Array.isArray(accounts) || typeof accounts[0] !== 'string' || !isValidEvmAddress(accounts[0])) {
    throw new Error('Wallet tidak memberikan alamat akaun yang sah.')
  }
  await ensureNetwork(provider, network)
  return { account: accounts[0], network }
}

export async function prepareNativeTransfer(
  symbol: string, recipient: string, amount: string
): Promise<TransferQuote> {
  const network = getNetwork(symbol)
  if (!isValidEvmAddress(recipient) || isSameEvmAddress(recipient, '0x0000000000000000000000000000000000000000')) throw new Error('Alamat penerima EVM tidak sah.')
  const provider = requireProvider()
  await ensureNetwork(provider, network)
  const accounts = await provider.request({ method: 'eth_accounts' })
  if (!Array.isArray(accounts) || typeof accounts[0] !== 'string' || !isValidEvmAddress(accounts[0])) {
    throw new Error('Sambungkan wallet penghantar dahulu.')
  }
  const amountWei = parseNativeAmount(amount, network.decimals)
  if (amountWei <= 0n) throw new Error('Jumlah mesti lebih besar daripada sifar.')
  const from = accounts[0]
  const to = recipient.trim()
  if (isSameEvmAddress(from, to)) throw new Error('Alamat penerima sama dengan alamat penghantar.')
  const value = '0x' + amountWei.toString(16)
  const tx = { from, to, value }
  const [balanceRaw, gasPriceRaw, gasRaw] = await Promise.all([
    provider.request({ method: 'eth_getBalance', params: [from, 'latest'] }),
    provider.request({ method: 'eth_gasPrice' }),
    provider.request({ method: 'eth_estimateGas', params: [tx] })
  ])
  const balanceWei = asBigIntHex(balanceRaw, 'baki')
  const gasPriceWei = asBigIntHex(gasPriceRaw, 'harga gas')
  const gasLimit = asBigIntHex(gasRaw, 'anggaran gas')
  const feeWei = gasPriceWei * gasLimit
  if (balanceWei < amountWei + feeWei) {
    throw new Error('Baki tidak mencukupi untuk jumlah coin dan yuran rangkaian.')
  }
  return { from, to, amount, symbol, balanceWei, amountWei, gasLimit, gasPriceWei, feeWei, totalWei: amountWei + feeWei, createdAtMs: Date.now() }
}

export async function sendNativeTransfer(quote: TransferQuote): Promise<string> {
  const network = getNetwork(quote.symbol)
  if (!isValidEvmAddress(quote.from) || !isValidEvmAddress(quote.to) || isSameEvmAddress(quote.from, quote.to) || isSameEvmAddress(quote.to, '0x0000000000000000000000000000000000000000')) {
    throw new Error('Butiran alamat dalam sebut harga tidak sah.')
  }
  if (quote.amountWei <= 0n || quote.gasLimit <= 0n || quote.gasPriceWei <= 0n || quote.feeWei <= 0n ||
      quote.totalWei !== quote.amountWei + quote.feeWei) {
    throw new Error('Butiran jumlah atau yuran dalam sebut harga tidak sah.')
  }
  if (!Number.isFinite(quote.createdAtMs) || Date.now() - quote.createdAtMs > 120_000 || quote.createdAtMs > Date.now() + 5_000) {
    throw new Error('Sebut harga telah luput. Sediakan semula semakan baki dan yuran.')
  }
  const provider = requireProvider()
  await ensureNetwork(provider, network)
  const accounts = await provider.request({ method: 'eth_accounts' })
  if (!Array.isArray(accounts) || accounts[0]?.toString().toLowerCase() !== quote.from.toLowerCase()) {
    throw new Error('Akaun wallet berubah. Sediakan semula sebut harga pemindahan.')
  }
  const [currentBalanceRaw, currentGasPriceRaw, currentGasRaw] = await Promise.all([
    provider.request({ method: 'eth_getBalance', params: [quote.from, 'latest'] }),
    provider.request({ method: 'eth_gasPrice' }),
    provider.request({ method: 'eth_estimateGas', params: [{
      from: quote.from, to: quote.to, value: '0x' + quote.amountWei.toString(16)
    }] })
  ])
  const currentBalance = asBigIntHex(currentBalanceRaw, 'baki terkini')
  const currentGasPrice = asBigIntHex(currentGasPriceRaw, 'harga gas terkini')
  const currentGasLimit = asBigIntHex(currentGasRaw, 'anggaran gas terkini')
  const currentFee = currentGasPrice * currentGasLimit
  if (currentGasLimit > quote.gasLimit || currentFee > quote.feeWei) {
    throw new Error('Anggaran yuran berubah. Sediakan semula sebut harga untuk semakan terkini.')
  }
  if (currentBalance < quote.amountWei + currentFee) {
    throw new Error('Baki berubah dan tidak lagi mencukupi. Sediakan semula pemindahan.')
  }
  const hash = await provider.request({
    method: 'eth_sendTransaction',
    params: [{
      from: quote.from,
      to: quote.to,
      value: '0x' + quote.amountWei.toString(16),
      gas: '0x' + quote.gasLimit.toString(16),
      gasPrice: '0x' + quote.gasPriceWei.toString(16)
    }]
  })
  if (typeof hash !== 'string' || !/^0x[0-9a-f]{64}$/i.test(hash)) {
    throw new Error('Wallet tidak memulangkan transaction hash yang sah.')
  }
  return hash
}

export function formatNativeAmount(value: bigint, decimals = 18): string {
  const base = 10n ** BigInt(decimals)
  const whole = value / base
  const fraction = (value % base).toString().padStart(decimals, '0').slice(0, 12).replace(/0+$/, '')
  return fraction ? whole.toString() + '.' + fraction : whole.toString()
}

export async function checkNativeTransferStatus(
  symbol: string, transactionHash: string
): Promise<{ status: 'pending' | 'confirmed' | 'failed'; blockNumber?: string }> {
  const network = getNetwork(symbol)
  if (!/^0x[0-9a-f]{64}$/i.test(transactionHash)) {
    throw new Error('Transaction hash tidak sah.')
  }
  const provider = requireProvider()
  await ensureNetwork(provider, network)
  const receipt = await provider.request({
    method: 'eth_getTransactionReceipt',
    params: [transactionHash]
  })
  if (receipt === null) return { status: 'pending' }
  if (typeof receipt !== 'object' || receipt === null) {
    throw new Error('Respons status transaksi tidak sah.')
  }
  const data = receipt as { status?: unknown; blockNumber?: unknown }
  if (data.status !== '0x1' && data.status !== '0x0') {
    throw new Error('Resit transaksi tidak mempunyai status yang dikenali.')
  }
  return {
    status: data.status === '0x1' ? 'confirmed' : 'failed',
    blockNumber: typeof data.blockNumber === 'string' ? data.blockNumber : undefined
  }
}
