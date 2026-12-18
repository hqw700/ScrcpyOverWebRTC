<template>
  <div class="config-row">
    <label for="preset-id">{{ b('preset') }}</label>
    <div class="field-content">
      <div class="tools">
        <select
          id="preset-id"
          v-model="selected"
          :disabled="busy || loading"
          @change="apply"
        >
          <option value="">{{ b('manual') }}</option>
          <option v-for="p in presets" :key="p.id" :value="p.id">
            {{ p.name }}
          </option>
        </select>
        <button type="button" :disabled="busy || loading" @click="save(false)">
          {{ b('save') }}
        </button>
        <button
          v-if="current"
          type="button"
          :disabled="busy || loading"
          @click="save(true)"
        >
          {{ b('update') }}
        </button>
        <button v-if="current" type="button" :disabled="busy" @click="remove">
          {{ b('remove') }}
        </button>
      </div>
      <small>{{ b('presetHint') }}</small>
      <small v-if="message" role="status" class="notice">{{ message }}</small>
    </div>
  </div>
</template>
<script setup>
import { ref, computed, onMounted, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { bulkApi } from './bulk'
const props = defineProps({
  form: Object,
  loading: Boolean,
  templates: Array,
  outlets: Array,
  storages: Array,
})
const emit = defineEmits(['apply'])
const { t } = useI18n()
const b = (key) => t('orchestrator.bulk.' + key)
const list = ref([])
const busy = ref(false)
const selected = ref('')
const message = ref('')
const presets = computed(() =>
  list.value.filter((p) => p.config.cluster_id === props.form.cluster_id),
)
const current = computed(() =>
  presets.value.find((p) => p.id === selected.value),
)
watch(
  () => props.form.cluster_id,
  () => {
    selected.value = ''
    message.value = ''
  },
)
async function request(path, method, payload) {
  busy.value = true
  message.value = ''
  try {
    list.value = await bulkApi(path, method, payload)
    return true
  } catch (err) {
    message.value = err.message
  } finally {
    busy.value = false
  }
}
onMounted(() => request('presets'))
function apply() {
  message.value = ''
  const c = current.value?.config
  if (!c) return
  if (
    !props.templates.some((v) => v.id === c.template_id) ||
    !props.storages.some((v) => v.storage === c.storage) ||
    !props.outlets.some((v) => v.id === c.outlet_id) ||
    (c.secondary_outlet_id &&
      !props.outlets.some((v) => v.id === c.secondary_outlet_id))
  ) {
    message.value = b('stale')
    return
  }
  emit('apply', JSON.parse(JSON.stringify(c)))
  message.value = b('applied')
}
async function save(update) {
  const name = prompt(b('presetName'), update ? current.value.name : '')?.trim()
  if (!name || (update && !confirm(b('overwrite')))) return
  const config = {
    ...props.form,
    name: '',
    custom_ip: '',
    secondary_custom_ip: '',
    turnServer: '',
  }
  if (
    await request('presets', 'POST', {
      name,
      id: update ? selected.value : '',
      config,
    })
  ) {
    selected.value = presets.value.find((p) => p.name === name)?.id || ''
    message.value = b('saved')
  }
}
async function remove() {
  if (
    confirm(b('removeConfirm') + ' ' + current.value.name) &&
    (await request('presets?id=' + selected.value, 'DELETE'))
  )
    selected.value = ''
}
</script>
<style scoped>
.config-row {
  display: grid;
  grid-template-columns: 118px minmax(0, 1fr);
  align-items: start;
  gap: 10px;
  margin: 12px 0;
}
label {
  padding-top: 7px;
}
.tools {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}
button,
select {
  border: 1px solid #384d69;
  background: #142239;
  color: #bad9ff;
  border-radius: 5px;
  padding: 7px;
  cursor: pointer;
  font: inherit;
}
select {
  flex: 1;
  min-width: 105px;
  max-width: 100%;
}
button:hover {
  background: #203d60;
}
small {
  display: block;
  margin-top: 5px;
  color: #9baec7;
}
.notice {
  color: #ffcf83;
}
@media (max-width: 650px) {
  .config-row {
    grid-template-columns: 1fr;
  }
}
</style>
