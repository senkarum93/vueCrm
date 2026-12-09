<script setup lang="ts" generic="T extends string = string">
import { onClickOutside, useEventListener } from '@vueuse/core'
import { Check, ChevronDown } from 'lucide-vue-next'
import { computed, nextTick, ref, useId, watch } from 'vue'

import type { DropdownOption } from '@/components/ui/dropdown'

const props = withDefaults(
  defineProps<{
    modelValue?: T | null
    options: DropdownOption<T>[]
    label: string
    placeholder?: string
    disabled?: boolean
    quiet?: boolean
  }>(),
  { modelValue: null, placeholder: 'Выбрать', disabled: false, quiet: false },
)
const emit = defineEmits<{ 'update:modelValue': [value: T | null] }>()
const root = ref<HTMLElement>()
const trigger = ref<HTMLButtonElement>()
const menu = ref<HTMLElement>()
const opened = ref(false)
const activeIndex = ref(-1)
const menuStyle = ref<Record<string, string>>({})
const listId = useId()
const selected = computed(() => props.options.find((option) => option.value === props.modelValue))
let search = ''
let lastTyped = 0

function positionMenu() {
  if (!opened.value || !trigger.value) {
    return
  }
  const rect = trigger.value.getBoundingClientRect()
  const below = window.innerHeight - rect.bottom - 12
  const above = rect.top - 12
  const upward = below < 200 && above > below
  const width = Math.min(Math.max(rect.width, 224), window.innerWidth - 24)
  menuStyle.value = {
    position: 'fixed',
    width: `${width}px`,
    left: `${Math.max(12, Math.min(rect.left, window.innerWidth - width - 12))}px`,
    maxHeight: `${Math.max(64, Math.min(280, upward ? above : below))}px`,
    ...(upward
      ? { bottom: `${window.innerHeight - rect.top + 4}px` }
      : { top: `${rect.bottom + 4}px` }),
  }
}
function close() {
  opened.value = false
  search = ''
}
async function open() {
  if (props.disabled) {
    return
  }
  activeIndex.value = props.options.findIndex(
    (option) => option.value === props.modelValue && !option.disabled,
  )
  if (activeIndex.value < 0) {
    activeIndex.value = props.options.findIndex((option) => !option.disabled)
  }
  opened.value = true
  positionMenu()
  await nextTick()
  scrollActive()
}
function scrollActive() {
  menu.value
    ?.querySelector<HTMLElement>(`[data-index="${activeIndex.value}"]`)
    ?.scrollIntoView?.({ block: 'nearest' })
}
function activate(index: number) {
  activeIndex.value = index
  void nextTick(scrollActive)
}
function step(direction: number) {
  const count = props.options.length
  for (let offset = 1; offset <= count; offset++) {
    const index = (activeIndex.value + direction * offset + count) % count
    if (!props.options[index]?.disabled) {
      activate(index)
      return
    }
  }
}
function choose(option: DropdownOption<T>) {
  if (props.disabled || option.disabled) {
    return
  }
  emit('update:modelValue', option.value)
  close()
  trigger.value?.focus()
}
function keydown(event: KeyboardEvent) {
  if (event.key === 'Escape' && opened.value) {
    event.preventDefault()
    event.stopPropagation()
    close()
    return
  }
  if (event.key === 'Tab') {
    close()
    return
  }
  if (['ArrowDown', 'ArrowUp', 'Home', 'End', 'Enter', ' '].includes(event.key)) {
    event.preventDefault()
    if (!opened.value) {
      void open()
      return
    }
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      step(event.key === 'ArrowDown' ? 1 : -1)
    } else if (event.key === 'Home' || event.key === 'End') {
      const enabled = props.options
        .map((option, index) => (option.disabled ? -1 : index))
        .filter((index) => index >= 0)
      activate((event.key === 'Home' ? enabled[0] : enabled.at(-1)) ?? -1)
    } else {
      const option = props.options[activeIndex.value]
      if (option) {
        choose(option)
      }
    }
  } else if (event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) {
    event.preventDefault()
    if (!opened.value) {
      void open()
    }
    const now = Date.now()
    search = now - lastTyped > 600 ? event.key : search + event.key
    lastTyped = now
    const index = props.options.findIndex(
      (option) =>
        !option.disabled && option.label.toLocaleLowerCase().startsWith(search.toLocaleLowerCase()),
    )
    if (index >= 0) {
      activate(index)
    }
  }
}
onClickOutside(root, close)
useEventListener('resize', positionMenu)
useEventListener(
  'scroll',
  (event) => {
    if (!menu.value?.contains(event.target as Node)) {
      positionMenu()
    }
  },
  { capture: true },
)
watch(
  () => props.disabled,
  (disabled) => {
    if (disabled) {
      close()
    }
  },
)
watch(
  () => props.options,
  () => {
    if (opened.value) {
      activeIndex.value = props.options.findIndex(
        (option) => option.value === props.modelValue && !option.disabled,
      )
      positionMenu()
    }
  },
)
</script>

