<template>
  <main class="developer">
    <section>
      <header>
        <h2>{{ t('developer.title') }}</h2>
        <span v-if="loaded" :class="{ active: enabled }">{{ t(enabled ? 'developer.on' : 'developer.off') }}</span>
        <button v-if="loaded" :disabled="busy" @click="toggle">{{ t(enabled ? 'developer.disable' : 'developer.enable') }}</button>
      </header>
      <p>{{ t(full ? 'developer.paidHint' : 'developer.hint') }}</p>
      <p v-if="error" role="alert">{{ error }}</p>
      <aside v-if="secret">
        <strong>{{ t('developer.once') }}</strong>
        <code>{{ secret }}</code>
        <button @click="secret = ''">{{ t('developer.close') }}</button>
      </aside>
      <form v-else-if="enabled" @submit.prevent="create">
        <label>{{ t('developer.name') }}<input v-model.trim="name" maxlength="24" placeholder="MCP" required /></label>
        <label>{{ t('developer.days') }}<input type="number" v-model.number="days" min="1" max="3650" required /></label>
        <fieldset>
          <legend>{{ t('developer.devices') }}</legend>
          <div class="range">
            <label><input v-model="allDevices" type="radio" :value="true" />{{ t('developer.all') }}</label>
            <label><input v-model="allDevices" type="radio" :value="false" />{{ t('developer.selected') }} · {{ ids.length }}</label>
          </div>
          <p v-if="allDevices">{{ t('developer.future') }}</p>
          <div v-else class="choices">
            <label v-for="d in devices" :key="d.id">
              <input v-model="ids" type="checkbox" :value="d.id" />
              <span>{{ d.alias || d.display_name || d.id }}<small v-if="(d.alias || d.display_name) && (d.alias || d.display_name) !== d.id">{{ d.id }}</small></span>
            </label>
            <span v-if="!devices.length">{{ t('developer.empty') }}</span>
          </div>
        </fieldset>
        <fieldset>
          <legend>{{ t('developer.scopes') }}</legend>
          <div class="choices">
            <label v-for="(label, scope) in permissions" :key="scope">
              <input type="checkbox" v-model="scopes" :value="scope" :disabled="!full" />{{ t(label) }}
            </label>
          </div>
          <p v-if="scopes.includes('input.write')">{{ t('developer.clipboard') }}</p>
        </fieldset>
        <button class="primary" :disabled="busy || (!allDevices && !ids.length) || !name">{{ t(scopes.length ? 'developer.createScoped' : 'developer.create') }}</button>
      </form>
    </section>
    <section>
      <header><h3>{{ t('developer.keys') }}</h3><router-link to="/admin/audit">{{ t('developer.audit') }}</router-link></header>
      <p v-if="!keys.length">{{ t('developer.none') }}</p>
      <article v-for="k in keys" :key="k.id">
        <div><strong>{{ k.name }}</strong><small>{{ k.id }}</small>
          <small>{{ t('developer.read') }}<template v-for="scope in k.scopes || []" :key="scope"> · {{ t(permissions[scope]) }}</template></small><p>{{ k.all_devices ? t('developer.all') : (k.device_ids || []).join(', ') }}</p></div>
        <small>{{ t('developer.expires') }} · {{ new Date(k.expires_at).toLocaleString() }}</small>
        <button :disabled="busy" @click="revoke(k.id)">{{ t('developer.revoke') }}</button>
      </article>
    </section>
    <section>
      <header><h3>{{ t('developer.setup') }}</h3><a href="/openapi/openapi.json" download="chuanyun-openapi.json">OpenAPI 3.1 JSON ↓</a></header>
      <p>{{ t('developer.guide') }}</p>
      <aside v-if="cert" class="cert">
        <header>
          <strong>{{ t(cert.ca_pem ? 'developer.ca' : 'developer.custom') }}</strong>
          <button v-if="cert.ca_pem" @click="downloadCA">{{ t('developer.download') }}</button>
        </header>
        <p v-if="cert.ca_pem">{{ t('developer.verify') }}</p>
        <code>SHA-256 · {{ cert.sha256 }}</code>
        <p v-if="!cert.host_matches" role="alert">{{ t(cert.ca_pem ? 'developer.mismatch' : 'developer.customMismatch', { host: hostname }) }}</p>
      </aside>
      <code>export CY_URL="{{ origin }}"</code>
      <template v-if="cert?.ca_pem">
        <p>{{ t('developer.trust') }}</p>
        <code>export CY_CA_CERT="$PWD/chuanyun-ca.crt"</code>
      </template>
      <code>curl {{ cert?.ca_pem ? '--cacert "$CY_CA_CERT" ' : '' }}-H "Authorization: Bearer $CY_KEY" "$CY_URL/openapi/v1/devices"</code>
    </section>
  </main>
