<template>
  <div v-if="ui.toast" class="toast toast-center toast-bottom z-[70]">
    <div class="alert shadow-lg py-2 text-sm" :class="alertClass">
      <span>{{ ui.toast.text }}</span>
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { ui } from '../designer/store.js'

const alertClass = computed(() => {
  if (ui.toast?.type === 'error') return 'alert-error'
  if (ui.toast?.type === 'success') return 'alert-success'
  return 'alert-info'
})
</script>
