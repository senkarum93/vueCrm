<script setup lang="ts">
import { Pencil } from 'lucide-vue-next'
import { nextTick, ref, useId, watch } from 'vue'

import BaseButton from '@/components/ui/BaseButton.vue'

const props = withDefaults(
  defineProps<{
    modelValue: string
    label: string
    editing: boolean
    editable: boolean
    multiline?: boolean
    heading?: boolean
    busy?: boolean
    error?: string
    placeholder?: string
  }>(),
  { multiline: false, heading: false, busy: false, error: '', placeholder: 'Не добавлено' },
)
const emit = defineEmits<{ edit: []; cancel: []; save: [value: string] }>()
const draft = ref('')
const input = ref<HTMLInputElement | HTMLTextAreaElement>()
const errorId = useId()
const readValue = ref<HTMLElement>()
watch(
  () => props.editing,
  async (editing, wasEditing) => {
    if (editing) {
      draft.value = props.modelValue
      await nextTick()
      input.value?.focus()
      input.value?.select()
    } else if (wasEditing) {
      await nextTick()
      readValue.value?.querySelector<HTMLButtonElement>('button')?.focus()
    }
  },
  { immediate: true },
)
function cancel() {
  if (!props.busy) {
    emit('cancel')
  }
}
function keydown(event: KeyboardEvent) {
  if (event.key === 'Escape') {
    event.preventDefault()
    event.stopPropagation()
    cancel()
  } else if (props.multiline && event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
    event.preventDefault()
    if (!props.busy) {
      emit('save', draft.value)
    }
  }
}
</script>

<template>
  <div class="inline-editor" :class="{ heading }">
    <form v-if="editing && editable" @submit.prevent="emit('save', draft)" @keydown="keydown">
      <textarea
        v-if="multiline"
        ref="input"
        v-model="draft"
        :aria-label="label"
        :aria-invalid="!!error"
        :aria-describedby="error ? errorId : undefined"
        :disabled="busy"
        maxlength="10000"
        rows="6"
      />
      <input
        v-else
        ref="input"
        v-model="draft"
        type="text"
        :aria-label="label"
        :aria-invalid="!!error"
        :aria-describedby="error ? errorId : undefined"
        :disabled="busy"
        maxlength="120"
      />
      <p v-if="error" :id="errorId" class="field-error" role="alert">{{ error }}</p>
      <div class="edit-actions">
        <BaseButton type="submit" variant="primary" size="small" :disabled="busy">
          Сохранить
        </BaseButton>
        <BaseButton type="button" size="small" :disabled="busy" @click="cancel">Отмена</BaseButton>
        <span v-if="multiline" class="shortcut">Ctrl / ⌘ + Enter</span>
      </div>
    </form>
    <div v-else ref="readValue" class="read-value">
      <h2 v-if="heading">{{ modelValue }}</h2>
      <p v-else :class="{ empty: !modelValue }">{{ modelValue || placeholder }}</p>
      <BaseButton
        v-if="editable"
        type="button"
        variant="icon"
        class="edit-trigger"
        :aria-label="`Редактировать: ${label}`"
        :title="`Редактировать: ${label}`"
        :disabled="busy"
        @click="emit('edit')"
      >
        <Pencil :size="16" />
      </BaseButton>
    </div>
  </div>
</template>

<style scoped>
.inline-editor {
  min-width: 0;
  width: 100%;
}
.read-value {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  min-height: 32px;
}
h2,
p {
  min-width: 0;
  flex: 1;
  margin: 0;
  overflow-wrap: anywhere;
}
h2 {
  font-size: 24px;
  line-height: 32px;
  font-weight: 500;
}
p {
  padding-top: 4px;
  white-space: pre-wrap;
  font-size: 14px;
  line-height: 24px;
  color: var(--text-secondary);
}
p.empty {
  color: var(--text-muted);
}
.edit-trigger {
  opacity: 0;
}
.read-value:hover .edit-trigger,
.read-value:focus-within .edit-trigger {
  opacity: 1;
}
input,
textarea {
  display: block;
  width: 100%;
  min-width: 0;
  padding: 10px 12px;
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-control);
  background: var(--surface-page);
  color: var(--text-primary);
  font-size: 14px;
  line-height: 24px;
}
.heading input {
  font-size: 20px;
  line-height: 28px;
}
textarea {
  min-height: 160px;
  resize: vertical;
}
input:focus,
textarea:focus {
  outline: 2px solid var(--accent);
  outline-offset: 2px;
}
input[aria-invalid='true'],
textarea[aria-invalid='true'] {
  border-color: var(--negative);
}
.edit-actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 12px;
}
.shortcut {
  margin-left: auto;
  color: var(--text-muted);
  font-size: 12px;
  line-height: 20px;
}
p.field-error {
  color: var(--negative);
  font-size: 12px;
  line-height: 20px;
}
@media (hover: none) {
  .edit-trigger {
    opacity: 1;
  }
}
@media (max-width: 640px) {
  h2 {
    font-size: 20px;
    line-height: 28px;
  }
  .shortcut {
    display: none;
  }
}
</style>
