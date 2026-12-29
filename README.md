# AAA CRYPTO HUNTER V4.0 — Pelan pembangunan

## Prinsip produk
Aplikasi peribadi Android/PWA untuk mencari peluang kripto yang sah, memantau harga, menyimpan rekod dan mengurus pemindahan aset melalui wallet pengguna.

## AAA SMART WALLET — skop semasa
- Sambung ke wallet EVM yang disuntik oleh pelayar/wallet yang serasi.
- Papar alamat awam untuk menerima aset pada rangkaian terpilih.
- Pemindahan coin asli ETH (Ethereum), BNB (BNB Smart Chain) dan AVAX (Avalanche C-Chain).
- Semak rangkaian, alamat EVM, baki, anggaran gas dan jumlah yuran sebelum permintaan transaksi.
- Pengguna mesti meluluskan tandatangan/penghantaran dalam wallet luaran.
- Rekod transaction hash pada sejarah setempat selepas wallet memulangkan hash.
- Private key dan seed phrase tidak dihantar kepada atau disimpan oleh aplikasi.
- USDT dan USDC disokong sebagai token ERC-20 hanya pada Ethereum dan Avalanche, menggunakan alamat kontrak yang diterbitkan oleh Tether/Circle. Token bridge atau kontrak lain tidak disokong.
- BTC, SOL, XRP, LTC, DOGE, DOT dan ADA belum disokong untuk pemindahan terus.
- Pemindahan stablecoin memerlukan ETH atau AVAX untuk yuran gas.

Sumber alamat kontrak penerbit:
- Tether: https://tether.to/en/supported-protocols/
- Circle USDC Ethereum: https://www.circle.com/multi-chain-usdc/ethereum
- Circle USDC Avalanche: https://build.avax.network/integrations/circlepay

## Kawalan keselamatan wajib
- Aset yang kelihatan terbiar atau tersalah hantar pada blockchain tidak dianggap bebas dimiliki.
- Pemulihan hanya untuk aset pengguna sendiri atau tuntutan yang secara jelas membenarkan pengguna menjadi penerima.
- Tidak mengakses akaun, dompet atau aset pihak lain.
- Tidak menggunakan eksploitasi, phishing atau pemintasan kawalan platform.
- Tidak meminta seed phrase, private key, kata laluan, OTP atau API secret.
- Token yang tidak dituntut tidak dianggap bebas dimiliki; hak milik dan syarat projek mesti disahkan.
- Tiada deposit, bayaran penyertaan atau referral wajib.
- Tuntutan token, tandatangan mesej, swap, jualan dan pemindahan memerlukan tindakan serta kelulusan manual.
- Peluang tanpa pautan rasmi, syarat dan bukti kelayakan tidak boleh dilabel disahkan.

## Modul lain
- Dashboard dan navigasi asas.
- Coin Scanner: bacaan harga awam CoinGecko.
- AUTO RUN setempat: semakan harga setiap 15 minit ketika aplikasi terbuka.
- Audit log: simpanan setempat pada peranti.
- Opportunity Guard: semakan domain HTTPS, syarat, tarikh dan petunjuk risiko.
- Modul Jejak Aset Tidak Dituntut: menjejak airdrop, ganjaran protokol, refund dan pemulihan aset pengguna sendiri; belum membuat pengesanan langsung sehingga sumber/API rasmi disambungkan.
- Direktori sumber peluang sengaja kosong sehingga domain dan syarat disahkan secara manual.
- Penukaran MYR: maklumat sahaja, tiada transaksi.

## Bina
```sh
npm install
npm run test
npm run build
```

## Sekatan CI
GitLab memerlukan pengesahan identiti akaun sebelum CI jobs boleh dijalankan. APK Android belum dihasilkan.

## Pelan seterusnya
1. Ujian pada wallet EVM sebenar dan rangkaian testnet.
2. Tambah pengendalian rangkaian belum ditambah dalam wallet.
3. Luaskan liputan stablecoin hanya selepas alamat kontrak rasmi penerbit disahkan.
4. Adapter pemindahan untuk Bitcoin, Solana dan rangkaian lain.
5. Pengesahan transaksi dan paparan status receipt.
6. Penghasilan APK Android dan ujian peranti.


## Read-only EVM asset discovery
The asset scanner can query native ETH, BNB and AVAX balances plus selected USDT/USDC contracts for a wallet address supplied by its owner. It uses public JSON-RPC endpoints, does not request signing or private keys, and does not enumerate arbitrary third-party wallets. Only positive balances are shown; RPC failures are surfaced as warnings. This is an inventory aid, not proof of ownership or a claim/recovery mechanism.


## GitHub migration status
- Kod aplikasi V4.0 dipindahkan daripada projek GitLab ke branch `v4.0-gitlab-migration`.
- GitHub Actions workflow `v4-build.yml` menjalankan ujian Vitest dan binaan PWA untuk setiap push pada branch migrasi.
- Status binaan mesti disahkan melalui GitHub Actions sebelum APK atau PWA dianggap sedia digunakan.
