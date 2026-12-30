import { useEffect, useMemo, useState } from 'react'
import { connectEvmWallet, prepareNativeTransfer, sendNativeTransfer, checkNativeTransferStatus, formatNativeAmount, type TransferQuote } from './services/evmWallet'
import { scanOwnedEvmAssets, scanOwnedOtherAssets, type DiscoveredAsset } from './services/assetScanner'
import { trustedSources } from './data/trustedSources'
import { checkOfficialOpportunitySources, type SourceCheck } from './services/opportunityDiscovery'
import { connectTokenWallet, prepareTokenTransfer, sendTokenTransfer, readWalletTokenBalances, type TokenQuote, type WalletTokenBalance } from './services/evmToken'
import {
  Activity, ArrowLeftRight, BadgeCheck,
  Blocks, CheckCircle2, ChevronRight, CircleDollarSign, Clock3, Coins,
  Compass, FileClock, Gauge, LayoutDashboard, LockKeyhole, Menu, RefreshCw,
  Search, ShieldCheck, Wallet, X
} from 'lucide-react'

type Coin = { id: string; symbol: string; name: string; price: number; change: number }
type Page = 'dashboard' | 'peluang' | 'aset' | 'scanner' | 'wallet' | 'convert' | 'history' | 'security' | 'autorun' | 'command'
const initialCoins: Coin[] = [
  { id: 'bitcoin', symbol: 'BTC', name: 'Bitcoin', price: 0, change: 0 },
  { id: 'ethereum', symbol: 'ETH', name: 'Ethereum', price: 0, change: 0 },
  { id: 'solana', symbol: 'SOL', name: 'Solana', price: 0, change: 0 },
  { id: 'ripple', symbol: 'XRP', name: 'XRP', price: 0, change: 0 },
  { id: 'litecoin', symbol: 'LTC', name: 'Litecoin', price: 0, change: 0 },
  { id: 'dogecoin', symbol: 'DOGE', name: 'Dogecoin', price: 0, change: 0 },
  { id: 'binancecoin', symbol: 'BNB', name: 'BNB', price: 0, change: 0 },
  { id: 'tether', symbol: 'USDT', name: 'Tether', price: 0, change: 0 },
  { id: 'usd-coin', symbol: 'USDC', name: 'USD Coin', price: 0, change: 0 },
  { id: 'avalanche-2', symbol: 'AVAX', name: 'Avalanche', price: 0, change: 0 },
  { id: 'polkadot', symbol: 'DOT', name: 'Polkadot', price: 0, change: 0 },
  { id: 'cardano', symbol: 'ADA', name: 'Cardano', price: 0, change: 0 }
]
const nav: { id: Page; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'peluang', label: 'Peluang Kripto', icon: Compass },
  { id: 'aset', label: 'Aset Tidak Dituntut', icon: Coins },
  { id: 'scanner', label: 'Coin Scanner', icon: Search },
  { id: 'wallet', label: 'AAA Smart Wallet', icon: Wallet },
  { id: 'convert', label: 'Penukaran MYR', icon: ArrowLeftRight },
  { id: 'history', label: 'Sejarah', icon: FileClock },
  { id: 'security', label: 'Keselamatan', icon: ShieldCheck },
  { id: 'autorun', label: 'AUTO RUN', icon: RefreshCw },
  { id: 'command', label: 'Command Center', icon: Gauge }
]
const money = (n: number) => n ? new Intl.NumberFormat('ms-MY', { style: 'currency', currency: 'MYR', maximumFractionDigits: n < 1 ? 5 : 2 }).format(n) : '—'

