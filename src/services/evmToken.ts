import { EVM_NETWORKS, isValidEvmAddress, isSameEvmAddress, type EvmNetwork, type Eip1193Provider } from './evmWallet'

export type EvmToken = {
  symbol: 'USDT' | 'USDC'
  name: string
  networkId: 'ethereum' | 'avalanche'
  contract: string
  decimals: 6
  source: string
}

export const VERIFIED_EVM_TOKENS: EvmToken[] = [
  { symbol: 'USDT', name: 'Tether USD', networkId: 'ethereum', contract: '0xdAC17F958D2ee523a2206206994597C13D831ec7', decimals: 6, source: 'Tether official supported protocols' },
  { symbol: 'USDT', name: 'Tether USD', networkId: 'avalanche', contract: '0x9702230a8ea53601f5cd2dc00fdbc13d4df4a8c7', decimals: 6, source: 'Tether official supported protocols' },
  { symbol: 'USDC', name: 'USD Coin', networkId: 'ethereum', contract: '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48', decimals: 6, source: 'Circle official Ethereum USDC page' },
  { symbol: 'USDC', name: 'USD Coin', networkId: 'avalanche', contract: '0xB97EF9Ef8734C71904D8002F8b6Bc66Dd9c48a6E', decimals: 6, source: 'Circle official Avalanche builder hub' }
]


export type TokenQuote = {
  symbol: 'USDT' | 'USDC'
  network: EvmNetwork
  contract: string
  from: string
  to: string
  amount: string
  amountUnits: bigint
  tokenBalance: bigint
  nativeBalance: bigint
  gasLimit: bigint
  gasPriceWei: bigint
  feeWei: bigint
  createdAtMs: number
}

function provider(): Eip1193Provider {
  if (!window.ethereum) throw new Error('Wallet EVM tidak dikesan. Buka aplikasi melalui pelayar wallet yang serasi.')
  return window.ethereum
}
function hexBigInt(value: unknown, field: string): bigint {
  if (typeof value !== 'string' || !/^0x[0-9a-f]+$/i.test(value)) throw new Error('Respons rangkaian tidak sah: ' + field)
  return BigInt(value)
}
function tokenNetwork(token: EvmToken): EvmNetwork {
  const result = EVM_NETWORKS.find(item => item.id === token.networkId)
  if (!result) throw new Error('Rangkaian token tidak disokong.')
  return result
}
export function parseTokenAmount(value: string, decimals = 6): bigint {
  const text = value.trim()
  if (!/^\d+(\.\d+)?$/.test(text)) throw new Error('Jumlah token tidak sah.')
  const [whole, fraction = ''] = text.split('.')
  if (fraction.length > decimals) throw new Error('Token ini hanya menyokong ' + decimals + ' angka perpuluhan.')
  return BigInt(whole) * (10n ** BigInt(decimals)) + BigInt((fraction + '0'.repeat(decimals)).slice(0, decimals) || '0')
}
function paddedAddress(address: string) { return address.toLowerCase().replace(/^0x/, '').padStart(64, '0') }
function uintWord(value: bigint) { return value.toString(16).padStart(64, '0') }
function callData(selector: string, word: string) { return '0x' + selector + word }

export function buildErc20TransferData(recipient: string, amountUnits: bigint): string {
  if (!isValidEvmAddress(recipient) || isSameEvmAddress(recipient, '0x0000000000000000000000000000000000000000')) {
    throw new Error('Alamat penerima token tidak sah.')
  }
  if (amountUnits <= 0n) throw new Error('Jumlah token mesti lebih besar daripada sifar.')
  return '0xa9059cbb' + paddedAddress(recipient) + uintWord(amountUnits)
}

export function formatTokenUnits(value: bigint, decimals = 6): string {
  const base = 10n ** BigInt(decimals)
  const whole = value / base
  const fraction = (value % base).toString().padStart(decimals, '0').replace(/0+$/, '')
  return fraction ? whole.toString() + '.' + fraction : whole.toString()
}

