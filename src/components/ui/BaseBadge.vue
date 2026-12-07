<script setup lang="ts">
withDefaults(defineProps<{ kind?: 'role' | 'label'; color?: string }>(), { kind: 'role' })
</script>

<template>
  <span :class="kind === 'label' ? ['label-chip', color] : 'role-badge'"><slot /></span>
</template>

<style scoped>
.role-badge {
  display: inline-flex;
  color: var(--text-muted);
  font-size: 12px;
  line-height: 16px;
  font-weight: 400;
  white-space: nowrap;
}
.label-chip {
  display: inline-block;
  padding: 4px 8px;
  border-radius: 4px;
  font-size: 12px;
  line-height: 16px;
  font-weight: 400;
  overflow-wrap: anywhere;
}
.sage {
  background: #293a30;
  color: #b7d1bf;
}
.amber {
  background: #3b3324;
  color: #ddc590;
}
.blue {
  background: #293740;
  color: #b1cbd9;
}
.rose {
  background: #3c2b30;
  color: #dfb4bd;
}
.slate {
  background: #303537;
  color: #c0c6c7;
}
</style>