export default function App() {
  const [page, setPage] = useState<Page>('dashboard')
  const [coins, setCoins] = useState(initialCoins)
  const [loading, setLoading] = useState(false)
  const [lastScan, setLastScan] = useState<string | null>(null)
  const [notice, setNotice] = useState('Sedia. Data harga akan dimuatkan daripada CoinGecko.')
  const [watchAddress, setWatchAddress] = useState('')
  const [savedAddress, setSavedAddress] = useState('')
  const [bitcoinAddress, setBitcoinAddress] = useState('')
  const [solanaAddress, setSolanaAddress] = useState('')
  const [litecoinAddress, setLitecoinAddress] = useState('')
  const [xrpAddress, setXrpAddress] = useState('')
  const [assetScanBusy, setAssetScanBusy] = useState(false)
  const [discoveredAssets, setDiscoveredAssets] = useState<DiscoveredAsset[]>([])
  const [assetWarnings, setAssetWarnings] = useState<string[]>([])
  const [assetScanAt, setAssetScanAt] = useState<string | null>(null)
  const [menuOpen, setMenuOpen] = useState(false)
  const [searchText, setSearchText] = useState('')
  const [autoRun, setAutoRun] = useState(false)
  const [sourceChecks, setSourceChecks] = useState<SourceCheck[]>([])
  const [sourceCheckBusy, setSourceCheckBusy] = useState(false)
  const [sourceCheckedAt, setSourceCheckedAt] = useState<string | null>(null)
  const [logs, setLogs] = useState<{id:number;time:string;message:string}[]>([])
  const recordActivity = (message: string) => {
    const entry = { id: Date.now(), time: new Date().toLocaleString('ms-MY'), message }
    setLogs(previous => [entry, ...previous].slice(0, 30))
  }

  const checkOpportunitySources = async () => {
    setSourceCheckBusy(true)
    try {
      const results = await checkOfficialOpportunitySources()
      setSourceChecks(results)
      setSourceCheckedAt(new Date().toLocaleString('ms-MY'))
      const reachable = results.filter(item => item.status === 'REACHABLE').length
      recordActivity('Semakan direktori peluang selesai: ' + reachable + '/' + results.length + ' laman rasmi boleh dicapai. Tiada kempen dianggap sah secara automatik.')
    } finally {
      setSourceCheckBusy(false)
    }
  }

  const loadPrices = async () => {
    setLoading(true)
    setNotice('Menghubungi sumber harga awam...')
    try {
      const ids = initialCoins.map(c => c.id).join(',')
      const response = await fetch(`https://api.coingecko.com/api/v3/simple/price?ids=${ids}&vs_currencies=myr&include_24hr_change=true`)
      if (!response.ok) throw new Error(`Sumber harga memberi status ${response.status}`)
      const data = await response.json()
      setCoins(initialCoins.map(c => ({
        ...c,
        price: Number(data[c.id]?.myr ?? 0),
        change: Number(data[c.id]?.myr_24h_change ?? 0)
      })))
      setLastScan(new Date().toLocaleString('ms-MY'))
      setNotice('Imbasan harga selesai. Tiada transaksi atau tuntutan ganjaran dibuat.')
      recordActivity('Imbasan harga CoinGecko selesai.')
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Tidak dapat memuatkan harga. Cuba lagi kemudian.')
    } finally { setLoading(false) }
  }

  useEffect(() => {
    try {
      const saved = localStorage.getItem('aaa-hunter-audit-v1')
      if (saved) setLogs(JSON.parse(saved))
      const wallet = localStorage.getItem('aaa-hunter-watch-address')
      if (wallet) { setWatchAddress(wallet); setSavedAddress(wallet) }
      setBitcoinAddress(localStorage.getItem('aaa-hunter-bitcoin-address') ?? '')
      setSolanaAddress(localStorage.getItem('aaa-hunter-solana-address') ?? '')
      setLitecoinAddress(localStorage.getItem('aaa-hunter-litecoin-address') ?? '')
      setXrpAddress(localStorage.getItem('aaa-hunter-xrp-address') ?? '')
      const vault = localStorage.getItem('aaa-hunter-smart-vault-v1')
      if (vault) setDiscoveredAssets(JSON.parse(vault))
      const scannedAt = localStorage.getItem('aaa-hunter-vault-scan-at-v1')
      if (scannedAt) setAssetScanAt(scannedAt)
    } catch { setNotice('Storan tempatan tidak dapat dibaca.') }
    void loadPrices()
  }, [])
  useEffect(() => {
    try { localStorage.setItem('aaa-hunter-audit-v1', JSON.stringify(logs)) } catch { /* storage disabled */ }
  }, [logs])
  useEffect(() => {
    try { localStorage.setItem('aaa-hunter-smart-vault-v1', JSON.stringify(discoveredAssets)) } catch { setNotice('Vault tempatan tidak dapat disimpan. Pastikan ruang storan peranti mencukupi.') }
  }, [discoveredAssets])
  useEffect(() => {
    if (assetScanAt) { try { localStorage.setItem('aaa-hunter-vault-scan-at-v1', assetScanAt) } catch { /* storage disabled */ } }
  }, [assetScanAt])
  useEffect(() => {
    if (!autoRun) return
    const runAutomaticChecks = () => {
      void loadPrices()
      void checkOpportunitySources()
      if (savedAddress.trim() || bitcoinAddress.trim() || solanaAddress.trim() || litecoinAddress.trim() || xrpAddress.trim()) {
        void scanOwnedAssets()
      }
    }
    runAutomaticChecks()
    const timer = globalThis.setInterval(runAutomaticChecks, 15 * 60 * 1000)
    return () => globalThis.clearInterval(timer)
  }, [autoRun, savedAddress, bitcoinAddress, solanaAddress, litecoinAddress, xrpAddress])
  const filteredCoins = useMemo(() => coins.filter(c => `${c.symbol} ${c.name}`.toLowerCase().includes(searchText.toLowerCase())), [coins, searchText])
  const ownedAssetValue = useMemo(() => discoveredAssets.reduce((total, asset) => {
    const price = coins.find(coin => coin.symbol === asset.symbol)?.price ?? 0
    return total + Number(asset.balance) * price
  }, 0), [discoveredAssets, coins])

  const startScan = async () => {
    recordActivity('Pengguna memulakan MULA CARI & KUMPUL.')
    setPage('aset')
    setNotice('Imbasan dimulakan: harga awam dan aset wallet milik anda sahaja.')
    await Promise.all([loadPrices(), checkOpportunitySources()])
    if (savedAddress.trim() || bitcoinAddress.trim() || solanaAddress.trim() || litecoinAddress.trim() || xrpAddress.trim()) {
      await scanOwnedAssets()
    } else {
      setNotice('Harga dikemas kini. Untuk imbas baki aset milik anda, simpan alamat awam wallet di AAA SMART WALLET. Direktori peluang ganjaran hanya akan diaktifkan apabila sumber rasmi dapat disahkan.')
      recordActivity('Imbasan peluang ganjaran ditangguhkan: wallet belum disediakan dan direktori sumber rasmi belum diluluskan.')
    }
  }

  const scanOwnedAssets = async () => {
    const target = savedAddress.trim()
    if (!target && !bitcoinAddress.trim() && !solanaAddress.trim() && !litecoinAddress.trim() && !xrpAddress.trim()) { setNotice('Simpan alamat awam wallet milik anda dahulu.'); setPage('wallet'); return }
    setAssetScanBusy(true); setAssetWarnings([])
    recordActivity('Imbasan wallet EVM, BTC, SOL, LTC dan XRP milik pengguna dimulakan.')
    try {
      const [evm, other] = await Promise.all([
        target ? scanOwnedEvmAssets(target) : Promise.resolve({ assets: [] as DiscoveredAsset[], warnings: [] as string[] }),
        scanOwnedOtherAssets({ bitcoin: bitcoinAddress, solana: solanaAddress, litecoin: litecoinAddress, xrp: xrpAddress })
      ])
      const result = { assets: [...evm.assets, ...other.assets], warnings: [...evm.warnings, ...other.warnings] }
      setDiscoveredAssets(previous => {
        const key = (asset: DiscoveredAsset) => asset.network + ':' + (asset.contractAddress?.toLowerCase() ?? 'native:' + asset.symbol.toLowerCase())
        const updated = new Map(result.assets.map(asset => [key(asset), asset]))
        // Keep prior balances only for chains that could not be scanned; successful scans replace their old snapshot.
        for (const asset of previous) {
          const networkFailed = result.warnings.some(warning => warning.startsWith(asset.networkLabel + ' ')) || (asset.network.startsWith('chain-') && result.warnings.some(warning => warning.startsWith('Routescan multi-chain token index:')))
          if (networkFailed && !updated.has(key(asset))) updated.set(key(asset), asset)
        }
        return [...updated.values()]
      })
      setAssetWarnings(result.warnings)
      setAssetScanAt(new Date().toLocaleString('ms-MY'))
      recordActivity('Imbasan wallet selesai: ' + result.assets.length + ' baki aset positif ditemui; rekod lama dikekalkan jika sumber rangkaian gagal.')
    } catch (error) {
      setAssetWarnings([error instanceof Error ? error.message : 'Imbasan gagal.'])
      recordActivity('Imbasan wallet gagal.')
    } finally { setAssetScanBusy(false) }
  }

  const pageTitle = nav.find(n => n.id === page)?.label ?? 'Dashboard'
  const closeMenu = () => setMenuOpen(false)

  return <div className="app-shell">
    <aside className={`sidebar ${menuOpen ? 'sidebar-open' : ''}`}>
      <div className="brand"><div className="brand-mark"><Coins size={23}/></div><div><strong>AAA HUNTER</strong><small>CRYPTO INTELLIGENCE</small></div><button className="icon-btn mobile-close" onClick={closeMenu} aria-label="Tutup menu"><X size={18}/></button></div>
      <div className="profile-chip"><span className="online-dot"/><span>PERSONAL CONTROL</span><span className="version">V4.0</span></div>
      <nav>{nav.map(item => { const Icon = item.icon; return <button key={item.id} className={`nav-item ${page === item.id ? 'active' : ''}`} onClick={() => { setPage(item.id); closeMenu() }}><Icon size={18}/><span>{item.label}</span>{page === item.id && <ChevronRight size={15} className="nav-arrow"/>}</button> })}</nav>
      <div className="sidebar-bottom"><div className="secure-card"><ShieldCheck size={19}/><div><b>Mod Selamat</b><small>Transaksi keluar dikawal manual</small></div></div><small className="muted">AAA CRYPTO HUNTER © 2026</small></div>
    </aside>
    {menuOpen && <button className="scrim" onClick={closeMenu} aria-label="Tutup navigasi"/>}
    <main className="main-area">
      <header className="topbar"><div className="topbar-left"><button className="icon-btn mobile-menu" onClick={() => setMenuOpen(true)} aria-label="Buka menu"><Menu size={20}/></button><div><div className="eyebrow">AAA CRYPTO HUNTER / V4.0</div><h1>{pageTitle}</h1></div></div><div className="top-actions"><span className="system-status"><span className="online-dot"/> SISTEM AKTIF</span><button className="icon-btn" title="Muat semula harga" onClick={() => void loadPrices()}><RefreshCw size={17} className={loading ? 'spin' : ''}/></button><div className="avatar">A</div></div></header>
      <div className="content">
        {page === 'dashboard' && <>
          <section className="welcome-row"><div><div className="eyebrow green-text">PUSAT KAWALAN PERIBADI</div><h2>Pantau. Sahkan. Kumpul secara sah.</h2><p>Semua peluang dinilai dahulu. Tiada transaksi dibuat tanpa kebenaran.</p></div><button className="primary-btn" onClick={() => void startScan()} disabled={loading}><Search size={18}/>{loading ? 'SEDANG MENGIMBAS...' : 'MULA CARI & KUMPUL'}</button></section>
          <section className="stat-grid"><Stat icon={Compass} label="Peluang disahkan" value="0" hint="Belum ada sumber diluluskan"/><Stat icon={Coins} label="Coin dipantau" value={String(coins.length)} hint="Senarai pemantauan asas"/><Stat icon={CircleDollarSign} label="Nilai aset MYR" value={discoveredAssets.length ? money(ownedAssetValue) : "—"} hint={discoveredAssets.length ? "Anggaran baki wallet yang berjaya dibaca" : "Sambungkan alamat awam untuk pantauan"}/><Stat icon={Activity} label="Imbasan terakhir" value={lastScan ? 'Selesai' : 'Belum'} hint={lastScan ?? 'Menunggu imbasan pertama'}/></section>
          <section className="panel-grid"><div className="panel"><div className="panel-head"><div><h3>Harga aset utama</h3><p>Data awam dalam MYR · CoinGecko</p></div><button className="text-btn" onClick={() => setPage('scanner')}>Lihat semua <ChevronRight size={15}/></button></div><CoinTable coins={coins.slice(0,5)}/></div><div className="panel"><div className="panel-head"><div><h3>Status AUTO RUN</h3><p>Automasi terkawal</p></div><span className="pill pill-yellow">PEMANTAUAN SAHAJA</span></div><div className="auto-state"><div className="auto-icon"><Gauge size={25}/></div><div><b>{autoRun ? 'Enjin AUTO RUN aktif' : 'Enjin belum diaktifkan'}</b><p>{autoRun ? 'Semakan harga, capaian direktori rasmi dan imbasan alamat wallet sendiri dijalankan setiap 15 minit ketika aplikasi terbuka.' : 'Aktifkan AUTO RUN untuk pemantauan berkala. Pengumpulan ganjaran automatik belum disambungkan dan tiada tuntutan dibuat tanpa pengesahan.'}</p></div></div><div className="progress-line"><span/></div><div className="mini-row"><span>Keselamatan transaksi</span><b className="green-text">Kelulusan manual</b></div></div></section>
          <section className="panel"><div className="panel-head"><div><h3>Aktiviti terkini</h3><p>Rekod aktiviti aplikasi</p></div><span className="pill pill-blue">AUDIT LOG</span></div>{logs.length ? <div className="activity-list">{logs.slice(0,6).map(log => <div className="activity-row" key={log.id}><Clock3 size={15}/><div><b>{log.message}</b><small>{log.time}</small></div></div>)}</div> : <div className="empty-state"><Clock3 size={24}/><b>Belum ada aktiviti</b><span>Aktiviti imbasan dan pengesahan akan direkodkan di sini.</span></div>}</section>
        </>}
        {page === 'peluang' && <section className="panel"><div className="panel-head"><div><h3>Peluang kripto</h3><p>Direktori sumber rasmi untuk pencarian airdrop, ganjaran, bounty dan program builder.</p></div><span className="pill pill-yellow">KEMPEN BELUM DISAHKAN</span></div><div className="notice"><BadgeCheck size={19}/><div><b>Semakan sumber rasmi secara langsung</b><p>Aplikasi menguji capaian direktori rasmi. Capaian laman bukan bukti kempen aktif, bukan pengesahan kelayakan dan bukan arahan untuk menuntut ganjaran.</p></div></div><div className="inline-form"><button className="primary-btn" onClick={() => void checkOpportunitySources()} disabled={sourceCheckBusy}>{sourceCheckBusy ? 'SEDANG MENYEMAK SUMBER...' : 'SEMAK SUMBER RASMI SEKARANG'}</button>{sourceCheckedAt && <span className="footnote">Semakan: {sourceCheckedAt}</span>}</div>{sourceChecks.length > 0 && <div className="source-list">{sourceChecks.map(item => <div className="type-card" key={item.id}><b>{item.project}</b><span className={item.status === 'REACHABLE' ? 'pill pill-green' : 'pill pill-yellow'}>{item.status === 'REACHABLE' ? 'LAMAN BOLEH DICAPAI' : item.status === 'BLOCKED' ? 'AKSES DISEKAT / GAGAL' : 'RALAT SUMBER'}</span>{item.title && <small>{item.title}</small>}<p>{item.detail}</p><a href={item.url} target="_blank" rel="noreferrer">Buka sumber rasmi ↗</a></div>)}</div>}<div className="opportunity-types">{['Airdrop','Ganjaran','Bounty','Fork / pemulihan','Staking reward','Refund','Testnet','NFT'].map(x => <div className="type-card" key={x}><Blocks size={20}/><b>{x}</b><small>Termasuk dalam skop pencarian</small></div>)}</div><h3 style={{marginTop:24}}>Direktori rasmi</h3><div className="source-list">{trustedSources.map(source => <div className="type-card" key={source.id}><b>{source.project}</b><small>{source.categories.join(' · ')}</small><p>{source.notes}</p><a href={source.officialCampaignUrl} target="_blank" rel="noreferrer">{source.officialDomain} ↗</a></div>)}</div><p className="muted">Nota: pemeriksaan ini mengesahkan capaian laman sahaja. Tiada kempen aktif disenaraikan kerana sumber-sumber ini tidak menyediakan suapan awam seragam yang boleh disahkan tanpa semakan kandungan dan kelayakan.</p></section>}
        {page === 'aset' && <section className="panel">
          <div className="panel-head"><div><h3>Jejak aset tidak dituntut / tersalah tinggal</h3><p>Mengesan peluang pemulihan yang mempunyai asas hak milik dan sumber rasmi.</p></div><span className={sourceChecks.some(item => item.status === 'REACHABLE') ? 'pill pill-green' : 'pill pill-yellow'}>{sourceChecks.length ? sourceChecks.filter(item => item.status === 'REACHABLE').length + '/' + sourceChecks.length + ' DIREKTORI BOLEH DICAPAI' : 'DIREKTORI BELUM DISEMAK'}</span></div>
          <div className="inline-form"><button className="primary-btn" onClick={() => void checkOpportunitySources()} disabled={sourceCheckBusy}>{sourceCheckBusy ? 'SEDANG MENYEMAK SUMBER...' : 'SEMAK SUMBER RASMI SEKARANG'}</button>{sourceCheckedAt && <span className="footnote">Semakan terakhir: {sourceCheckedAt}</span>}</div>
          {sourceChecks.length > 0 && <div className="source-list">{sourceChecks.map(item => <div className="type-card" key={item.id}><b>{item.project}</b><span className={item.status === 'REACHABLE' ? 'pill pill-green' : 'pill pill-yellow'}>{item.status === 'REACHABLE' ? 'LAMAN BOLEH DICAPAI' : item.status === 'BLOCKED' ? 'AKSES DISEKAT / GAGAL' : 'RALAT SUMBER'}</span><p>{item.detail}</p><a href={item.url} target="_blank" rel="noreferrer">Buka sumber rasmi ↗</a></div>)}</div>}
          <div className="notice"><ShieldCheck size={19}/><div><b>Prinsip pemulihan yang sah</b><p>Kami hanya akan membantu mencari aset yang memang milik pengguna, ganjaran yang layak dituntut, airdrop yang belum luput, pemulangan dana rasmi atau aset yang boleh dipulihkan melalui proses penerbit. Coin yang kelihatan terbiar pada blockchain bukan bermakna ia bebas dimiliki.</p></div></div>
          <div className="opportunity-types">
            {['Airdrop belum dituntut','Ganjaran protokol','Refund / pemulangan dana','Aset wallet sendiri','Program pemulihan rasmi','Baki dust wallet sendiri'].map(x => <div className="type-card" key={x}><Coins size={20}/><b>{x}</b><small>Perlu bukti kelayakan dan sumber rasmi</small></div>)}
          </div>
          <div className="panel-subhead"><h4>Peraturan pengesanan AAA</h4></div>
          <ul className="guard-list">
            <li><CheckCircle2 size={16}/>Semak hanya laman rasmi penerbit, protokol atau penyedia wallet.</li>
            <li><CheckCircle2 size={16}/>Sahkan alamat wallet milik pengguna dan syarat kelayakan.</li>
            <li><CheckCircle2 size={16}/>Tolak laman yang meminta deposit, seed phrase, private key, OTP atau bayaran membuka tuntutan.</li>
            <li><CheckCircle2 size={16}/>Jangan menyapu, memindah atau menuntut aset dari alamat pihak lain.</li>
            <li><CheckCircle2 size={16}/>Setiap tuntutan dan tandatangan transaksi memerlukan kelulusan manual.</li>
          </ul>
          <div className="panel-subhead"><h4>Semua kategori carian AAA CRYPTO HUNTER</h4></div>
          <div className="opportunity-types">
            {['Coin tersesat milik sendiri','Aset tertinggal dalam wallet sendiri','Token / airdrop belum dituntut','Ganjaran staking','Bounty dan ganjaran rasmi','Fork dan token baharu','Refund / pemulangan aset','Dust dan baki kecil','Program pemulihan rasmi','Peluang mining'].map(x => <div className="type-card" key={x}><Coins size={20}/><b>{x}</b><small>{x === 'Peluang mining' ? 'Pengesanan peluang; mining telefon tidak dijalankan oleh aplikasi' : 'Perlu semakan hak milik, kelayakan dan sumber rasmi'}</small></div>)}
          </div>
          <div className="notice notice-warn"><Gauge size={19}/><div><b>Mining: pemantauan peluang sahaja buat masa ini</b><p>Aplikasi belum menjalankan proses perlombongan atau menyertai mining pool. Mining hanya boleh ditambah mengikut algoritma, peranti dan rangkaian yang benar-benar menyokongnya. Tiada hasil atau keuntungan dijanjikan.</p></div></div>
          <div className="notice notice-warn"><Clock3 size={18}/><div><b>Imbas baki wallet sendiri dahulu</b><p>Masukkan alamat awam milik anda di AAA Smart Wallet. Pengimbas baca-sahaja akan menyemak ETH, BNB, AVAX serta USDT/USDC pada rangkaian yang disokong. Ia tidak mengakses wallet pihak lain atau membuat transaksi.</p></div></div>
          <button className="primary-btn" onClick={() => void scanOwnedAssets()} disabled={assetScanBusy || (!savedAddress && !bitcoinAddress && !solanaAddress && !litecoinAddress && !xrpAddress)}>{assetScanBusy ? 'SEDANG MENGIMBAS WALLET...' : 'IMBAS ASET WALLET SAYA'}</button>
          {assetScanAt && <p className="footnote">Imbasan terakhir: {assetScanAt}</p>}
          {discoveredAssets.length > 0 ? <div className="activity-list">{discoveredAssets.map((asset, index) => <div className="activity-row" key={asset.network + asset.symbol + index}><Coins size={17}/><div><b>{asset.balance} {asset.symbol} · {asset.networkLabel}</b><small>{asset.contractAddress ? 'Kontrak token rasmi: ' + asset.contractAddress : 'Baki coin rangkaian utama'} · Anggaran {money(Number(asset.balance) * (coins.find(coin => coin.symbol === asset.symbol)?.price ?? 0))}</small></div></div>)}</div> : assetScanAt && <div className="empty-state"><Coins size={22}/><b>Tiada baki positif dikesan pada aset yang disokong</b><span>Ini bukan bukti bahawa wallet tiada token lain. Pengimbas hanya menyemak aset yang disenaraikan.</span></div>}
          {assetWarnings.length > 0 && <div className="notice notice-warn"><Clock3 size={18}/><div><b>Sebahagian sumber tidak dapat dibaca</b><p>{assetWarnings.join(' · ')}</p></div></div>}
        </section>}
        {page === 'scanner' && <section className="panel"><div className="panel-head"><div><h3>Coin Scanner</h3><p>Pemantauan harga aset digital dalam MYR.</p></div><button className="secondary-btn" onClick={() => void loadPrices()} disabled={loading}><RefreshCw size={15}/> Kemas kini</button></div><div className="search-box"><Search size={17}/><input value={searchText} onChange={e => setSearchText(e.target.value)} placeholder="Cari nama atau simbol coin..."/></div><CoinTable coins={filteredCoins}/><p className="footnote">Harga indikatif daripada API awam. Bukan tawaran jual beli atau nasihat pelaburan.</p></section>}
        {page === 'wallet' && <><section className="panel"><div className="panel-head"><div><h3>AAA SMART WALLET</h3><p>Pusat pantauan alamat dan sambungan kepada wallet luaran.</p></div><span className="pill pill-green">NON-CUSTODIAL</span></div><div className="notice"><LockKeyhole size={19}/><div><b>Keselamatan kunci peribadi</b><p>AAA HUNTER bukan penyedia wallet kustodian dan tidak menjana kunci peribadi. Seed phrase serta private key tidak diminta atau disimpan. Sambungan dan tandatangan transaksi dibuat melalui wallet luaran.</p></div></div><label className="field-label" htmlFor="wallet-address">Alamat awam dompet sendiri (pilihan)</label><div className="inline-form"><input id="wallet-address" value={watchAddress} onChange={e => setWatchAddress(e.target.value)} placeholder="Alamat awam untuk pantauan"/><button className="secondary-btn" onClick={() => { setSavedAddress(watchAddress.trim()); localStorage.setItem('aaa-hunter-watch-address', watchAddress.trim()); recordActivity('Alamat awam dompet disimpan untuk pantauan.'); setNotice('Alamat awam disimpan pada peranti ini.') }} disabled={!watchAddress.trim()}>Simpan</button></div>{savedAddress && <div className="saved-address"><CheckCircle2 size={16}/> Alamat dipantau: {savedAddress.slice(0,12)}…{savedAddress.slice(-8)}</div>}<p className="footnote">Alamat awam digunakan untuk imbasan baca-sahaja. Aset yang berjaya dikesan disimpan dalam vault tempatan pada peranti ini.</p><div className="panel-subhead"><h4>Alamat rangkaian tambahan</h4></div><label className="field-label" htmlFor="btc-address">Alamat Bitcoin (BTC)</label><div className="inline-form"><input id="btc-address" value={bitcoinAddress} onChange={e => setBitcoinAddress(e.target.value)} placeholder="bc1... / 1... / 3..."/><button className="secondary-btn" onClick={() => { localStorage.setItem('aaa-hunter-bitcoin-address', bitcoinAddress.trim()); recordActivity('Alamat Bitcoin disimpan untuk imbasan.'); setNotice('Alamat Bitcoin disimpan.') }}>Simpan</button></div><label className="field-label" htmlFor="sol-address">Alamat Solana (SOL)</label><div className="inline-form"><input id="sol-address" value={solanaAddress} onChange={e => setSolanaAddress(e.target.value)} placeholder="Alamat awam Solana"/><button className="secondary-btn" onClick={() => { localStorage.setItem('aaa-hunter-solana-address', solanaAddress.trim()); recordActivity('Alamat Solana disimpan untuk imbasan.'); setNotice('Alamat Solana disimpan.') }}>Simpan</button></div><label className="field-label" htmlFor="ltc-address">Alamat Litecoin (LTC)</label><div className="inline-form"><input id="ltc-address" value={litecoinAddress} onChange={e => setLitecoinAddress(e.target.value)} placeholder="Alamat LTC / ltc1..."/><button className="secondary-btn" onClick={() => { localStorage.setItem('aaa-hunter-litecoin-address', litecoinAddress.trim()); recordActivity('Alamat Litecoin disimpan untuk imbasan.'); setNotice('Alamat Litecoin disimpan.') }}>Simpan</button></div><label className="field-label" htmlFor="xrp-address">Alamat XRP Ledger (XRP)</label><div className="inline-form"><input id="xrp-address" value={xrpAddress} onChange={e => setXrpAddress(e.target.value)} placeholder="Alamat XRP bermula r..."/><button className="secondary-btn" onClick={() => { localStorage.setItem('aaa-hunter-xrp-address', xrpAddress.trim()); recordActivity('Alamat XRP disimpan untuk imbasan.'); setNotice('Alamat XRP disimpan.') }}>Simpan</button></div></section><section className="panel"><div className="panel-head"><div><h3>MY CRYPTO VAULT</h3><p>{discoveredAssets.length} baki aset positif direkodkan daripada imbasan terakhir.</p></div><span className="pill pill-blue">SIMPANAN TEMPATAN</span></div><button className="secondary-btn" onClick={() => void scanOwnedAssets()} disabled={assetScanBusy || (!savedAddress && !bitcoinAddress && !solanaAddress)}>{assetScanBusy ? "SEDANG MENGIMBAS..." : "KEMAS KINI IMBASAN ASET"}</button>{discoveredAssets.length ? <div className="activity-list">{discoveredAssets.map((asset,index) => <div className="activity-row" key={asset.network + asset.symbol + index}><Coins size={17}/><div><b>{asset.balance} {asset.symbol} · {asset.networkLabel}</b><small>{asset.contractAddress ? "Kontrak: " + asset.contractAddress : "Coin utama rangkaian"} · Nilai anggaran {money(Number(asset.balance) * (coins.find(coin => coin.symbol === asset.symbol)?.price ?? 0))}</small></div></div>)}</div> : <div className="empty-state"><Wallet size={22}/><b>Vault masih kosong</b><span>Simpan alamat awam wallet sendiri dan jalankan imbasan untuk mencari baki yang disokong.</span></div>}{assetWarnings.length > 0 && <div className="notice notice-warn"><Clock3 size={18}/><div><b>Amaran imbasan</b><p>{assetWarnings.join(" · ")}</p></div></div>}</section><section className="panel"><div className="panel-head"><div><h3>Hantar coin utama</h3><p>ETH, BNB dan AVAX melalui wallet luaran.</p></div><span className="pill pill-green">KELULUSAN WALLET</span></div><TransferDraft onSave={recordActivity}/></section><section className="panel"><div className="panel-head"><div><h3>Hantar stablecoin</h3><p>USDT dan USDC pada Ethereum atau Avalanche.</p></div><span className="pill pill-green">KONTRAK PENERBIT</span></div><TokenTransferDraft onSave={recordActivity}/></section></>}
        {page === 'convert' && <section className="panel"><div className="panel-head"><div><h3>Penukaran MYR</h3><p>Ruang perancangan nilai, bukan transaksi.</p></div><span className="pill pill-yellow">BELUM DISAMBUNG</span></div><div className="notice"><ArrowLeftRight size={19}/><div><b>Tiada penukaran atau pengeluaran automatik</b><p>Nilai MYR semasa dipaparkan daripada harga pasaran. Penjualan, pengeluaran ke bank dan pemindahan aset memerlukan tindakan manual melalui penyedia berlesen.</p></div></div><div className="conversion-note"><b>Langkah seterusnya</b><p>Integrasi harga dan kalkulator nilai akan dibina dahulu. Tiada butiran bank atau kelayakan akaun diperlukan dalam versi ini.</p></div></section>}
        {page === 'history' && <section className="panel"><div className="panel-head"><div><h3>Sejarah & audit</h3><p>Rekod imbasan, semakan dan tindakan pengguna.</p></div><span className="pill pill-blue">AUDIT LOG</span></div>{logs.length ? <div className="activity-list">{logs.map(log => <div className="activity-row" key={log.id}><FileClock size={15}/><div><b>{log.message}</b><small>{log.time}</small></div></div>)}</div> : <div className="empty-state"><FileClock size={24}/><b>Belum ada rekod</b><span>Aktiviti akan direkodkan pada peranti ini.</span></div>}</section>}
        {page === 'security' && <section className="panel"><div className="panel-head"><div><h3>Pusat keselamatan</h3><p>Prinsip perlindungan aset dan data.</p></div><span className="pill pill-green">MANUAL APPROVAL</span></div>{[['Tiada private key','Aplikasi tidak meminta atau menyimpan private key dan seed phrase.'],['Sumber rasmi','Pautan peluang mesti disahkan daripada domain rasmi projek.'],['Tiada transaksi automatik','Tuntutan, swap, jualan dan pemindahan tidak dibuat secara automatik.'],['Semakan risiko','Peluang mencurigakan, deposit wajib atau pulangan terjamin ditolak.'],['Privasi','Jangan masukkan kata laluan, OTP, nombor kad atau maklumat perbankan.']].map(([a,b]) => <div className="security-row" key={a}><ShieldCheck size={19}/><div><b>{a}</b><p>{b}</p></div><CheckCircle2 size={17} className="green-text"/></div>)}</section>}
        {page === 'autorun' && <section className="panel"><div className="panel-head"><div><h3>Enjin AUTO RUN</h3><p>Pemantauan berjadual selagi aplikasi dan pelayar kekal terbuka.</p></div><span className={autoRun ? 'pill pill-green' : 'pill pill-yellow'}>{autoRun ? 'AKTIF' : 'TIDAK AKTIF'}</span></div><div className="notice"><RefreshCw size={19}/><div><b>Skop automasi versi ini</b><p>Semak harga coin setiap 15 minit dan simpan rekod aktiviti. Ia tidak menuntut airdrop, menyambung akaun bursa, membuat deposit, menandatangani transaksi atau memindahkan aset.</p></div></div><button className={autoRun ? 'secondary-btn' : 'primary-btn'} onClick={() => { const next = !autoRun; setAutoRun(next); recordActivity(next ? 'AUTO RUN diaktifkan.' : 'AUTO RUN dihentikan.') }}>{autoRun ? 'HENTIKAN AUTO RUN' : 'AKTIFKAN AUTO RUN'}</button><p className="footnote">AUTO RUN menjalankan semakan harga, direktori sumber rasmi dan imbasan baki wallet yang telah disimpan setiap 15 minit ketika aplikasi terbuka. Ia berhenti apabila aplikasi ditutup atau sistem Android menggantung aplikasi. Ia tidak menuntut ganjaran atau menghantar transaksi secara automatik.</p></section>}
        {page === 'command' && <section className="panel"><div className="panel-head"><div><h3>Command Center</h3><p>Status semua enjin AAA CRYPTO HUNTER.</p></div><span className="pill pill-blue">FASA 1</span></div><div className="command-grid"><div className="command-card"><Search size={20}/><b>Coin Scanner</b><small>API harga awam · tersedia</small><span className="pill pill-green">ASAS SIAP</span></div><div className="command-card"><Compass size={20}/><b>Opportunity Hunter</b><small>Sumber peluang rasmi · belum disambung</small><span className="pill pill-yellow">DALAM PEMBANGUNAN</span></div><div className="command-card"><Wallet size={20}/><b>AAA Smart Wallet</b><small>Watch-only tanpa kunci peribadi</small><span className="pill pill-yellow">ASAS SAHAJA</span></div><div className="command-card"><ShieldCheck size={20}/><b>Transaction Guard</b><small>Kelulusan manual diwajibkan</small><span className="pill pill-green">POLISI AKTIF</span></div></div></section>}
        <footer className="footer-note"><span>AAA CRYPTO HUNTER V4.0 · FASA PEMBANGUNAN</span><span>{notice}</span></footer>
      </div>
    </main>
  </div>
}