async function ensureTokenNetwork(p: Provider, network: EvmNetwork) {
  const current = await p.request({ method: 'eth_chainId' })
  if (Number(BigInt(String(current))) !== network.chainId) {
    await p.request({ method: 'wallet_switchEthereumChain', params: [{ chainId: '0x' + network.chainId.toString(16) }] })
  }
  const checked = await p.request({ method: 'eth_chainId' })
  if (Number(BigInt(String(checked))) !== network.chainId) throw new Error('Rangkaian wallet tidak sepadan.')
}
export function getVerifiedToken(symbol: string, networkId: string): EvmToken {
  const token = VERIFIED_EVM_TOKENS.find(item => item.symbol === symbol && item.networkId === networkId)
  if (!token) throw new Error('Token ini tiada dalam senarai kontrak rasmi yang disokong.')
  return token
}
export async function connectTokenWallet(symbol: string, networkId: string) {
  const token = getVerifiedToken(symbol, networkId)
  const network = tokenNetwork(token)
  const p = provider()
  const accounts = await p.request({ method: 'eth_requestAccounts' })
  if (!Array.isArray(accounts) || typeof accounts[0] !== 'string' || !isValidEvmAddress(accounts[0])) throw new Error('Alamat wallet tidak sah.')
  await ensureTokenNetwork(p, network)
  return { account: accounts[0], network }
}
export async function prepareTokenTransfer(symbol: string, networkId: string, recipient: string, amount: string): Promise<TokenQuote> {
  const token = getVerifiedToken(symbol, networkId)
  const network = tokenNetwork(token)
  if (!isValidEvmAddress(recipient) || isSameEvmAddress(recipient, '0x0000000000000000000000000000000000000000')) throw new Error('Alamat penerima tidak sah.')
  const p = provider()
  await ensureTokenNetwork(p, network)
  const accounts = await p.request({ method: 'eth_accounts' })
  if (!Array.isArray(accounts) || typeof accounts[0] !== 'string' || !isValidEvmAddress(accounts[0])) throw new Error('Sambungkan wallet penghantar dahulu.')
  const from = accounts[0]
  const to = recipient.trim()
  if (isSameEvmAddress(from, to)) throw new Error('Alamat penerima sama dengan alamat penghantar.')
  const amountUnits = parseTokenAmount(amount, token.decimals)
  if (amountUnits <= 0n) throw new Error('Jumlah mesti lebih besar daripada sifar.')
  const code = await p.request({ method: 'eth_getCode', params: [token.contract, 'latest'] })
  if (typeof code !== 'string' || code === '0x' || /^0x0+$/.test(code)) throw new Error('Kod kontrak token tidak ditemui pada rangkaian.')
  const decimalsRaw = await p.request({ method: 'eth_call', params: [{ to: token.contract, data: callData('313ce567', '') }, 'latest'] })
  if (hexBigInt(decimalsRaw, 'decimals') !== BigInt(token.decimals)) throw new Error('Decimals kontrak tidak sepadan dengan rekod token rasmi.')
  const balanceRaw = await p.request({ method: 'eth_call', params: [{ to: token.contract, data: callData('70a08231', paddedAddress(from)) }, 'latest'] })
  const tokenBalance = hexBigInt(balanceRaw, 'baki token')
  if (tokenBalance < amountUnits) throw new Error('Baki token tidak mencukupi.')
  const data = buildErc20TransferData(to, amountUnits)
  const tx = { from, to: token.contract, data }
  const [nativeRaw, gasPriceRaw, gasRaw] = await Promise.all([
    p.request({ method: 'eth_getBalance', params: [from, 'latest'] }),
    p.request({ method: 'eth_gasPrice' }),
    p.request({ method: 'eth_estimateGas', params: [tx] })
  ])
  const nativeBalance = hexBigInt(nativeRaw, 'baki coin gas')
  const gasPriceWei = hexBigInt(gasPriceRaw, 'harga gas')
  const gasLimit = hexBigInt(gasRaw, 'anggaran gas')
  const feeWei = gasPriceWei * gasLimit
  if (nativeBalance < feeWei) throw new Error('Baki coin utama tidak mencukupi untuk membayar yuran rangkaian.')
  return { symbol: token.symbol, network, contract: token.contract, from, to, amount, amountUnits, tokenBalance, nativeBalance, gasLimit, gasPriceWei, feeWei, createdAtMs: Date.now() }
}
export async function sendTokenTransfer(quote: TokenQuote): Promise<string> {
  const token = getVerifiedToken(quote.symbol, quote.network.id)
  if (token.contract.toLowerCase() !== quote.contract.toLowerCase() || !isValidEvmAddress(quote.from) || !isValidEvmAddress(quote.to) ||
      isSameEvmAddress(quote.from, quote.to) || quote.amountUnits <= 0n || quote.gasLimit <= 0n || quote.gasPriceWei <= 0n ||
      !Number.isFinite(quote.createdAtMs) || Date.now() - quote.createdAtMs > 120_000 || quote.createdAtMs > Date.now() + 5_000) {
    throw new Error('Sebut harga token tidak sah atau telah luput. Sediakan semula.')
  }
  const p = provider()
  await ensureTokenNetwork(p, quote.network)
  const contractCode = await p.request({ method: 'eth_getCode', params: [token.contract, 'latest'] })
  if (typeof contractCode !== 'string' || contractCode === '0x' || /^0x0+$/.test(contractCode)) {
    throw new Error('Kontrak token tidak ditemui pada rangkaian semasa.')
  }
  const contractDecimals = await p.request({ method: 'eth_call', params: [{ to: token.contract, data: '0x313ce567' }, 'latest'] })
  if (hexBigInt(contractDecimals, 'decimals terkini') !== BigInt(token.decimals)) {
    throw new Error('Decimals kontrak token berubah atau tidak sepadan.')
  }
  const accounts = await p.request({ method: 'eth_accounts' })
  if (!Array.isArray(accounts) || typeof accounts[0] !== 'string' || !isSameEvmAddress(accounts[0], quote.from)) throw new Error('Akaun wallet berubah. Sediakan semula sebut harga.')
  const [tokenBalanceRaw, nativeBalanceRaw, gasPriceRaw, gasRaw] = await Promise.all([
    p.request({ method: 'eth_call', params: [{ to: token.contract, data: callData('70a08231', paddedAddress(quote.from)) }, 'latest'] }),
    p.request({ method: 'eth_getBalance', params: [quote.from, 'latest'] }),
    p.request({ method: 'eth_gasPrice' }),
    p.request({ method: 'eth_estimateGas', params: [{ from: quote.from, to: token.contract, data: buildErc20TransferData(quote.to, quote.amountUnits) }] })
  ])
  if (hexBigInt(tokenBalanceRaw, 'baki token terkini') < quote.amountUnits) throw new Error('Baki token berubah dan tidak mencukupi.')
  const nativeBalance = hexBigInt(nativeBalanceRaw, 'baki coin gas terkini')
  const gasPrice = hexBigInt(gasPriceRaw, 'harga gas terkini')
  const gasLimit = hexBigInt(gasRaw, 'anggaran gas terkini')
  const fee = gasPrice * gasLimit
  if (gasLimit > quote.gasLimit || fee > quote.feeWei) throw new Error('Anggaran yuran berubah. Sediakan semula sebut harga.')
  if (nativeBalance < fee) throw new Error('Baki coin utama tidak cukup untuk yuran.')
  const result = await p.request({
    method: 'eth_sendTransaction',
    params: [{ from: quote.from, to: token.contract, data: buildErc20TransferData(quote.to, quote.amountUnits), gas: '0x' + quote.gasLimit.toString(16), gasPrice: '0x' + quote.gasPriceWei.toString(16) }]
  })
  if (typeof result !== 'string' || !/^0x[0-9a-f]{64}$/i.test(result)) throw new Error('Wallet tidak memulangkan transaction hash yang sah.')
  return result
}