<template>
  <div ref="root" class="dropdown" :class="{ quiet, opened }">
    <button
      :id="`${listId}-trigger`"
      ref="trigger"
      type="button"
      role="combobox"
      class="dropdown-trigger"
      :aria-label="label"
      aria-haspopup="listbox"
      :aria-expanded="opened"
      :aria-controls="opened ? listId : undefined"
      :aria-activedescendant="opened && activeIndex >= 0 ? `${listId}-${activeIndex}` : undefined"
      :disabled="disabled"
      @click="opened ? close() : open()"
      @keydown="keydown"
    >
      <span class="dropdown-value" :class="{ placeholder: !selected }">
        <slot name="value" :option="selected">{{ selected?.label ?? placeholder }}</slot>
      </span>
      <ChevronDown :size="16" class="dropdown-chevron" aria-hidden="true" />
    </button>
    <div
      v-if="opened"
      :id="listId"
      ref="menu"
      role="listbox"
      :aria-label="label"
      class="dropdown-menu"
      :style="menuStyle"
    >
      <div v-if="!options.length" class="dropdown-empty">Нет вариантов</div>
      <div
        v-for="(option, index) in options"
        :id="`${listId}-${index}`"
        :key="option.value ?? '__none__'"
        role="option"
        :aria-selected="option.value === modelValue"
        :aria-disabled="option.disabled || undefined"
        :data-index="index"
        class="dropdown-option"
        :class="{
          active: activeIndex === index,
          selected: option.value === modelValue,
          disabled: option.disabled,
        }"
        @pointermove="!option.disabled && (activeIndex = index)"
        @mousedown.prevent
        @click="choose(option)"
      >
        <span class="option-copy">
          <slot name="option" :option="option">
            <span>{{ option.label }}</span>
            <small v-if="option.description">{{ option.description }}</small>
          </slot>
        </span>
        <Check
          v-if="option.value === modelValue"
          :size="16"
          class="option-check"
          aria-hidden="true"
        />
      </div>
    </div>
  </div>
</template>

<style scoped>
.dropdown {
  min-width: 0;
  width: 100%;
}
.dropdown-trigger {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  width: 100%;
  min-height: 40px;
  padding: 8px 12px;
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-control);
  background: var(--surface-page);
  color: var(--text-primary);
  text-align: left;
  font-size: 14px;
  line-height: 20px;
  transition:
    background var(--duration-fast) var(--ease),
    border-color var(--duration-fast) var(--ease);
}
.dropdown-trigger:hover:not(:disabled),
.opened .dropdown-trigger {
  background: var(--surface-raised);
  border-color: var(--line-strong);
}
.dropdown-trigger:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 2px;
}
.dropdown-trigger:disabled {
  cursor: default;
  opacity: 0.6;
}
.dropdown-value {
  min-width: 0;
  overflow-wrap: anywhere;
}
.placeholder {
  color: var(--text-muted);
}
.dropdown-chevron {
  flex-shrink: 0;
  color: var(--text-muted);
}
.quiet .dropdown-trigger {
  border-color: transparent;
  background: transparent;
  padding: 8px;
}
.quiet .dropdown-trigger:hover:not(:disabled),
.quiet.opened .dropdown-trigger {
  background: var(--surface-raised);
}
.dropdown-menu {
  z-index: 80;
  overflow-y: auto;
  overscroll-behavior: contain;
  padding: 4px;
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-control);
  background: var(--surface-raised);
  color: var(--text-primary);
  box-shadow: 0 12px 32px #0005;
  scrollbar-width: thin;
}
.dropdown-option {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  min-height: 36px;
  padding: 8px;
  border-radius: 4px;
  cursor: pointer;
  font-size: 14px;
  line-height: 20px;
}
.dropdown-option.active {
  background: var(--surface-hover);
}
.dropdown-option.selected {
  color: var(--accent);
}
.dropdown-option.disabled {
  opacity: 0.45;
  cursor: default;
}
.option-copy {
  display: flex;
  flex-direction: column;
  min-width: 0;
  gap: 4px;
  overflow-wrap: anywhere;
}
.option-copy small {
  color: var(--text-muted);
  font-size: 12px;
  line-height: 16px;
}
.option-check {
  flex-shrink: 0;
}
.dropdown-empty {
  padding: 12px;
  color: var(--text-muted);
  font-size: 14px;
}
</style>