function TransferDraft({ onSave }: { onSave: (message: string) => void }) {
  const [coin, setCoin] = useState('ETH')
  const [network, setNetwork] = useState('Ethereum Mainnet')
  const [address, setAddress] = useState('')
  const [amount, setAmount] = useState('')
  const [account, setAccount] = useState('')
  const [quote, setQuote] = useState<TransferQuote | null>(null)
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState('')
  const [hash, setHash] = useState('')
  const [receiptStatus, setReceiptStatus] = useState('')
  const [preflightAck, setPreflightAck] = useState(false)
  const [finalAck, setFinalAck] = useState(false)
  const connect = async () => {
    setBusy(true); setStatus('')
    try {
      const result = await connectEvmWallet(coin)
      setAccount(result.account); setNetwork(result.network.name)
      setStatus('Wallet berjaya disambungkan. Alamat penghantar dipaparkan untuk semakan.')
      onSave('Wallet ' + coin + ' disambungkan untuk sesi ini.')
    } catch (error) { setStatus(error instanceof Error ? error.message : 'Sambungan wallet gagal.') }
    finally { setBusy(false) }
  }
  const prepare = async () => {
    setBusy(true); setStatus('Menyemak rangkaian, baki dan yuran...')
    try {
      const result = await prepareNativeTransfer(coin, address, amount)
      setQuote(result); setAccount(result.from); setFinalAck(false); setHash('')
      setStatus('Sebut harga berjaya disediakan. Belum ada transaksi dihantar.')
      onSave('Sebut harga pindahan ' + amount + ' ' + coin + ' disediakan.')
    } catch (error) { setQuote(null); setStatus(error instanceof Error ? error.message : 'Semakan pindahan gagal.') }
    finally { setBusy(false) }
  }
  const send = async () => {
    if (!quote || !finalAck) return
    setBusy(true); setStatus('Menunggu kelulusan dalam aplikasi wallet...')
    try {
      const txHash = await sendNativeTransfer(quote)
      setHash(txHash); setReceiptStatus('')
      setStatus('Wallet telah menghantar transaksi ke rangkaian. Menunggu pengesahan blockchain.')
      onSave('Transaksi ' + coin + ' dihantar ke rangkaian: ' + txHash)
      setQuote(null)
    } catch (error) { setStatus(error instanceof Error ? error.message : 'Transaksi tidak berjaya dihantar.') }
    finally { setBusy(false) }
  }
  const changeCoin = (value: string) => {
    setCoin(value); setNetwork(value === 'ETH' ? 'Ethereum Mainnet' : value === 'BNB' ? 'BNB Smart Chain' : 'Avalanche C-Chain')
    setAccount(''); setQuote(null); setHash(''); setStatus(''); setPreflightAck(false); setFinalAck(false)
  }
  return <div className="transfer-form">
    <div className="notice"><ShieldCheck size={19}/><div><b>Pemindahan melalui wallet luaran</b><p>Fasa ini menyokong coin rangkaian utama ETH, BNB dan AVAX sahaja. Wallet luaran akan memaparkan permintaan tandatangan. AAA HUNTER tidak melihat atau menyimpan private key.</p></div></div>
    <div className="transfer-fields">
      <label>Coin rangkaian utama<select value={coin} onChange={e => changeCoin(e.target.value)}><option value="ETH">ETH</option><option value="BNB">BNB</option><option value="AVAX">AVAX</option></select></label>
      <label>Rangkaian<select value={network} disabled><option>{network}</option></select></label>
      <label className="wide-field">Alamat wallet penerima<input value={address} onChange={e => { setAddress(e.target.value); setQuote(null); setHash('') }} placeholder="0x... alamat penerima EVM"/></label>
      <label>Jumlah {coin}<input inputMode="decimal" value={amount} onChange={e => { setAmount(e.target.value); setQuote(null); setHash('') }} placeholder="Contoh: 0.01"/></label>
      <div className="wallet-connect-box"><span className="field-label">Wallet penghantar / penerima</span><button className="secondary-btn" onClick={() => void connect()} disabled={busy}>{busy ? 'SEDANG DIPROSES...' : account ? 'SAMBUNGAN AKTIF' : 'SAMBUNG WALLET'}</button>{account && <small>{account.slice(0,10)}…{account.slice(-8)}</small>}</div>
    </div>
    {account && <div className="receive-box"><div><b>Alamat untuk menerima {coin}</b><p>Gunakan alamat ini hanya pada rangkaian {network}.</p></div><span className="address-wrap">{account}</span><button className="secondary-btn" onClick={() => { void navigator.clipboard.writeText(account).then(() => setStatus('Alamat penerimaan disalin.')).catch(() => setStatus('Salin tidak tersedia. Sila salin alamat secara manual.')) }}>SALIN ALAMAT PENERIMAAN</button></div>}
    <label className="confirm-check"><input type="checkbox" checked={preflightAck} onChange={e => setPreflightAck(e.target.checked)}/> Saya telah menyemak alamat penerima, coin dan rangkaian. Saya faham transaksi blockchain lazimnya tidak boleh dibatalkan.</label>
    <div className="transfer-actions"><button className="secondary-btn" onClick={() => void prepare()} disabled={busy || !account || !address.trim() || !amount.trim() || !preflightAck}>SEMAK BAKI & YURAN</button></div>
    {quote && <div className="draft-result"><b>Ringkasan transaksi — semak sebelum hantar</b><span>Penghantar: {quote.from}</span><span>Penerima: {quote.to}</span><span>Jumlah: {quote.amount} {quote.symbol}</span><span>Anggaran yuran: {formatNativeAmount(quote.feeWei)} {quote.symbol}</span><span>Jumlah maksimum diperlukan: {formatNativeAmount(quote.totalWei)} {quote.symbol}</span><label className="confirm-check"><input type="checkbox" checked={finalAck} onChange={e => setFinalAck(e.target.checked)}/> Saya meluluskan penghantaran transaksi ini dan akan mengesahkannya sekali lagi dalam wallet.</label><button className="primary-btn" disabled={!finalAck || busy} onClick={() => void send()}><ArrowLeftRight size={17}/> HANTAR & LULUSKAN DALAM WALLET</button></div>}
    {status && <div className="wallet-status">{status}</div>}
    {hash && <div className="draft-result"><b>Transaction hash</b><span className="address-wrap">{hash}</span><p>Transaksi sudah dihantar ke rangkaian. Semak resit pada rangkaian {network}.</p><button className="secondary-btn" disabled={busy} onClick={async () => { setBusy(true); try { const result = await checkNativeTransferStatus(coin, hash); setReceiptStatus(result.status === 'confirmed' ? 'DISAHKAN' : result.status === 'failed' ? 'GAGAL PADA RANGKAIAN' : 'MASIH MENUNGGU'); setStatus(result.status === 'confirmed' ? 'Transaksi disahkan pada blockchain.' : result.status === 'failed' ? 'Transaksi direkodkan gagal oleh blockchain. Semak explorer sebelum tindakan lanjut.' : 'Transaksi belum mempunyai resit. Cuba semak lagi kemudian.') } catch (error) { setStatus(error instanceof Error ? error.message : 'Status transaksi tidak dapat diperiksa.') } finally { setBusy(false) } }}>SEMAK STATUS BLOCKCHAIN</button>{receiptStatus && <b>Status: {receiptStatus}</b>}</div>}
    <p className="footnote">BTC, SOL, XRP, LTC, DOGE, DOT, ADA dan token seperti USDT/USDC memerlukan adapter rangkaian atau kontrak token yang berasingan. Jangan hantar token melalui fungsi coin utama ini.</p>
  </div>
}

