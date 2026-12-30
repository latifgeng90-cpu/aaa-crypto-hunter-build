import { trustedSources } from '../data/trustedSources'

export type SourceCheck = {
  id: string
  project: string
  url: string
  status: 'REACHABLE' | 'BLOCKED' | 'ERROR'
  title: string
  checkedAt: string
  detail: string
}

/**
 * Checks the official directory entry points from the device.
 * This is a connectivity check only: it deliberately does not label page text
 * as an active campaign or infer wallet eligibility.
 */
export async function checkOfficialOpportunitySources(): Promise<SourceCheck[]> {
  return Promise.all(trustedSources.map(async source => {
    const checkedAt = new Date().toISOString()
    const controller = new AbortController()
    const timeout = window.setTimeout(() => controller.abort(), 9000)
    try {
      const response = await fetch(source.officialCampaignUrl, {
        method: 'GET',
        mode: 'cors',
        redirect: 'follow',
        signal: controller.signal,
        headers: { Accept: 'text/html,application/xhtml+xml' }
      })
      if (!response.ok) {
        return { id: source.id, project: source.project, url: source.officialCampaignUrl, status: 'ERROR', title: '', checkedAt, detail: 'Laman rasmi memberi status HTTP ' + response.status + '.' }
      }
      const html = await response.text()
      const title = html.match(/<title[^>]*>([\\s\\S]*?)<\\/title>/i)?.[1]?.replace(/<[^>]+>/g, '').trim() ?? ''
      return {
        id: source.id,
        project: source.project,
        url: source.officialCampaignUrl,
        status: 'REACHABLE',
        title: title.slice(0, 160),
        checkedAt,
        detail: 'Laman rasmi boleh dicapai. Kandungan kempen dan kelayakan belum disahkan.'
      }
    } catch (error) {
      return {
        id: source.id,
        project: source.project,
        url: source.officialCampaignUrl,
        status: 'BLOCKED',
        title: '',
        checkedAt,
        detail: error instanceof Error && error.name === 'AbortError'
          ? 'Semakan tamat masa.'
          : 'Pelayar menyekat bacaan silang domain atau sumber tidak dapat dicapai.'
      }
    } finally {
      window.clearTimeout(timeout)
    }
  }))
}
