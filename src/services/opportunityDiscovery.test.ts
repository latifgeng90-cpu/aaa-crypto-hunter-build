import { afterEach, describe, expect, it, vi } from 'vitest'
import { checkOfficialOpportunitySources } from './opportunityDiscovery'

describe('checkOfficialOpportunitySources', () => {
  afterEach(() => vi.restoreAllMocks())

  it('reports reachable official directories without claiming campaign verification', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      text: async () => '<html><title>Official Rewards</title></html>'
    }))
    const results = await checkOfficialOpportunitySources()
    expect(results.length).toBeGreaterThan(0)
    expect(results.every(item => item.status === 'REACHABLE')).toBe(true)
    expect(results[0].title).toBe('Official Rewards')
    expect(results[0].detail).toContain('belum disahkan')
  })

  it('reports HTTP errors instead of treating them as opportunities', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 403 }))
    const results = await checkOfficialOpportunitySources()
    expect(results.every(item => item.status === 'ERROR')).toBe(true)
    expect(results[0].detail).toContain('403')
  })

  it('reports blocked cross-origin reads without inventing results', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')))
    const results = await checkOfficialOpportunitySources()
    expect(results.every(item => item.status === 'BLOCKED')).toBe(true)
  })
})