export type WalletTokenBalance = { symbol: string; amount: string; raw: bigint; contract: string }
export async function readWalletTokenBalances(networkId: string, account: string): Promise<WalletTokenBalance[]> {
  if (!isValidEvmAddress(account)) throw new Error('Alamat wallet tidak sah.')
  const tokens = VERIFIED_EVM_TOKENS.filter(token => token.networkId === networkId)
  if (!tokens.length) throw new Error('Tiada token disahkan untuk rangkaian ini.')
  const p = provider()
  const network = tokenNetwork(tokens[0])
  await ensureTokenNetwork(p, network)
  const accounts = await p.request({ method: 'eth_accounts' })
  if (!Array.isArray(accounts) || typeof accounts[0] !== 'string' || !isSameEvmAddress(accounts[0], account)) {
    throw new Error('Wallet aktif berubah. Sambung semula sebelum membaca baki.')
  }
  const balances = await Promise.all(tokens.map(async token => {
    const code = await p.request({ method: 'eth_getCode', params: [token.contract, 'latest'] })
    if (typeof code !== 'string' || code === '0x' || /^0x0+$/.test(code)) throw new Error('Kontrak token tidak ditemui: ' + token.symbol)
    const decimals = hexBigInt(await p.request({
      method: 'eth_call',
      params: [{ to: token.contract, data: '0x313ce567' }, 'latest']
    }), 'decimals ' + token.symbol)
    if (decimals !== BigInt(token.decimals)) throw new Error('Decimals kontrak tidak sepadan: ' + token.symbol)
    const raw = hexBigInt(await p.request({
      method: 'eth_call',
      params: [{ to: token.contract, data: callData('70a08231', paddedAddress(account)) }, 'latest']
    }), 'baki ' + token.symbol)
    const base = 10n ** BigInt(token.decimals)
    return { symbol: token.symbol, amount: formatTokenUnits(raw, token.decimals), raw, contract: token.contract }
  }))
  return balances
}
