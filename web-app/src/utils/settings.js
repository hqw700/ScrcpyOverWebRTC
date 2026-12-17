import { streamDefaults, bindStream, cached, readLocal, scopedKey, refreshStream, pushStream, changes, selectStream, localOnly, announce } from './streamSync.js'

export function initSettingsSync(username) {
  async function exchange(url, body) {
    const res = await fetch(url, { cache: 'no-store', ...(body ? {
      method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify(body)
    } : {}) })
    if (res.status === 404 && !body) return null
    if (!res.ok) throw Error(String(res.status))
    return res.json()
  }
  const transport = body => exchange('/api/settings/sync', body)
  transport.probe = () => exchange('/api/capabilities?client=web&client_version=1.1.0&protocol_version=2&settings_schema_version=1')
  transport.defaults = body => exchange('/api/default_settings', body)
  bindStream(location.origin, username, transport)
  return refreshStream().catch(console.warn)
}

export const defaultSettings = {
  ...streamDefaults,
  pageAudioMuted: false,
  debug: false,
  connectionPath: 'auto',
  ipPreference: 'auto',
  showStats: false,
  camera: false,
  previewDecoder: 'wasm',
  renderEngine: 'video',
  videoSource: 'display',
  cameraFacing: 'back',
  cameraId: '',
  cameraSize: '',
  cameraFps: 0,
  cameraHighSpeed: false,
  cameraAr: ''
}

function parseSettings(parsed) {
  const hasAudioDup = Object.prototype.hasOwnProperty.call(parsed, 'audioDup')
  if (parsed.bitrate > 1000) {
    parsed.bitrate = Math.max(0.1, Math.round(parsed.bitrate / 100000) / 10)
    if (parsed.minBitrate > 1000) parsed.minBitrate = Math.max(1, Math.round(parsed.minBitrate / 1000000))
    if (parsed.maxBitrate > 1000) parsed.maxBitrate = Math.max(1, Math.round(parsed.maxBitrate / 1000000))
  }
  if (parsed.previewBitrate > 1000) {
    parsed.previewBitrate = Math.max(1, Math.round(parsed.previewBitrate / 1000000))
  }
  if (parsed.audioGain === undefined) parsed.audioGain = defaultSettings.audioGain
  if (parsed.audioSource === undefined) parsed.audioSource = defaultSettings.audioSource
  if (!hasAudioDup && parsed.audioSource === 'output') parsed.audioSource = defaultSettings.audioSource
  if (parsed.audioDup === undefined) parsed.audioDup = defaultSettings.audioDup
  if (parsed.pageAudioMuted === undefined) parsed.pageAudioMuted = defaultSettings.pageAudioMuted
  if (parsed.debug === undefined) parsed.debug = defaultSettings.debug
  if (parsed.snapshotInterval === undefined) parsed.snapshotInterval = defaultSettings.snapshotInterval
  if (parsed.powerOff === undefined) parsed.powerOff = defaultSettings.powerOff
  if (parsed.connectionPath === undefined) parsed.connectionPath = defaultSettings.connectionPath
  if (parsed.ipPreference === undefined) parsed.ipPreference = defaultSettings.ipPreference
  if (parsed.showStats === undefined) parsed.showStats = defaultSettings.showStats
  if (parsed.videoCodec === undefined) parsed.videoCodec = defaultSettings.videoCodec
  if (parsed.videoCodecOptions === undefined) parsed.videoCodecOptions = defaultSettings.videoCodecOptions
  if (parsed.camera === undefined) parsed.camera = defaultSettings.camera
  if (parsed.previewFps === undefined) parsed.previewFps = defaultSettings.previewFps
  if (parsed.previewSize === undefined) parsed.previewSize = defaultSettings.previewSize
  if (parsed.previewDecoder === undefined) parsed.previewDecoder = defaultSettings.previewDecoder
  if (parsed.previewBitrate === undefined) parsed.previewBitrate = defaultSettings.previewBitrate
  if (parsed.renderEngine === undefined) parsed.renderEngine = defaultSettings.renderEngine
  if (parsed.stayAwake === undefined) parsed.stayAwake = defaultSettings.stayAwake
  if (parsed.videoSource === undefined) parsed.videoSource = defaultSettings.videoSource
  if (parsed.cameraFacing === undefined) parsed.cameraFacing = defaultSettings.cameraFacing
  if (parsed.cameraId === undefined) parsed.cameraId = defaultSettings.cameraId
  if (parsed.cameraSize === undefined) parsed.cameraSize = defaultSettings.cameraSize
  if (parsed.cameraFps === undefined) parsed.cameraFps = defaultSettings.cameraFps
  if (parsed.cameraHighSpeed === undefined) parsed.cameraHighSpeed = defaultSettings.cameraHighSpeed
  if (parsed.cameraAr === undefined) parsed.cameraAr = defaultSettings.cameraAr
  return parsed
}

