import { authHeaders, readError } from '@/utils/api'

export const rowKey = (v) => (v.cluster_id || '') + ':' + (v.id || v.vmid)
export const checkKey = (v) => rowKey(v) + ':' + (v.ownership_id || '')
export const eligible = (v) =>
  !v.pending_task &&
  !v.reset_phase &&
  ['running', 'stopped'].includes(v.status) &&
  (v.discovered || (v.ownership_id && !v.claim_pending))

export async function bulkApi(path, method = 'GET', data) {
  const response = await fetch('/api/pve/' + path, {
    method,
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: data ? JSON.stringify(data) : undefined,
  })
  if (!response.ok)
    throw new Error(await readError(response, response.statusText))
  return (await response.json()).data
}
