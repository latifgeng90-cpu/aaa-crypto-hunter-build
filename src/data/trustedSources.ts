/**
 * Trusted source directory intentionally starts empty.
 * Add a source only after checking ownership of its domain and its current terms.
 * Never treat a listing/aggregator as proof that a campaign is legitimate.
 */
export type TrustedSource = {
  project: string
  officialDomain: string
  officialCampaignUrl: string
  lastManuallyChecked: string
  notes: string
}

export const trustedSources: TrustedSource[] = []
