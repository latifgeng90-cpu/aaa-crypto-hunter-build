/**
 * Official discovery entry points. These are source directories, NOT verified live campaigns.
 * A campaign must be checked individually for dates, eligibility, costs and jurisdiction.
 */
export type TrustedSource = {
  id: string
  project: string
  officialDomain: string
  officialCampaignUrl: string
  categories: string[]
  access: 'public-directory' | 'account-required'
  notes: string
}

export const trustedSources: TrustedSource[] = [
  {
    id: 'binance-airdrop',
    project: 'Binance Airdrop Portal',
    officialDomain: 'binance.com',
    officialCampaignUrl: 'https://www.binance.com/en/airdrop',
    categories: ['airdrop', 'exchange-reward'],
    access: 'account-required',
    notes: 'Semak pengumuman dan kelayakan setiap kempen. Sesetengah kempen memerlukan pegangan aset atau pengesahan akaun.'
  },
  {
    id: 'binance-megadrop',
    project: 'Binance Megadrop',
    officialDomain: 'binance.com',
    officialCampaignUrl: 'https://www.binance.com/en/megadrop',
    categories: ['airdrop', 'web3-quest'],
    access: 'account-required',
    notes: 'Ada laluan Web3 Quest, tetapi sebahagian mata ganjaran bergantung pada BNB terkunci. Bukan peluang tanpa modal secara automatik.'
  },
  {
    id: 'okx-drops',
    project: 'OKX Drops',
    officialDomain: 'web3.okx.com',
    officialCampaignUrl: 'https://web3.okx.com/drops',
    categories: ['airdrop', 'nft', 'web3-reward'],
    access: 'public-directory',
    notes: 'Setiap acara mempunyai tempoh dan syarat sendiri; penyertaan atau tugasan tidak menjamin ganjaran.'
  },
  {
    id: 'gitcoin-grants',
    project: 'Gitcoin Grants',
    officialDomain: 'grants.gitcoin.co',
    officialCampaignUrl: 'https://grants.gitcoin.co/',
    categories: ['grants', 'builder-bounty'],
    access: 'public-directory',
    notes: 'Untuk projek dan pembina yang layak; bukan faucet coin percuma umum.'
  }
]
