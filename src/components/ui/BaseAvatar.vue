<script setup lang="ts">
withDefaults(defineProps<{ size?: 'default' | 'small' }>(), { size: 'default' })
</script>

<template>
  <span class="avatar" :class="{ 'small-avatar': size === 'small' }"><slot /></span>
</template>

<style scoped>
.avatar {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: 32px;
  height: 32px;
  border: 1px solid var(--line);
  border-radius: 50%;
  background: var(--surface-raised);
  color: var(--text-secondary);
  font-size: 12px;
  line-height: 16px;
  font-weight: 500;
}
.small-avatar {
  width: 28px;
  height: 28px;
  font-size: 12px;
}
</style>
