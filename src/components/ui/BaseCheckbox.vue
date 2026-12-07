<template>
  <input type="checkbox" />
</template>

<style scoped>
input {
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
input:hover:not(:disabled) {
  border-color: #ffffff30;
}
input:focus {
  border-color: var(--accent);
  outline: 2px solid #91b79d30;
  outline-offset: 0;
}
input:disabled {
  color: var(--text-secondary);
  cursor: not-allowed;
}
input[aria-invalid='true'] {
  border-color: #c77b75;
}
input[type='checkbox'] {
  width: 16px;
  height: 16px;
  margin: 0;
  padding: 0;
  accent-color: var(--accent);
}
</style>
