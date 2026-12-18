<template>
  <div class="batch">
    <div class="bar">
      <strong>{{ b('selected', { n: selected.length }) }}</strong>
      <button v-if="selected.length" @click="selected = []">
        {{ b('clear') }}
      </button>
      <select
        v-model="action"
        :disabled="working || running"
        :aria-label="b('actions')"
      >
        <option value="">{{ b('actions') }}</option>
        <option v-for="a in actions" :key="a" :value="a">{{ b(a) }}</option>
      </select>
      <button
        class="primary"
        :disabled="!targets.length || working || running || targets.length > 50"
        @click="review"
      >
        {{ working ? b('checking') : b('review', { n: targets.length }) }}
      </button>
      <span v-if="targets.length > 50">{{ b('limit') }}</span>
      <span v-else-if="action && selected.length > targets.length">{{
        b('skip', { n: selected.length - targets.length })
      }}</span>
      <button
        class="history"
        @click="toggleHistory"
      >
        {{ b('jobs') }} {{ running ? progress(jobs[0]) : '' }}
        {{ expanded ? '▴' : '▾' }}
      </button>
    </div>
    <div v-if="error" role="alert">{{ error }}</div>
    <div v-if="expanded" class="results">
      <div class="bar" v-if="jobs.length">
        <select v-model="shown" :aria-label="b('jobs')">
          <option v-for="job in jobs" :key="job.id" :value="job.id">
            {{ new Date(job.created_at * 1000).toLocaleString() }} ·
            {{ b(job.action) }} · {{ progress(job) }}
          </option>
        </select>
        <button
          v-if="current?.items.some((v) => v.status === 'queued')"
          @click="cancel"
        >
          {{ b('cancelQueue') }}
        </button>
      </div>
      <span v-else>{{ b('empty') }}</span>
      <div v-if="current" class="items">
        <div v-for="(item, i) in current.items" :key="i" class="line">
          <span
            >{{ clusterName(item.cluster_id) }} · {{ item.name }}
            {{ item.vmid ? ' · CT ' + item.vmid : '' }}</span
          >
          <strong :class="item.status">{{ b(item.status) }}</strong>
          <small>{{ item.error }}</small>
        </div>
      </div>
    </div>
    <dialog
      ref="dialog"
      @cancel="working && $event.preventDefault()"
      @close="prepared = null"
    >
      <template v-if="prepared">
        <h3>{{ b(prepared.action) }} · {{ prepared.targets.length }}</h3>
        <p v-if="prepared.action === 'claim'">{{ b('claimWarning') }}</p>
        <p v-else-if="destructive">{{ b('danger') }}</p>
        <p v-else>{{ b('powerHint') }}</p>
        <div class="items">
          <div v-for="row in reviewRows" :key="row" class="line">{{ row }}</div>
        </div>
        <div class="failed" v-for="failure in failures" :key="failure">
          {{ failure }}
        </div>
        <p v-if="skipped">{{ b('skip', { n: skipped }) }}</p>
        <label v-if="destructive"
          >{{ b('type', { word: prepared.action.toUpperCase() }) }}
          <input v-model="confirmation" autocomplete="off" />
        </label>
        <div class="bar end">
          <button :disabled="working" @click="dialog.close()">
            {{ b('back') }}
          </button>
          <button
            :class="destructive ? 'danger' : 'primary'"
            :disabled="
              working ||
              !prepared.targets.length ||
              (destructive && confirmation !== prepared.action.toUpperCase())
            "
            @click="submit"
          >
            {{ b('confirm') }}
          </button>
        </div>
      </template>
    </dialog>
  </div>
