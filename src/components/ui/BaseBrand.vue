<script setup lang="ts">
import { Layers } from 'lucide-vue-next'
import { RouterLink } from 'vue-router'

defineProps<{ to?: string }>()
</script>

<template>
  <component :is="to ? RouterLink : 'div'" :to="to" class="brand">
    <span class="brand-mark"><Layers :size="18" /></span>
    <span>
      дело
      <span class="brand-dot">.</span>
    </span>
  </component>
</template>

<style scoped>
.brand {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  width: fit-content;
  color: var(--text-primary);
  font-size: 22px;
  line-height: 28px;
  font-weight: 600;
}
.brand-mark {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  color: var(--text-secondary);
}
.brand-dot {
  color: var(--accent);
}
</style>
