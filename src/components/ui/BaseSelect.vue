<script setup lang="ts">
import { computed } from 'vue'

const props = defineProps<{ modelValue?: string | null }>()
const emit = defineEmits<{ 'update:modelValue': [value: string | null | undefined] }>()
// Keep controlled values read-only until their owner accepts the native change.
// defineModel's local fallback would retain a role rejected by the server.
const model = computed({
  get: () => props.modelValue,
  set: (value) => emit('update:modelValue', value),
})
</script>

<template>
  <select v-model="model">
    <slot />
  </select>
</template>

<style scoped>
select {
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
select:hover:not(:disabled) {
  border-color: #ffffff30;
}
select:focus {
  border-color: var(--accent);
  outline: 2px solid #91b79d30;
  outline-offset: 0;
}
select:disabled {
  color: var(--text-secondary);
  cursor: not-allowed;
}
select {
  cursor: pointer;
  padding-right: 28px;
}
select {
  font-weight: 400;
}
</style>
