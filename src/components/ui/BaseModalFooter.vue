<script setup lang="ts">
withDefaults(defineProps<{ as?: 'div' | 'footer' }>(), { as: 'div' })
</script>

<template>
  <component :is="as" class="modal-footer"><slot /></component>
</template>

<style scoped>
.modal-footer {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 24px;
  padding-top: 20px;
  border-top: 1px solid var(--line);
}
</style>