const deviceKey = id => id ? 'cloudphone_settings_' + id : 'cloudphone_settings'
export function getDeviceSettings(deviceId) {
  const local = parseSettings(readLocal(deviceKey('')))
  const global = { ...defaultSettings, ...local, ...cached()?.global, videoSource: 'display' }
  if (!deviceId) return global
  const dev = readLocal(deviceKey(deviceId))
  const remote = cached()?.devices[deviceId]
  const settings = { ...global, ...(remote ? localOnly(dev) : dev), ...remote, videoSource: 'display' }
  if (settings.minBitrate > settings.maxBitrate) {
    if (remote?.minBitrate != null) settings.maxBitrate = settings.minBitrate
    else settings.minBitrate = settings.maxBitrate
  }
  return settings
}

export async function saveDeviceSettings(id, next, original = getDeviceSettings(id)) {
  const global = id ? getDeviceSettings('') : null
  const patch = changes(original, next, global)
  const key = deviceKey(id)
  const previous = readLocal(key)
  if (id && !cached()?.devices[id] && Object.keys(previous).length) {
    Object.assign(patch, changes(global, selectStream(previous), global), changes(original, next, global))
  }
  const synced = await pushStream(id, patch)
  const stored = id ? { ...previous } : { ...next }
  if (id) for (const [k,v] of Object.entries(next)) {
    if (v === global[k]) delete stored[k]
    else if (original[k] !== v) stored[k] = v
  }
  delete stored.videoSource
  localStorage.setItem(scopedKey(key), JSON.stringify(synced ? localOnly(stored) : stored))
  announce(id)
}

export function hasCustomSettings(id) {
  if (!id) return false
  const local = readLocal(deviceKey(id))
  const remote = cached()?.devices[id]
  return Object.keys(remote ? {...localOnly(local), ...remote} : local).length > 0
}

export async function deleteDeviceSettings(id) {
  if (!id) return
  await pushStream(id, {}, true)
  localStorage.setItem(scopedKey(deviceKey(id)), '{}')
  localStorage.setItem(scopedKey('cloudphone_camera_pref_' + id), '{}')
  announce(id)
}

// --- 摄像头监控专属偏好记忆（按单机隔离，独立于屏幕连接配置） ---
export const defaultCameraPreferences = {
  cameraFacing: 'back',
  cameraId: '',
  cameraSize: '1920x1080',
  cameraFps: 30,
  cameraZoomRatio: 1.0,
  cameraOrientation: 'auto',
  cameraLowPower: false,
  audioSource: 'mic'
}

export function getCameraPreferences(deviceId) {
  let pref = { ...defaultCameraPreferences }
  if (!deviceId) return pref
  try {
    const stored = JSON.stringify(readLocal('cloudphone_camera_pref_' + deviceId))
    if (stored) {
      pref = { ...pref, ...JSON.parse(stored) }
      // 清洗残留的非法/过时物理镜头ID（如 2 或 3），防止 scrcpy 启动时抛出 Camera not found 崩溃
      if (pref.cameraId && pref.cameraId !== '0' && pref.cameraId !== '1') {
        pref.cameraId = ''
      }
    }
  } catch (e) {}
  return pref
}

export function saveCameraPreferences(deviceId, pref) {
  if (!deviceId) return
  try {
    const current = getCameraPreferences(deviceId)
    const updated = { ...current, ...pref }
    localStorage.setItem(scopedKey("cloudphone_camera_pref_" + deviceId), JSON.stringify(updated))
  } catch (e) {}
}

// --- 用户级设置管控策略（管理员在用户管理中配置，服务端信令层同步强制） ---

// 设置维度 -> settings 键
export const POLICY_DIM_KEYS = {
  bitrate: ['bitrate', 'minBitrate', 'maxBitrate', 'bwe'],
  fps: ['fps'],
  resolution: ['size'],
  audio: ['audio', 'audioGain', 'audioSource', 'audioDup', 'audioLowLatency']
}

// policy(authStore.userPolicy) -> SettingsModal 的 lockedSections 数组
export function policyLockedSections(policy) {
  if (!policy) return []
  const arr = []
  if (policy.forbid_bitrate) arr.push('bitrate')
  if (policy.forbid_fps) arr.push('fps')
  if (policy.forbid_resolution) arr.push('size')
  if (policy.forbid_audio) arr.push('audio')
  return arr
}

// 将管控策略叠加到本地设置上：被禁维度使用管理员配置值
// （无配置值时保留本地显示值，服务端仍会剥离并回落设备默认）
export function applyPolicyToSettings(settings, policy) {
  if (!policy) return settings
  const enforced = policy.settings || {}
  const merged = { ...settings }
  const applyDim = (forbidden, keys) => {
    if (!forbidden) return
    for (const k of keys) {
      if (enforced[k] !== undefined) merged[k] = enforced[k]
    }
  }
  applyDim(policy.forbid_bitrate, POLICY_DIM_KEYS.bitrate)
  applyDim(policy.forbid_fps, POLICY_DIM_KEYS.fps)
  applyDim(policy.forbid_resolution, POLICY_DIM_KEYS.resolution)
  applyDim(policy.forbid_audio, POLICY_DIM_KEYS.audio)
  return merged
}
