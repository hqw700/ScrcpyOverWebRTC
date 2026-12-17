import { shallowRef } from 'vue'
// Wire keys match the signaling server. Native UI preferences never leave this client.
export const streamDefaults = {
  size: 1080, fps: 60, bitrate: 4, bwe: true, minBitrate: 1, maxBitrate: 8,
  videoCodec: 'h264', videoCodecOptions: '', audio: false, audioSource: 'output',
  audioGain: 1, audioDup: true, audioLowLatency: false, powerOff: false, stayAwake: false,
  snapshotInterval: 10, previewFps: 10, previewSize: 360, previewBitrate: 1
}
export const streamKeys = Object.keys(streamDefaults)
export const selectStream = obj => Object.fromEntries(streamKeys.filter(k => obj?.[k] != null).map(k => [k, obj[k]]))
export const localOnly = obj => Object.fromEntries(Object.entries(obj).filter(([k]) => !streamKeys.includes(k)))

export const syncStatus = shallowRef('checking')
let scope = '', snapshot, request, legacy = false, queue = Promise.resolve()
export const scopedKey = key => scope ? scope + ':' + key : key
export const cached = () => snapshot
export function readLocal(key) {
  try {
    const raw = localStorage.getItem(scopedKey(key)) ?? (legacy ? localStorage.getItem(key) : null)
    return JSON.parse(raw) || {}
  } catch { return {} }
}
export function unbindStream() {
  scope = ''
  snapshot = null
  request = null
  legacy = false
  queue = Promise.resolve()
  syncStatus.value = 'checking'
}
export function bindStream(server, user, transport) {
  unbindStream()
  scope = 'stream.v1:' + JSON.stringify([server, user])
  request = transport
  const owner = 'stream.legacyOwner'
  if (!localStorage.getItem(owner)) localStorage.setItem(owner, scope)
  legacy = localStorage.getItem(owner) === scope
  const value = readLocal('snapshot.v1')
  snapshot = value.global && value.devices ? value : null
}
export function announce(deviceId = '') {
  window.dispatchEvent(new CustomEvent('cloudphone-settings-updated', { detail: { deviceId } }))
}

// Keep requests in session order. A restored backup can have a lower revision.
function serial(task) {
  const current = request
  const result = queue.then(() => {
    if (current !== request) throw Error('Session changed')
    return task(current)
  })
  queue = result.catch(() => {})
  return result
}
function record(value) {
  return value && typeof value === 'object' && !Array.isArray(value)
}
function apply(current, next, mode, notify) {
  if (current !== request) throw Error('Session changed')
  if (mode === 'sync' && (!Number.isSafeInteger(next?.version) || next.version < 0 ||
      !record(next.global) || !record(next.devices) || (next.settings_schema_version ?? 1) !== 1)) {
    throw Error('Invalid settings snapshot')
  }
  const changed = JSON.stringify(snapshot) !== JSON.stringify(next)
  if (next) localStorage.setItem(scopedKey('snapshot.v1'), JSON.stringify(next))
  else localStorage.removeItem(scopedKey('snapshot.v1'))
  snapshot = next
  syncStatus.value = mode
  if (notify && changed) announce()
}
export function compatible(caps) {
  if (caps === null) return true // v1 servers predate capability discovery
  const flags = caps?.capabilities
  if (!record(flags)) throw Error('Invalid server capabilities')
  return caps.settings_mode !== 'legacy' && caps.settings_mode !== 'local' &&
    caps.protocol_version === 2 && caps.settings_schema_version === 1 && flags.settings_sync === true &&
    flags.device_settings === true && flags.settings_revision === true && flags.settings_reset === true
}
async function discover(current) {
  if (!current) return
  try {
    const caps = current.probe ? await current.probe() : null
    if (current !== request) return
    const full = compatible(caps) ? await current() : null
    if (current !== request) return
    if (full !== null) return apply(current, full, 'sync', true)
    const canRead = caps?.settings_mode !== 'local' && caps?.capabilities?.global_settings !== false
    const global = canRead && current.defaults ? await current.defaults() : null
    if (current !== request) return
    if (global !== null && !record(global)) throw Error('Invalid legacy settings')
    const mode = global === null ? 'local' : 'legacy'
    const local = readLocal('fallback.' + mode)
    const devices = local.devices ?? snapshot?.devices ?? {}
    const next = { global: global === null ? local.global ?? snapshot?.global ?? {} : { ...streamDefaults, ...selectStream(global) }, devices }
    apply(current, next, mode, true)
  } catch (e) {
    if (current === request) syncStatus.value = 'offline'
    throw e
  }
}
export function refreshStream() {
  return serial(discover)
}
// A bound device patch is already stored in its mode-specific snapshot.
// Do not duplicate fallback fields in preferences used by future sync sessions.
export function pushStream(id, patch, reset = false) {
  return serial(async current => {
    if (!current) return false
    if (syncStatus.value !== 'sync') await discover(current)
    if (current !== request) throw Error('Session changed')
    const mode = syncStatus.value
    if (!reset && !Object.keys(patch).length) return !!id || mode !== 'local'
    try {
      if (mode === 'sync') {
        const next = await current({device_id: id || '', version: snapshot.version, settings_schema_version: 1, patch, reset})
        apply(current, next, mode, false)
        return true
      }
      const next = { global: { ...snapshot.global }, devices: { ...snapshot.devices } }
      if (id) {
        const dev = reset ? {} : { ...next.devices[id] }
        for (const [key, value] of Object.entries(patch)) {
          if (value === null) delete dev[key]
          else dev[key] = value
        }
        next.devices[id] = dev
      } else if (mode === 'legacy') {
        // Old servers replace the whole object. Preserve fields this client does not edit.
        const latest = await current.defaults()
        if (current !== request || !record(latest)) throw Error('Legacy settings changed')
        const body = { ...latest, ...patch }
        const result = await current.defaults(body)
        if (!record(result) || result.status !== 'success') throw Error('Legacy write failed')
        next.global = { ...streamDefaults, ...selectStream(body) }
      } else Object.assign(next.global, patch)
      if (current !== request) throw Error('Session changed')
      localStorage.setItem(scopedKey('fallback.' + mode), JSON.stringify(next))
      apply(current, next, mode, false)
      return !!id || mode !== 'local'
    } catch (e) {
      if (current === request) await discover(current).catch(() => {})
      throw e // never replay a failed write against another protocol
    }
  })
}
export function agentOptions(options, info) {
  if (!Array.isArray(info?.settings_keys)) return options
  const keys = new Set(info.settings_keys)
  const result = { ...options }
  if (result.audio && (!keys.has('audio') || (!keys.has('audio_source') && result.audio_source && result.audio_source !== 'output'))) result.audio = false
  for (const key of ['bwe','min_bitrate','max_bitrate','power_off','stay_awake','video_codec_options','snapshot_interval','audio_dup','audio_source','video_codec']) {
    if (!keys.has(key)) delete result[key]
  }
  if (!keys.has('video_codec')) delete result.video_codec_options
  return result
}
export function changes(base, next, global) {
  const result = {}
  for (const key of streamKeys) {
    if (next[key] !== undefined && base[key] !== next[key]) {
      result[key] = global && global[key] === next[key] ? null : next[key]
    }
  }
  return result
}