function TokenTransferDraft({ onSave }: { onSave: (message: string) => void }) {
  const [symbol, setSymbol] = useState<'USDT' | 'USDC'>('USDT')
  const [networkId, setNetworkId] = useState<'ethereum' | 'avalanche'>('ethereum')
  const [recipient, setRecipient] = useState('')
  const [amount, setAmount] = useState('')
  const [account, setAccount] = useState('')
  const [quote, setQuote] = useState<TokenQuote | null>(null)
  const [approved, setApproved] = useState(false)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [hash, setHash] = useState('')
  const [receipt, setReceipt] = useState('')
  const [balances, setBalances] = useState<WalletTokenBalance[]>([])
  const connect = async () => {
    setBusy(true); setMessage('')
    try { const result = await connectTokenWallet(symbol, networkId); setAccount(result.account); const currentBalances = await readWalletTokenBalances(networkId, result.account); setBalances(currentBalances); setMessage('Wallet disambungkan pada ' + result.network.name + '. Baki token berjaya dibaca.'); onSave('Wallet disambungkan untuk pemindahan ' + symbol + '.') }
    catch (error) { setMessage(error instanceof Error ? error.message : 'Sambungan gagal.') }
    finally { setBusy(false) }
  }
  const prepare = async () => {
    setBusy(true); setMessage('Menyemak kontrak, baki token dan yuran gas...')
    try { const result = await prepareTokenTransfer(symbol, networkId, recipient, amount); setQuote(result); setApproved(false); setHash(''); setReceipt(''); setMessage('Semakan berjaya. Tiada transaksi dihantar.') }
    catch (error) { setQuote(null); setMessage(error instanceof Error ? error.message : 'Semakan gagal.') }
    finally { setBusy(false) }
  }
  const send = async () => {
    if (!quote || !approved) return
    setBusy(true); setMessage('Menunggu kelulusan tandatangan dalam wallet...')
    try { const result = await sendTokenTransfer(quote); setHash(result); setQuote(null); setMessage('Transaksi dihantar ke rangkaian. Semak resit blockchain.'); onSave('Pemindahan ' + amount + ' ' + symbol + ' dihantar: ' + result) }
    catch (error) { setMessage(error instanceof Error ? error.message : 'Transaksi gagal.') }
    finally { setBusy(false) }
  }
  return <div className="transfer-form">
    <div className="notice"><ShieldCheck size={19}/><div><b>Pemindahan stablecoin rasmi</b><p>Hanya kontrak USDT/USDC yang disenaraikan oleh penerbit pada Ethereum dan Avalanche. Coin ETH atau AVAX diperlukan untuk yuran rangkaian.</p></div></div>
    <div className="transfer-fields">
      <label>Token<select value={symbol} onChange={e => { setSymbol(e.target.value as 'USDT' | 'USDC'); setQuote(null); setHash('') }}><option value="USDT">USDT</option><option value="USDC">USDC</option></select></label>
      <label>Rangkaian<select value={networkId} onChange={e => { setNetworkId(e.target.value as 'ethereum' | 'avalanche'); setAccount(''); setBalances([]); setQuote(null); setHash('') }}><option value="ethereum">Ethereum</option><option value="avalanche">Avalanche C-Chain</option></select></label>
      <label className="wide-field">Alamat penerima<input value={recipient} onChange={e => { setRecipient(e.target.value); setQuote(null); setHash('') }} placeholder="Alamat EVM 0x..."/></label>
      <label>Jumlah {symbol}<input inputMode="decimal" value={amount} onChange={e => { setAmount(e.target.value); setQuote(null); setHash('') }} placeholder="Contoh: 5.00"/></label>
      <div className="wallet-connect-box"><span className="field-label">Wallet penghantar</span><button className="secondary-btn" disabled={busy} onClick={() => void connect()}>{account ? 'WALLET DISAMBUNG' : 'SAMBUNG WALLET'}</button>{account && <small>{account.slice(0,10)}…{account.slice(-8)}</small>}</div>
    </div>
    {account && <div className="receive-box"><b>Alamat penerimaan {symbol} ({networkId === 'ethereum' ? 'Ethereum' : 'Avalanche'})</b><span className="address-wrap">{account}</span><button className="secondary-btn" onClick={() => { void navigator.clipboard.writeText(account).then(() => setMessage('Alamat disalin.')).catch(() => setMessage('Sila salin alamat secara manual.')) }}>SALIN ALAMAT</button></div>}
    {account && <div className="token-balance-grid">{balances.map(item => <div className="token-balance" key={item.symbol}><small>BAKI {item.symbol}</small><b>{item.amount}</b><span>{item.symbol}</span></div>)}</div>}
    <button className="secondary-btn" disabled={busy || !account || !recipient.trim() || !amount.trim()} onClick={() => void prepare()}>SEMAK BAKI TOKEN & YURAN</button>
    {quote && <div className="draft-result"><b>Semakan transaksi {symbol}</b><span>Penghantar: {quote.from}</span><span>Penerima: {quote.to}</span><span>Kontrak rasmi: {quote.contract}</span><span>Jumlah: {quote.amount} {symbol}</span><span>Anggaran yuran: {formatNativeAmount(quote.feeWei)} {quote.network.nativeSymbol}</span><span>Baki coin gas: {formatNativeAmount(quote.nativeBalance)} {quote.network.nativeSymbol}</span><label className="confirm-check"><input type="checkbox" checked={approved} onChange={e => setApproved(e.target.checked)}/> Saya sahkan token, rangkaian, alamat dan jumlah. Saya faham transaksi tidak boleh dibatalkan.</label><button className="primary-btn" disabled={!approved || busy} onClick={() => void send()}>HANTAR & LULUSKAN DALAM WALLET</button></div>}
    {message && <div className="wallet-status">{message}</div>}
    {hash && <div className="draft-result"><b>Transaction hash</b><span className="address-wrap">{hash}</span><p>Semak resit transaksi pada rangkaian {networkId === 'ethereum' ? 'Ethereum' : 'Avalanche'}.</p><button className="secondary-btn" disabled={busy} onClick={async () => { setBusy(true); try { const result = await checkNativeTransferStatus(networkId === 'ethereum' ? 'ETH' : 'AVAX', hash); setReceipt(result.status === 'confirmed' ? 'DISAHKAN' : result.status === 'failed' ? 'GAGAL PADA RANGKAIAN' : 'MASIH MENUNGGU'); setMessage(result.status === 'confirmed' ? 'Transaksi token disahkan pada blockchain.' : result.status === 'failed' ? 'Transaksi token gagal pada blockchain.' : 'Resit belum tersedia. Cuba semula kemudian.') } catch (error) { setMessage(error instanceof Error ? error.message : 'Semakan resit gagal.') } finally { setBusy(false) } }}>SEMAK RESIT BLOCKCHAIN</button>{receipt && <b>Status: {receipt}</b>}</div>}
    <p className="footnote">Jangan pilih rangkaian berdasarkan rupa alamat sahaja. Kontrak token dan rangkaian mesti sepadan. Token bridge atau kontrak lain tidak disokong.</p>
  </div>
}

function Stat({ icon: Icon, label, value, hint }: { icon: typeof Coins; label: string; value: string; hint: string }) {
  return <div className="stat-card"><div className="stat-top"><span>{label}</span><Icon size={18}/></div><strong>{value}</strong><small>{hint}</small></div>
}
function CoinTable({ coins }: { coins: Coin[] }) {
  return <div className="table-wrap"><table><thead><tr><th>Aset</th><th>Harga (MYR)</th><th>24 jam</th></tr></thead><tbody>{coins.map(c => <tr key={c.id}><td><div className="coin-name"><span className="coin-symbol">{c.symbol.slice(0,3)}</span><span><b>{c.name}</b><small>{c.symbol}</small></span></div></td><td className="price-cell">{c.price ? money(c.price) : '—'}</td><td className={c.change >= 0 ? 'green-text' : 'red-text'}>{c.price ? `${c.change >= 0 ? '+' : ''}${c.change.toFixed(2)}%` : '—'}</td></tr>)}</tbody></table></div>
}