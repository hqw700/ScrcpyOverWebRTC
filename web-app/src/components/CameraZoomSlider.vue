<template>
  <label class="lens-slider">
    {{ $t('deviceClient.cameraLiveZoom') }}
    <input type="range" min="-16" max="16" step="1" :value="position"
      @input="move" @change="reset" @pointercancel="reset" @blur="reset">
  </label>
</template>

<script setup>
import { ref } from 'vue'

const emit = defineEmits(['step'])
// Agent 只接受相对步进。松手回中，下一次拖动可以继续调节。
const position = ref(0)
function move(event) {
  const target = Number(event.target.value)
  const delta = target - position.value
  position.value = target
  for (let step = 0; step < Math.abs(delta); step++) {
    emit('step', delta > 0 ? 'zoom_in' : 'zoom_out')
  }
}
function reset(event) {
  position.value = 0
  event.target.value = 0
}
</script>

<style scoped>
.lens-slider { display: grid; gap: 8px; font-size: 12px; }
.lens-slider input { margin: 0; width: 100%; accent-color: #38bdf8; }
</style>
