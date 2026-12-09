<script setup lang="ts">
import { X } from 'lucide-vue-next'
import { nextTick, onBeforeUnmount, onMounted, ref, useId } from 'vue'

import BaseButton from '@/components/ui/BaseButton.vue'
import BaseModalFooter from '@/components/ui/BaseModalFooter.vue'

const props = defineProps<{
  title: string
  busy?: boolean
  wide?: boolean
  size?: 'default' | 'wide' | 'large'
}>()
const emit = defineEmits<{ close: [] }>()
const dialog = ref<HTMLElement>()
const titleId = useId()
let previous: HTMLElement | null = null
let oldOverflow = ''
function close() {
  if (!props.busy) {
    emit('close')
  }
}
const focusable = () => [
  ...(dialog.value?.querySelectorAll<HTMLElement>(
    'button:not(:disabled), input:not(:disabled), textarea:not(:disabled), select:not(:disabled), a[href], [tabindex="0"]',
  ) ?? []),
]
function keydown(event: KeyboardEvent) {
  if (event.key === 'Escape') {
    event.preventDefault()
    close()
  }
  if (event.key !== 'Tab') {
    return
  }
  const elements = focusable()
  const first = elements[0]
  const last = elements.at(-1)
  if (!first) {
    event.preventDefault()
    dialog.value?.focus()
    return
  }
  if (
    event.shiftKey &&
    (document.activeElement === first || document.activeElement === dialog.value)
  ) {
    event.preventDefault()
    last?.focus()
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault()
    first.focus()
  }
}
onMounted(async () => {
  previous = document.activeElement as HTMLElement
  oldOverflow = document.body.style.overflow
  document.body.style.overflow = 'hidden'
  document.getElementById('app')?.setAttribute('inert', '')
  await nextTick()
  ;(
    dialog.value?.querySelector<HTMLElement>('[autofocus]') ??
    focusable()[0] ??
    dialog.value
  )?.focus()
})
onBeforeUnmount(() => {
  document.body.style.overflow = oldOverflow
  document.getElementById('app')?.removeAttribute('inert')
  previous?.focus()
})
</script>

<template>
  <Teleport to="body">
    <div class="modal-backdrop" @click.self="close" @keydown="keydown">
      <section
        ref="dialog"
        role="dialog"
        aria-modal="true"
        :aria-labelledby="$slots.title ? undefined : titleId"
        :aria-label="$slots.title ? title : undefined"
        tabindex="-1"
        class="modal"
        :class="{ wide: wide || size === 'wide', large: size === 'large' }"
      >
        <header class="modal-head">
          <div class="modal-title">
            <slot name="title">
              <h2 :id="titleId">{{ title }}</h2>
            </slot>
          </div>
          <BaseButton variant="icon" aria-label="Закрыть" :disabled="busy" @click="close">
            <X :size="18" />
          </BaseButton>
        </header>
        <slot />
        <BaseModalFooter v-if="$slots.footer" as="footer"><slot name="footer" /></BaseModalFooter>
      </section>
    </div>
  </Teleport>
</template>

<style scoped>
.modal.wide {
  width: 640px;
}
.modal.large {
  width: 800px;
}
.modal-title {
  flex: 1;
  min-width: 0;
}
.modal-backdrop {
  position: fixed;
  inset: 0;
  z-index: 50;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
  overflow-y: auto;
  background: #000000a6;
}
.modal {
  width: 480px;
  max-width: 100%;
  max-height: calc(100dvh - 48px);
  padding: 24px;
  overflow-y: auto;
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-panel);
  background: var(--surface-panel);
  outline: none;
}
.modal-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 24px;
}
.modal-head h2 {
  font-size: 20px;
  line-height: 28px;
  font-weight: 500;
}
@media (max-width: 640px) {
  .modal-backdrop {
    padding: 12px;
  }
  .modal {
    max-height: calc(100dvh - 24px);
    padding: 20px;
  }
  .modal-head {
    margin-bottom: 24px;
  }
}
</style>