</template>
<script setup>
import { ref, computed, onMounted, onUnmounted, watch, nextTick } from 'vue'
import { useI18n } from 'vue-i18n'
import { bulkApi, rowKey, checkKey, eligible } from './bulk'
const { t } = useI18n()
const b = (key, params) => t('orchestrator.bulk.' + key, params || {})
const props = defineProps({
  instances: Array,
  clusters: Array,
  pending: Object,
})
const selected = defineModel('selected', { type: Array, required: true })
const emit = defineEmits(['busy', 'refresh'])
const clusterName = (id) => props.clusters.find((c) => c.id === id)?.name || id
const actions = ['start', 'shutdown', 'restart', 'reset', 'claim', 'delete']
const action = ref('')
const jobs = ref([])
const shown = ref('')
const current = computed(
  () => jobs.value.find((j) => j.id === shown.value) || jobs.value[0],
)
const expanded = ref(false)
const working = ref(false)
const error = ref('')
const dialog = ref()
const confirmation = ref('')
const prepared = ref(null)
const skipped = ref(0)
const reviewRows = ref([])
const failures = ref([])
const destructive = computed(() =>
  ['reset', 'delete'].includes(prepared.value?.action),
)
const unfinished = (v) => ['queued', 'running'].includes(v.status)
const running = computed(() => !!jobs.value[0]?.items.some(unfinished))
const progress = (j) =>
  j.items.filter((v) => !unfinished(v)).length + '/' + j.items.length
const targets = computed(() =>
  props.instances.filter((v) => {
    if (
      !action.value ||
      !selected.value.includes(checkKey(v)) ||
      !eligible(v) ||
      props.pending[rowKey(v)]
    )
      return false
    if (v.discovered || action.value === 'claim')
      return v.discovered && action.value === 'claim'
    if (action.value === 'reset') return v.snapshot_status === 'ready'
    if (action.value === 'delete') return true
    return v.status === (action.value === 'start' ? 'stopped' : 'running')
  }),
)
watch(
  [jobs, () => props.instances],
  () => {
    const pending = {}
    const items = jobs.value[0]?.items.filter(unfinished) || []
    for (const v of props.instances) {
      if (
        items.some(
          (x) =>
            x.cluster_id === v.cluster_id &&
            (x.vmid ? x.vmid === v.vmid : x.name === v.name),
        )
      )
        pending[rowKey(v)] = true
    }
    emit('busy', pending)
  },
  { deep: true },
)
watch(running, (now, was) => {
  if (was && !now) emit('refresh')
})
let timer,
  generation = 0
