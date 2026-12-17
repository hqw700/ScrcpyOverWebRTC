import test from 'node:test'
import assert from 'node:assert/strict'
import { getDeviceSettings, saveDeviceSettings, deleteDeviceSettings, hasCustomSettings } from '../src/utils/settings.js'
import { bindStream, refreshStream, streamDefaults } from '../src/utils/streamSync.js'

test('sparse settings, account isolation, failed saves and reset notification', async () => {
  const store = new Map()
  globalThis.window = new EventTarget()
  globalThis.localStorage = { getItem:k => store.get(k) ?? null, setItem:(k,v) => store.set(k,v) }
  let state = {version:0, global:{...streamDefaults}, devices:{}}
  const transport = async body => {
    if (body) {
      assert.equal(body.version, state.version)
      if (body.patch.fps === 17) throw Error('403')
      const dst = body.device_id ? state.devices[body.device_id] ??= {} : state.global
      if (body.reset) state.devices[body.device_id] = {}
      for (const [k,v] of Object.entries(body.patch)) {
        if (v === null) delete dst[k]
        else dst[k] = v
      }
      state.version++
    }
    return structuredClone(state)
  }
  bindStream('server','user',transport)
  await refreshStream()
  await saveDeviceSettings('A', {...getDeviceSettings('A'), bitrate:1.5, renderEngine:'webcodecs'})
  assert.deepEqual(state.devices.A, {bitrate:1.5})
  await saveDeviceSettings('', {...getDeviceSettings(''), fps:30})
  assert.equal(getDeviceSettings('A').fps, 30)
  assert.equal(getDeviceSettings('B').bitrate, 4)
  await assert.rejects(saveDeviceSettings('', {...getDeviceSettings(''), fps:17}), /403/)
  assert.equal(getDeviceSettings('').fps, 30)
  bindStream('server','other',transport)
  assert.equal(getDeviceSettings('A').bitrate, 4)
  assert.equal(getDeviceSettings('A').renderEngine, 'video')
  bindStream('server','user',transport)
  assert.equal(getDeviceSettings('A').bitrate, 1.5)
  let reset
  window.addEventListener('cloudphone-settings-updated', e => { reset = e.detail.deviceId })
  await deleteDeviceSettings('A')
  assert.equal(reset, 'A')
  assert.equal(hasCustomSettings('A'), false)
  assert.deepEqual(getDeviceSettings('A'),getDeviceSettings(''))
})

test('mixed versions, failed writes, rollback and recovery', async () => {
  const { cached, pushStream, syncStatus, agentOptions } = await import('../src/utils/streamSync.js')
  const store = new Map()
  globalThis.window = new EventTarget()
  globalThis.localStorage = { getItem:k => store.get(k) ?? null, setItem:(k,v) => store.set(k,v) }
  let revision = 9, caps = null, global = { fps: 32, future: true }, writes = 0
  const transport = async body => {
    if (body) throw Error('404')
    return revision === null ? null : {version:revision, global:{fps:60}, devices:{}}
  }
  transport.probe = async () => caps
  transport.defaults = async body => {
    if (!body) return global
    writes++
    global = body
    return { status:'success' }
  }
  bindStream('server', 'admin', transport)
  await refreshStream()
  assert.equal(cached().version, 9)
  revision = null
  await assert.rejects(pushStream('', {fps:20}))
  assert.equal(syncStatus.value, 'legacy')
  assert.equal(writes, 0)
  await pushStream('A', {bitrate:2})
  assert.equal(writes, 0)
  await pushStream('', {fps:30})
  assert.deepEqual(global, {fps:30, future:true})
  global = null
  await refreshStream()
  assert.equal(syncStatus.value, 'local')
  await saveDeviceSettings('A', {...getDeviceSettings('A'), bitrate:3})
  for (const status of ['401','403','500','timeout']) {
    transport.probe = async () => { throw Error(status) }
    await assert.rejects(pushStream('', {fps:10}))
    assert.equal(syncStatus.value,'offline')
    assert.equal(cached().devices.A.bitrate, 3)
  }
  revision = 1
  transport.probe = async () => caps
  caps = {protocol_version:3, settings_schema_version:1, capabilities:{
    settings_sync:true, settings_revision:true, device_settings:true, settings_reset:true}}
  await refreshStream()
  assert.equal(syncStatus.value,'local')
  caps.protocol_version = 2
  await refreshStream()
  assert.equal(cached().version, 1)
  assert.equal(getDeviceSettings('A').bitrate, streamDefaults.bitrate)
  assert.deepEqual(cached().devices, {})
  assert.equal(writes, 1)
  const opts = {audio:true, audio_source:'mic', stay_awake:true, max_fps:30}
  assert.deepEqual(agentOptions(opts, {}), opts)
  assert.deepEqual(agentOptions(opts, {settings_keys:['audio']}), {audio:false, max_fps:30})
})
