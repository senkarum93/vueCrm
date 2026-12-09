<script setup lang="ts">
import { useId } from 'vue'

import BaseInput from '@/components/ui/BaseInput.vue'

defineOptions({ inheritAttrs: false })
defineProps<{ label: string; error?: string; multiline?: boolean }>()
const model = defineModel<string | null>({ default: '' })
const id = useId()
</script>

<template>
  <div class="field">
    <label :for="id">{{ label }}</label>
    <BaseInput
      :id="id"
      v-model="model"
      v-bind="$attrs"
      :multiline="multiline"
      :aria-invalid="!!error"
      :aria-describedby="error ? `${id}-error` : undefined"
      :rows="multiline ? 4 : undefined"
    />
    <span v-if="error" :id="`${id}-error`" class="field-error">{{ error }}</span>
  </div>
</template>

<style scoped>
.field {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-bottom: 24px;
  color: var(--text-secondary);
  font-size: 12px;
  line-height: 16px;
  font-weight: 500;
}
.field-error {
  color: var(--negative);
  font-size: 12px;
  line-height: 20px;
}
</style>
