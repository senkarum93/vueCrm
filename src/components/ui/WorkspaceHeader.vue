<script setup lang="ts">
import SidebarToggle from '@/components/ui/SidebarToggle.vue'

defineProps<{ title: string }>()
</script>

<template>
  <header class="workspace-header">
    <SidebarToggle />
    <h1 :title="title">{{ title }}</h1>
    <div v-if="$slots.actions" class="header-actions"><slot name="actions" /></div>
  </header>
</template>

<style scoped>
.workspace-header {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
  min-height: 40px;
}
h1 {
  min-width: 0;
  margin: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 20px;
  line-height: 28px;
  font-weight: 500;
}
.header-actions {
  display: flex;
  align-items: center;
  flex-shrink: 0;
  gap: 8px;
  margin-left: auto;
}
@media (max-width: 760px) {
  .workspace-header {
    flex-wrap: wrap;
    gap: 8px;
  }
  h1 {
    flex: 1;
    font-size: 18px;
    line-height: 24px;
  }
  .header-actions {
    flex-wrap: wrap;
    max-width: 100%;
  }
}
</style>
