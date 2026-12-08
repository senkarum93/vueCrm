<script setup lang="ts">
import { Trash2 } from 'lucide-vue-next'
import { useForm } from 'vee-validate'
import { computed, ref } from 'vue'

import { cardSchema } from '../../../shared/schemas'
import type { BoardDetail, Card } from '../../../shared/types'
import { canEdit, PRIORITY } from '../../../shared/types'
import { useBoardActions } from '../../composables/useBoardActions'
import { toFormSchema } from '../../lib/formSchema'
import BaseBadge from '../ui/BaseBadge.vue'
import BaseButton from '../ui/BaseButton.vue'
import BaseCheckbox from '../ui/BaseCheckbox.vue'
import BaseField from '../ui/BaseField.vue'
import BaseModal from '../ui/BaseModal.vue'
import BaseModalFooter from '../ui/BaseModalFooter.vue'
import BaseSelect from '../ui/BaseSelect.vue'

const props = defineProps<{ board: BoardDetail; card?: Card; columnId: string }>()
const emit = defineEmits<{ close: [] }>()
const { execute, busy } = useBoardActions(props.board.id)
const editable = computed(() => canEdit(props.board.role))
const initial = {
  title: props.card?.title ?? '',
  description: props.card?.description ?? '',
  assigneeId: props.card?.assigneeId ?? null,
  priority: props.card?.priority ?? null,
  dueDate: props.card?.dueDate ?? null,
  labelIds: [...(props.card?.labelIds ?? [])],
}
const { defineField, errors, handleSubmit, values, setFieldValue } = useForm({
  validationSchema: toFormSchema(cardSchema),
  initialValues: initial,
})
const priorityNames: Record<PRIORITY, string> = {
  [PRIORITY.LOW]: 'Низкий',
  [PRIORITY.MEDIUM]: 'Средний',
  [PRIORITY.HIGH]: 'Высокий',
}
const [title, titleAttrs] = defineField('title'),
  [description, descriptionAttrs] = defineField('description')
const [assigneeId] = defineField('assigneeId'),
  [dueDate] = defineField('dueDate'),
  [priority] = defineField('priority')
const target = ref(props.columnId),
  deleting = ref(false)
function toggleLabel(id: string) {
  setFieldValue(
    'labelIds',
    values.labelIds?.includes(id)
      ? values.labelIds.filter((value) => value !== id)
      : [...(values.labelIds ?? []), id],
  )
}
const submit = handleSubmit(async (data) => {
  if (!editable.value) return
  if (props.card) {
    const changed = Object.fromEntries(
      Object.entries(data).filter(
        ([key, value]) =>
          JSON.stringify(value) !== JSON.stringify(initial[key as keyof typeof initial]),
      ),
    )
    if (
      Object.keys(changed).length &&
      !(await execute(`/cards/${props.card.id}`, 'PATCH', changed))
    )
      return
    if (
      target.value !== props.columnId &&
      !(await execute(`/cards/${props.card.id}/move`, 'POST', {
        columnId: target.value,
        position: props.board.cards.filter((c) => c.columnId === target.value).length,
      }))
    )
      return
  } else if (!(await execute('/cards', 'POST', { ...data, columnId: target.value }))) return
  emit('close')
})
async function remove() {
  if (props.card && (await execute(`/cards/${props.card.id}`, 'DELETE'))) emit('close')
}
</script>

<template>
  <BaseModal :title="card ? 'Карточка' : 'Новая карточка'" :busy="busy" wide @close="emit('close')">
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
            <BaseSelect v-model="assigneeId" aria-label="Исполнитель">
              <option :value="null">Не назначен</option>
              <option
                v-for="member in board.members.filter((m) => canEdit(m.role))"
                :key="member.id"
                :value="member.id"
              >
                {{ member.login }}
              </option>
            </BaseSelect>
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
            <BaseSelect v-model="priority" aria-label="Приоритет">
              <option :value="null">Не назначен</option>
              <option v-for="(label, value) in priorityNames" :key="value" :value="value">
                {{ label }}
              </option>
            </BaseSelect>
          </label>
          <label class="field">
            {{ card ? 'Переместить в колонку' : 'Колонка' }}
            <BaseSelect v-model="target" aria-label="Колонка">
              <option v-for="column in board.columns" :key="column.id" :value="column.id">
                {{ column.title }}
              </option>
            </BaseSelect>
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
      <div v-if="deleting" class="inline-confirm" role="alert">
        <span>Удалить карточку без возможности восстановления?</span>
        <BaseButton variant="danger" type="button" :disabled="busy" @click="remove">
          Удалить
        </BaseButton>
        <BaseButton type="button" :disabled="busy" @click="deleting = false">Отмена</BaseButton>
      </div>
      <BaseModalFooter>
        <BaseButton
          v-if="card && editable && !deleting"
          variant="icon"
          tone="danger"
          type="button"
          aria-label="Удалить карточку"
          :disabled="busy"
          @click="deleting = true"
        >
          <Trash2 :size="18" />
        </BaseButton>
        <span class="spacer" />
        <BaseButton type="button" :disabled="busy" @click="emit('close')">
          {{ editable ? 'Отмена' : 'Закрыть' }}
        </BaseButton>
        <BaseButton v-if="editable" variant="primary" :disabled="busy || deleting">
          {{ busy ? 'Сохраняем…' : card ? 'Сохранить' : 'Создать карточку' }}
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
.inline-confirm {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
  padding: 16px;
  margin: 16px 0;
  border: 1px solid #eeaaa320;
  border-radius: var(--radius-control);
  background: var(--negative-surface);
}
.inline-confirm > .field {
  width: 100%;
  margin-bottom: 0;
}
.inline-confirm > span:first-child {
  flex: 1;
}
@media (max-width: 640px) {
  .form-row {
    grid-template-columns: 1fr;
    gap: 0;
  }
  .inline-confirm {
    gap: 8px;
    padding: 12px;
  }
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
