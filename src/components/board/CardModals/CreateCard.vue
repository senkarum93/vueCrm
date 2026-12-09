<script setup lang="ts">
import { useForm } from 'vee-validate'
import { computed, ref } from 'vue'

import { cardSchema } from '../../../../shared/schemas'
import type { BoardDetail } from '../../../../shared/types'
import { canEdit, PRIORITY } from '../../../../shared/types'
import { useBoardActions } from '../../../composables/useBoardActions'
import { toFormSchema } from '../../../lib/formSchema'
import { priorityNames } from '../../../lib/priorities'
import BaseBadge from '../../ui/BaseBadge.vue'
import BaseButton from '../../ui/BaseButton.vue'
import BaseCheckbox from '../../ui/BaseCheckbox.vue'
import BaseDropdown from '../../ui/BaseDropdown.vue'
import BaseField from '../../ui/BaseField.vue'
import BaseModal from '../../ui/BaseModal.vue'
import BaseModalFooter from '../../ui/BaseModalFooter.vue'
import type { DropdownOption } from '../../ui/dropdown'

const props = defineProps<{ board: BoardDetail }>()
const emit = defineEmits<{ close: [] }>()
const { execute, busy } = useBoardActions(props.board.id)
const editable = computed(() => canEdit(props.board.role))
const initial = {
  title: '',
  description: '',
  assigneeId: null,
  priority: null,
  dueDate: null,
  labelIds: [],
}
const { defineField, errors, handleSubmit, values, setFieldValue } = useForm({
  validationSchema: toFormSchema(cardSchema),
  initialValues: initial,
})
const assigneeOptions = computed<DropdownOption[]>(() => [
  { value: null, label: 'Не назначен' },
  ...props.board.members
    .filter((member) => canEdit(member.role))
    .map((member) => ({ value: member.id, label: member.login })),
])
const columnOptions = computed<DropdownOption[]>(() =>
  props.board.columns.map((column) => ({ value: column.id, label: column.title })),
)
const priorityOptions: DropdownOption<PRIORITY>[] = [
  { value: null, label: 'Без приоритета' },
  ...Object.values(PRIORITY).map((value) => ({ value, label: priorityNames[value] })),
]
const [title, titleAttrs] = defineField('title')
const [description, descriptionAttrs] = defineField('description')
const [assigneeId] = defineField('assigneeId')
const [dueDate] = defineField('dueDate')
const [priority] = defineField('priority')
const target = ref<string | null>(props.board.columns[0]?.id ?? null)
function toggleLabel(id: string) {
  setFieldValue(
    'labelIds',
    values.labelIds?.includes(id)
      ? values.labelIds.filter((value) => value !== id)
      : [...(values.labelIds ?? []), id],
  )
}
const submit = handleSubmit(async (data) => {
  if (!editable.value || !target.value) {
    return
  }
  if (!(await execute('/cards', 'POST', { ...data, columnId: target.value }))) {
    return
  }
  emit('close')
})
</script>

<template>
  <BaseModal title="Новая карточка" :busy="busy" wide @close="emit('close')">
    <form @submit.prevent="submit">
      <fieldset :disabled="!editable || busy" class="card-form-fields">
        <BaseField
          v-model="title"
          v-bind="titleAttrs"
          label="Название"
          :error="errors.title"
          autofocus
          placeholder="Что нужно сделать?"
        />
        <BaseField
          v-model="description"
          v-bind="descriptionAttrs"
          label="Описание"
          multiline
          :error="errors.description"
          placeholder="Контекст, детали и полезные ссылки"
        />
        <div class="form-row">
          <label class="field">
            Исполнитель
            <BaseDropdown
              v-model="assigneeId"
              :options="assigneeOptions"
              label="Исполнитель"
              :disabled="!editable || busy"
            />
          </label>
          <BaseField
            :model-value="dueDate"
            label="Срок"
            type="date"
            :error="errors.dueDate"
            @update:model-value="dueDate = $event || null"
          />
        </div>
        <div class="form-row">
          <label class="field">
            Приоритет
            <BaseDropdown
              v-model="priority"
              :options="priorityOptions"
              label="Приоритет"
              :disabled="!editable || busy"
            />
          </label>
          <label class="field">
            Колонка
            <BaseDropdown
              v-model="target"
              :options="columnOptions"
              label="Колонка"
              :disabled="!editable || busy"
            />
          </label>
        </div>

        <div class="field">
          <span class="field-label">Метки</span>
          <div class="label-options">
            <label v-for="label in board.labels" :key="label.id" class="label-option">
              <BaseCheckbox
                :checked="values.labelIds?.includes(label.id)"
                @change="toggleLabel(label.id)"
              />
              <BaseBadge kind="label" :color="label.color">{{ label.name }}</BaseBadge>
            </label>
            <span v-if="!board.labels.length" class="muted small">
              Метки можно создать в настройках доски.
            </span>
          </div>
        </div>
      </fieldset>
      <p v-if="!editable" class="muted small">У тебя доступ только для просмотра.</p>
      <BaseModalFooter>
        <span class="spacer" />
        <BaseButton type="button" :disabled="busy" @click="emit('close')">
          {{ editable ? 'Отмена' : 'Закрыть' }}
        </BaseButton>
        <BaseButton v-if="editable" variant="primary" :disabled="busy || !target">
          {{ busy ? 'Создаём…' : 'Создать карточку' }}
        </BaseButton>
      </BaseModalFooter>
    </form>
  </BaseModal>
</template>

<style scoped>
.muted {
  color: var(--text-secondary);
}
.small {
  font-size: 12px;
  line-height: 20px;
}
.spacer {
  flex: 1;
}

.field {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-bottom: 24px;
  color: var(--text-secondary);
  font-size: 12px;
  line-height: 16px;
  font-weight: 500;
}
.field-label {
  font-size: 12px;
  line-height: 16px;
  font-weight: 500;
}
.field input,
.field textarea,
.field select {
  font-weight: 400;
}
.field-error {
  color: var(--negative);
  font-size: 12px;
  line-height: 20px;
}
.form-row {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}
.card-form-fields {
  min-width: 0;
  margin: 0;
  padding: 0;
  border: 0;
}
.label-options {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
}
.label-option {
  display: flex;
  align-items: center;
  gap: 8px;
  cursor: pointer;
}
</style>