function toggleHistory() {
  expanded.value = !expanded.value
  reload()
}
async function reload() {
  const request = ++generation
  try {
    const list = await bulkApi('batches')
    if (request !== generation) return
    jobs.value = list
    error.value = ''
    if (!shown.value) shown.value = list[0]?.id || ''
  } catch (e) {
    if (request === generation) error.value = e.message
  }
}
onMounted(() => {
  reload()
  let tick = 0
  timer = setInterval(() => {
    if (
      !document.hidden &&
      !working.value &&
      (running.value || expanded.value || ++tick % 5 === 0)
    )
      reload()
  }, 2000)
})
onUnmounted(() => clearInterval(timer))
function uid() {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (v) =>
    v.toString(16).padStart(2, '0'),
  ).join('')
}
async function send(payload) {
  generation++
  const result = await bulkApi('batches', 'POST', payload)
  error.value = ''
  jobs.value = result
  shown.value = payload.id
  expanded.value = true
  selected.value = []
  action.value = ''
  if (!running.value) emit('refresh')
}
async function cancel() {
  if (!confirm(b('cancelHint'))) return
  try {
    generation++
    jobs.value = await bulkApi('batches?id=' + current.value.id, 'DELETE')
  } catch (e) {
    alert(e.message)
  }
}
async function review() {
  working.value = true
  const kind = action.value
  const rows = targets.value.map((v) => ({ ...v }))
  skipped.value = selected.value.length - rows.length
  const request = { id: uid(), action: kind, targets: [] }
  reviewRows.value = []
  failures.value = []
  confirmation.value = ''
  try {
    for (const v of rows) {
      let label = clusterName(v.cluster_id) + ' · CT ' + v.vmid + ' · ' + v.name
      const target = {
        id: v.id,
        cluster_id: v.cluster_id,
        vmid: v.vmid,
        ownership_id: v.ownership_id,
      }
      if (kind === 'claim') {
        try {
          const data = await bulkApi(
            'instances/' +
              encodeURIComponent(v.id) +
              '/ownership?cluster_id=' +
              encodeURIComponent(v.cluster_id),
          )
          if (!data.transfer_required || !data.digest || data.vmid !== v.vmid)
            throw new Error(b('stale'))
          label =
            clusterName(v.cluster_id) +
            ' · ' +
            data.endpoint +
            ' / ' +
            data.node +
            ' · CT ' +
            data.vmid +
            ' · ' +
            data.hostname +
            ' · ' +
            data.agent_id +
            ' · ' +
            data.signal_host
          Object.assign(target, { digest: data.digest, transfer: true })
        } catch (e) {
          failures.value.push(label + ' · ' + e.message)
          continue
        }
      }
      request.targets.push(target)
      reviewRows.value.push(label)
    }
    prepared.value = request
    await nextTick()
    dialog.value.showModal()
  } catch (e) {
    alert(e.message)
  } finally {
    working.value = false
  }
}
async function submit() {
  working.value = true
  try {
    await send(prepared.value)
    dialog.value.close()
  } catch (e) {
    alert(e.message)
    await reload()
  } finally {
    working.value = false
  }
}
let createRequest
async function createBatch(config, { count, start }) {
  const name = (i) => config.name.trim() + String(i).padStart(3, '0')
  if (
    !confirm(
      b('createConfirm', {
        n: count,
        cluster: clusterName(config.cluster_id),
        first: name(start),
        last: name(start + count - 1),
      }),
    )
  )
    return false
  const payload = {
    action: 'create',
    count,
    start,
    config: JSON.parse(JSON.stringify(config)),
  }
  if (
    !createRequest ||
    JSON.stringify(createRequest.payload) !== JSON.stringify(payload)
  )
    createRequest = { id: uid(), payload }
  working.value = true
  try {
    await send({ id: createRequest.id, ...payload })
    createRequest = null
    return true
  } finally {
    working.value = false
  }
}
defineExpose({ createBatch })
</script>
<style scoped>
.batch {
  background: #121e30;
  border-top: 1px solid #29384e;
  padding: 9px 14px;
  font-size: 12px;
  color: #aec1da;
  color-scheme: dark;
}
.bar,
.line {
  display: flex;
  gap: 10px;
  align-items: center;
  flex-wrap: wrap;
}
.bar strong {
  color: #dce9fc;
}
button,
select,
input {
  padding: 6px 10px;
  border: 1px solid #364d69;
  border-radius: 5px;
  background: #1a2a41;
  color: #cde3ff;
  font: inherit;
  max-width: 100%;
}
button,
select {
  cursor: pointer;
}
button:hover:not(:disabled) {
  border-color: #67adff;
}
button:disabled,
select:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
.primary {
  background: #2267c7;
  color: white;
}
.danger {
  background: #b73542;
  color: white;
}
.history {
  margin-left: auto;
}
.results {
  margin-top: 10px;
  border-top: 1px solid #304058;
  padding-top: 10px;
}
.items {
  max-height: min(36vh, 320px);
  overflow: auto;
  margin: 9px 0;
}
.line {
  padding: 8px;
  border-bottom: 1px solid #2c3b53;
  overflow-wrap: anywhere;
}
.line span {
  min-width: 210px;
}
.failed,
.interrupted,
small,
[role='alert'] {
  color: #ffaf99;
}
.success {
  color: #57d9b6;
}
.running {
  color: #7fc1ff;
}
dialog {
  width: min(570px, 88vw);
  margin: auto;
  background: #152137;
  border: 1px solid #354962;
  border-radius: 10px;
  padding: 22px;
  color: #dce8f8;
  font-size: 14px;
}
dialog::backdrop {
  background: #0009;
}
h3 {
  margin: 0;
}
p {
  line-height: 1.6;
}
.end {
  justify-content: flex-end;
  margin-top: 16px;
}
</style>
