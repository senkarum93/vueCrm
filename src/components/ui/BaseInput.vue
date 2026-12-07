<script setup lang="ts">
import { computed } from 'vue'

const props = defineProps<{ modelValue?: string | null; multiline?: boolean }>()
const emit = defineEmits<{ 'update:modelValue': [value: string] }>()
const model = computed({
  get: () => props.modelValue,
  set: (value) => emit('update:modelValue', value ?? ''),
})
</script>

<template>
  <textarea v-if="multiline" v-model="model" />
  <input v-else v-model="model" />
</template>

<style scoped>
input,
textarea {
  width: 100%;
  min-width: 0;
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-control);
  background: var(--surface-page);
  color: var(--text-primary);
  padding: 10px 12px;
  font-size: 14px;
  line-height: 20px;
  outline: none;
  transition:
    border-color var(--duration-fast) var(--ease),
    background var(--duration-fast) var(--ease);
}
input:hover:not(:disabled),
textarea:hover:not(:disabled) {
  border-color: #ffffff30;
}
input:focus,
textarea:focus {
  border-color: var(--accent);
  outline: 2px solid #91b79d30;
  outline-offset: 0;
}
input:disabled,
textarea:disabled {
  color: var(--text-secondary);
  cursor: not-allowed;
}
input[aria-invalid='true'],
textarea[aria-invalid='true'] {
  border-color: #c77b75;
}
textarea {
  resize: vertical;
  min-height: 120px;
}
input,
textarea {
  font-weight: 400;
}
</style>
