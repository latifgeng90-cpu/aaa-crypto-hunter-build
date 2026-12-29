export type OpportunityCandidate = {
  id: string
  title: string
  projectName: string
  officialUrl: string
  sourceUrl: string
  requirements: string[]
  expiresAt?: string
  requiresDeposit?: boolean
  requiresReferral?: boolean
  asksForSecret?: boolean
  promisesGuaranteedProfit?: boolean
  officialSourceConfirmed?: boolean
  checkedAt?: string
}

export type OpportunityAssessment = {
  accepted: boolean
  status: 'REJECTED' | 'NEEDS_REVIEW' | 'VERIFIED_SOURCE'
  riskScore: number
  reasons: string[]
}

/**
 * Guardrail only: this does not prove that a reward exists or that a wallet is eligible.
 * A human must verify the campaign and its terms on the project's official domain.
 */
export function assessOpportunity(candidate: OpportunityCandidate): OpportunityAssessment {
  const reasons: string[] = []
  let risk = 0
  let hostname = ''

  try {
    const url = new URL(candidate.officialUrl)
    const source = new URL(candidate.sourceUrl)
    if (url.protocol !== 'https:' || source.protocol !== 'https:') {
      reasons.push('Pautan bukan HTTPS.')
      risk += 35
    }
    hostname = url.hostname.toLowerCase()
    if (source.hostname.toLowerCase() !== hostname &&
        !source.hostname.toLowerCase().endsWith('.' + hostname)) {
      reasons.push('Domain sumber tidak sepadan dengan domain rasmi projek.')
      risk += 35
    }
  } catch {
    reasons.push('URL rasmi atau URL sumber tidak sah.')
    risk += 50
  }

  if (candidate.requiresDeposit) {
    reasons.push('Deposit atau bayaran wajib dikesan; peluang ditolak.')
    risk = 100
  }
  if (candidate.requiresReferral) {
    reasons.push('Referral wajib dikesan; peluang ditolak.')
    risk = 100
  }
  if (candidate.asksForSecret) {
    reasons.push('Seed phrase, private key atau rahsia akaun diminta; peluang ditolak.')
    risk = 100
  }
  if (candidate.promisesGuaranteedProfit) {
    reasons.push('Pulangan terjamin ialah tanda amaran; peluang ditolak.')
    risk = 100
  }

  if (!candidate.title.trim() || !candidate.projectName.trim()) {
    reasons.push('Nama peluang atau projek belum lengkap.')
    risk += 20
  }
  if (!candidate.requirements.length) {
    reasons.push('Syarat kelayakan belum direkodkan.')
    risk += 10
  }
  if (candidate.expiresAt && Number.isNaN(Date.parse(candidate.expiresAt))) {
    reasons.push('Tarikh tamat tidak sah.')
    risk += 10
  } else if (candidate.expiresAt && Date.parse(candidate.expiresAt) <= Date.now()) {
    reasons.push('Kempen telah tamat.')
    risk = 100
  }
  if (!candidate.officialSourceConfirmed || !candidate.checkedAt) {
    reasons.push('Belum disahkan secara manual pada sumber rasmi.')
  }

  risk = Math.min(100, risk)
  const rejected = risk >= 100 || candidate.requiresDeposit ||
    candidate.requiresReferral || candidate.asksForSecret ||
    candidate.promisesGuaranteedProfit
  const verified = !rejected && risk === 0 &&
    candidate.officialSourceConfirmed === true &&
    Boolean(candidate.checkedAt) && candidate.requirements.length > 0 &&
    Boolean(candidate.expiresAt)

  return {
    accepted: verified,
    status: rejected ? 'REJECTED' : verified ? 'VERIFIED_SOURCE' : 'NEEDS_REVIEW',
    riskScore: risk,
    reasons: reasons.length ? reasons : ['Semakan asas lulus; kelayakan sebenar masih perlu disahkan oleh pengguna.']
  }
}