</template>
<script setup>
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { authHeaders } from '@/utils/api'
import { useDeviceStore } from '@/stores/devices'

const { t } = useI18n()
const store = useDeviceStore()
const devices = computed(() => [...store.devices, ...store.offlineDevices])
const full = ref(false), scopes = ref([])
const permissions = { 'screen.read': 'developer.screen', 'input.write': 'developer.input', 'app.start': 'developer.app' }
const origin = window.location.origin
const hostname = window.location.hostname.replace(/^\[|\]$/g, '')
const allDevices = ref(true), cert = ref(null)

function downloadCA() {
  const href = URL.createObjectURL(new Blob([cert.value.ca_pem], { type: 'application/x-pem-file' }))
  const link = document.createElement('a')
  link.href = href
  link.download = 'chuanyun-ca.crt'
  link.click()
  setTimeout(() => URL.revokeObjectURL(href), 1000)
}
const enabled = ref(false), loaded = ref(false), busy = ref(false)
const keys = ref([]), ids = ref([]), days = ref(90)
const name = ref(''), secret = ref(''), error = ref('')

async function request(change) {
  if (busy.value) return
  busy.value = true
  error.value = ''
  try {
    const res = await fetch('/api/admin/openapi', {
      method: change ? 'POST' : 'GET',
      headers: authHeaders({ 'Content-Type': 'application/json' }),
      body: change ? JSON.stringify(change) : undefined,
      cache: 'no-store'
    })
    if (!res.ok) {
      const details = await res.json().catch(() => ({}))
      error.value = details.error === 'LICENSE_FEATURE_REQUIRED' ? t('developer.hint') : t('developer.error') + ' HTTP ' + res.status
      if (details.error === 'LICENSE_FEATURE_REQUIRED') { full.value = false; scopes.value = [] }
      return
    }
    const data = await res.json()
    cert.value = data.tls || null
    full.value = data.level === 'full'
    if (!full.value || data.secret) scopes.value = []
    enabled.value = data.enabled
    keys.value = data.keys
    loaded.value = true
    if (data.secret) {
      secret.value = data.secret
      name.value = ''
      ids.value = []
    }
  } catch (e) {
    error.value = t('developer.error') + ' ' + e.message
  } finally {
    busy.value = false
  }
}
function toggle() {
  if (!enabled.value || window.confirm(t('developer.disableAsk'))) request({ action: enabled.value ? 'disable' : 'enable' })
}
function create() {
  request({ action: 'create', scopes: scopes.value, name: name.value, all_devices: allDevices.value, device_ids: allDevices.value ? [] : ids.value, expires_at: new Date(Date.now() + days.value * 86400000).toISOString() })
}
function revoke(id) {
  if (window.confirm(t('developer.ask'))) {
    secret.value = ''
    request({ action: 'revoke', id })
  }
}
onMounted(() => { request(); store.fetchDevices() })
</script>
<style scoped>
.developer { height:100%; overflow:auto; padding:16px; box-sizing:border-box; color:#dce6f2; background:#0d1117 }
section { max-width:920px; margin:0 auto 16px; padding:22px; border:1px solid #30363d; border-radius:14px; background:#161b22 }
header,article,form { display:flex; gap:14px; align-items:center; flex-wrap:wrap }
h2,h3,p { margin:0 }
h2,h3,article div { margin-right:auto }
p,small,span { color:#9daebf; font-size:13px; line-height:1.7; overflow-wrap:anywhere }
p,form,article,aside { margin-top:14px }
article { border-top:1px solid #30363d; padding-top:12px }
small { display:block }
a,.active { color:#67d6bc; font-size:13px }
label { display:flex; gap:8px; align-items:center; font-size:14px; overflow-wrap:anywhere }
fieldset,input,button,code,aside { border:1px solid #344252; border-radius:8px; padding:9px 12px; color:inherit; background:#0d1117 }
fieldset { width:100%; min-width:0 }
.range { display:flex; flex-wrap:wrap; gap:12px 28px; margin:4px 0 10px }
.cert { border-color:#344252 }
.choices { display:grid; grid-template-columns:repeat(auto-fit,minmax(min(100%,225px),1fr)); gap:10px; max-height:200px; overflow:auto }
button { cursor:pointer; background:#263548 }
button:disabled { opacity:.5; cursor:default }
.primary { background:#226cbe; color:white }
button:hover { border-color:#60a5fa }
code { display:block; margin:10px 0; overflow-wrap:anywhere; user-select:all }
aside { border-color:#d5ab51 }
[role=alert] { color:#ff9292 }
</style>
