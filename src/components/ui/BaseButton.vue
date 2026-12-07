<script setup lang="ts">
withDefaults(
  defineProps<{
    variant?: 'default' | 'primary' | 'danger' | 'icon' | 'text'
    size?: 'default' | 'small'
    outlined?: boolean
    tone?: 'default' | 'danger'
  }>(),
  { variant: 'default', size: 'default', outlined: false, tone: 'default' },
)
</script>

<template>
  <button
    :class="[
      variant === 'icon' ? 'icon-button' : variant === 'text' ? 'text-button' : 'button',
      {
        primary: variant === 'primary',
        danger: variant === 'danger',
        'small-button': size === 'small',
        outlined,
        'danger-text': tone === 'danger',
      },
    ]"
  >
    <slot />
  </button>
</template>

<style scoped>
.button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-height: 40px;
  padding: 8px 16px;
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-control);
  background: var(--surface-raised);
  color: var(--text-primary);
  font-size: 14px;
  line-height: 20px;
  font-weight: 500;
  white-space: nowrap;
  transition:
    background var(--duration-fast) var(--ease),
    border-color var(--duration-fast) var(--ease),
    color var(--duration-fast) var(--ease);
}
.button:hover:not(:disabled) {
  background: var(--surface-hover);
  border-color: #ffffff30;
}
.button.primary {
  background: #e4e9e4;
  border-color: #e4e9e4;
  color: #1c231e;
}
.button.primary:hover:not(:disabled) {
  background: #f3f5f2;
  border-color: #f3f5f2;
}
.button.danger {
  background: var(--negative-surface);
  border-color: #f0a29b33;
  color: var(--negative);
}
.button.danger:hover:not(:disabled) {
  background: #432b2e;
  border-color: #f0a29b55;
}
.small-button {
  min-height: 36px;
  padding: 6px 12px;
  font-size: 12px;
}
.icon-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: 32px;
  height: 32px;
  padding: 0;
  border: 1px solid transparent;
  border-radius: var(--radius-control);
  background: transparent;
  color: var(--text-muted);
  transition:
    color var(--duration-fast) var(--ease),
    background var(--duration-fast) var(--ease),
    border-color var(--duration-fast) var(--ease);
}
.icon-button:hover:not(:disabled) {
  background: var(--surface-raised);
  color: var(--text-primary);
}
.icon-button.outlined {
  width: 40px;
  height: 40px;
  border-color: var(--line-strong);
  background: var(--surface-panel);
}
.icon-button.outlined:hover:not(:disabled) {
  background: var(--surface-raised);
}
.text-button {
  border: 0;
  background: transparent;
  padding: 0;
  color: var(--accent);
  font-size: inherit;
  font-weight: 500;
}
.text-button:hover:not(:disabled) {
  color: #b6d2be;
  text-decoration: underline;
  text-underline-offset: 4px;
}
.danger-text {
  color: var(--negative);
}
@media (max-width: 640px) {
  .button {
    min-height: 40px;
    padding-inline: 12px;
  }
}
</style>
