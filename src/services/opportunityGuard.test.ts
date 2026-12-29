import { describe, expect, it } from 'vitest'
import { assessOpportunity, type OpportunityCandidate } from './opportunityGuard'

const safeCandidate: OpportunityCandidate = {
  id: 'test-1',
  title: 'Contoh program komuniti',
  projectName: 'Example Project',
  officialUrl: 'https://example.org/rewards',
  sourceUrl: 'https://example.org/rewards',
  requirements: ['Semak syarat rasmi'],
  expiresAt: '2027-12-31T23:59:59Z',
  officialSourceConfirmed: true,
  checkedAt: '2026-12-30T00:00:00Z'
}

describe('opportunity guard', () => {
  it('does not mark an unchecked source as verified', () => {
    const result = assessOpportunity({ ...safeCandidate, officialSourceConfirmed: false, checkedAt: undefined })
    expect(result.status).toBe('NEEDS_REVIEW')
    expect(result.accepted).toBe(false)
  })

  it('rejects opportunities requiring deposits', () => {
    const result = assessOpportunity({ ...safeCandidate, requiresDeposit: true })
    expect(result.status).toBe('REJECTED')
    expect(result.accepted).toBe(false)
  })

  it('rejects requests for seed phrases or private keys', () => {
    const result = assessOpportunity({ ...safeCandidate, asksForSecret: true })
    expect(result.status).toBe('REJECTED')
  })

  it('rejects mandatory referrals', () => {
    const result = assessOpportunity({ ...safeCandidate, requiresReferral: true })
    expect(result.status).toBe('REJECTED')
  })

  it('requires official source and complete campaign details', () => {
    const result = assessOpportunity(safeCandidate)
    expect(result.status).toBe('VERIFIED_SOURCE')
    expect(result.riskScore).toBe(0)
  })

  it('rejects campaigns whose expiry date has passed', () => {
    const result = assessOpportunity({ ...safeCandidate, expiresAt: '2020-01-01T00:00:00Z' })
    expect(result.status).toBe('REJECTED')
    expect(result.accepted).toBe(false)
  })

  it('flags non-HTTPS and mismatched domains for review', () => {
    const result = assessOpportunity({ ...safeCandidate, officialUrl: 'http://example.org/rewards', sourceUrl: 'https://fake.example.net' })
    expect(result.status).toBe('NEEDS_REVIEW')
    expect(result.riskScore).toBeGreaterThan(0)
  })
})
