<script setup lang="ts">
import { CalendarDays, Pencil, Tags, Trash2 } from 'lucide-vue-next'
import { computed, nextTick, ref, watch } from 'vue'

import { cardPatchSchema } from '../../../../shared/schemas'
import type { BoardDetail, Card } from '../../../../shared/types'
import { canEdit, PRIORITY } from '../../../../shared/types'
import { useBoardActions } from '../../../composables/useBoardActions'
import { priorityNames } from '../../../lib/priorities'
import BaseAvatar from '../../ui/BaseAvatar.vue'
import BaseBadge from '../../ui/BaseBadge.vue'
import BaseButton from '../../ui/BaseButton.vue'
import BaseCheckbox from '../../ui/BaseCheckbox.vue'
import BaseDropdown from '../../ui/BaseDropdown.vue'
import BaseModal from '../../ui/BaseModal.vue'
import type { DropdownOption } from '../../ui/dropdown'
import InlineTextEditor from '../../ui/InlineTextEditor.vue'

type Editor = 'title' | 'description' | 'dueDate' | 'labelIds'
type Field = Editor | 'priority' | 'assigneeId'
const props = defineProps<{ board: BoardDetail; card: Card }>()
const emit = defineEmits<{ close: [] }>()
const { execute, busy } = useBoardActions(props.board.id)
const editable = computed(() => canEdit(props.board.role))
const activeEditor = ref<Editor | null>(null)
const error = ref('')
const errorField = ref('')
const status = ref('')
const deleting = ref(false)
const draftDate = ref('')
const draftLabels = ref<string[]>([])
const dateInput = ref<HTMLInputElement>()
const dateTrigger = ref<HTMLButtonElement>()
const propertiesDisabled = computed(() => busy.value || activeEditor.value !== null)
const column = computed(() => props.board.columns.find((item) => item.id === props.card.columnId))
const assignee = computed(() =>
  props.board.members.find((member) => member.id === props.card.assigneeId),
)
const labels = computed(() =>
  props.board.labels.filter((label) => props.card.labelIds.includes(label.id)),
)
const columnOptions = computed<DropdownOption[]>(() =>
  props.board.columns.map((item) => ({ value: item.id, label: item.title })),
)
const assigneeOptions = computed<DropdownOption[]>(() => [
  { value: null, label: 'Не назначен' },
  ...props.board.members
    .filter((member) => canEdit(member.role))
    .map((member) => ({ value: member.id, label: member.login })),
])
const priorityOptions: DropdownOption<PRIORITY>[] = [
  { value: null, label: 'Без приоритета' },
  ...Object.values(PRIORITY).map((value) => ({ value, label: priorityNames[value] })),
]
const dueDateText = computed(() =>
  props.card.dueDate
    ? new Date(`${props.card.dueDate}T00:00:00`).toLocaleDateString('ru-RU', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      })
    : 'Не указан',
)
const overdue = computed(
  () => !!props.card.dueDate && props.card.dueDate < new Date().toLocaleDateString('en-CA'),
)

async function startEditor(field: Editor) {
  if (!editable.value || busy.value || activeEditor.value) {
    return
  }
  error.value = ''
  status.value = ''
  activeEditor.value = field
  if (field === 'dueDate') {
    draftDate.value = props.card.dueDate ?? ''
    await nextTick()
    dateInput.value?.focus()
  } else if (field === 'labelIds') {
    draftLabels.value = [...props.card.labelIds]
  }
}
function cancelEditor() {
  if (!busy.value) {
    const wasDate = activeEditor.value === 'dueDate'
    activeEditor.value = null
    error.value = ''
    if (wasDate) {
      void nextTick(() => dateTrigger.value?.focus())
    }
  }
}
function canStart(field: Editor) {
  return editable.value && (!activeEditor.value || activeEditor.value === field)
}
async function saveField(field: Field, value: unknown) {
  if (!editable.value || busy.value) {
    return
  }
  error.value = ''
  errorField.value = field
  status.value = ''
  const parsed = cardPatchSchema.safeParse({ [field]: value })
  if (!parsed.success) {
    error.value = parsed.error.issues[0]?.message ?? 'Проверь значение поля'
    return
  }
  const saved = await execute(`/cards/${props.card.id}`, 'PATCH', parsed.data)
  if (!saved) {
    error.value = 'Не удалось сохранить. Изменения остались в поле — попробуй ещё раз.'
    return
  }
  if (activeEditor.value === field) {
    cancelEditor()
  }
  status.value = 'Сохранено'
}
async function moveCard(columnId: string | null) {
  if (!editable.value || busy.value || !columnId || columnId === props.card.columnId) {
    return
  }
  error.value = ''
  errorField.value = 'columnId'
  status.value = ''
  const moved = await execute(`/cards/${props.card.id}/move`, 'POST', {
    columnId,
    position: props.board.cards.filter((card) => card.columnId === columnId).length,
  })
  if (moved) {
    status.value = 'Карточка перемещена'
  } else {
    error.value = 'Не удалось переместить карточку. Попробуй ещё раз.'
  }
}
function toggleLabel(id: string) {
  draftLabels.value = draftLabels.value.includes(id)
    ? draftLabels.value.filter((value) => value !== id)
    : [...draftLabels.value, id]
}
async function removeCard() {
  if (!editable.value || busy.value) {
    return
  }
  if (await execute(`/cards/${props.card.id}`, 'DELETE')) {
    emit('close')
  }
}
watch(editable, (allowed) => {
  if (!allowed) {
    activeEditor.value = null
    deleting.value = false
    error.value = ''
  }
})
</script>

<template>
  <BaseModal :title="card.title" :busy="busy" size="large" @close="emit('close')">
    <template #title>
      <InlineTextEditor
        :model-value="card.title"
        label="Название"
        heading
        :editing="activeEditor === 'title'"
        :editable="canStart('title')"
        :busy="busy"
        :error="errorField === 'title' ? error : ''"
        @edit="startEditor('title')"
        @cancel="cancelEditor"
        @save="saveField('title', $event)"
      />
    </template>
    <div class="card-detail">
      <div class="card-content">
        <section class="description-section" aria-label="Описание карточки">
          <h3>Описание</h3>
          <InlineTextEditor
            :model-value="card.description"
            label="Описание"
            multiline
            placeholder="Описание не добавлено"
            :editing="activeEditor === 'description'"
            :editable="canStart('description')"
            :busy="busy"
            :error="errorField === 'description' ? error : ''"
            @edit="startEditor('description')"
            @cancel="cancelEditor"
            @save="saveField('description', $event)"
          />
        </section>
        <section class="labels-section" aria-label="Метки карточки">
          <div class="section-heading">
            <h3>
              <Tags :size="16" />
              Метки
            </h3>
            <BaseButton
              v-if="editable && activeEditor !== 'labelIds'"
              type="button"
              variant="icon"
              class="edit-trigger"
              aria-label="Редактировать: Метки"
              title="Редактировать метки"
              :disabled="propertiesDisabled || !board.labels.length"
              @click="startEditor('labelIds')"
            >
              <Pencil :size="16" />
            </BaseButton>
          </div>
          <form
            v-if="activeEditor === 'labelIds' && editable"
            @submit.prevent="saveField('labelIds', draftLabels)"
            @keydown.esc.stop.prevent="cancelEditor"
          >
            <div class="label-picker">
              <label v-for="label in board.labels" :key="label.id" class="label-option">
                <BaseCheckbox
                  :checked="draftLabels.includes(label.id)"
                  :disabled="busy"
                  @change="toggleLabel(label.id)"
                />
                <BaseBadge kind="label" :color="label.color">{{ label.name }}</BaseBadge>
              </label>
            </div>
            <p v-if="error && errorField === 'labelIds'" class="field-error" role="alert">
              {{ error }}
            </p>
            <div class="edit-actions">
              <BaseButton type="submit" variant="primary" size="small" :disabled="busy">
                Сохранить
              </BaseButton>
              <BaseButton type="button" size="small" :disabled="busy" @click="cancelEditor">
                Отмена
              </BaseButton>
            </div>
          </form>
          <div v-else class="label-values">
            <BaseBadge v-for="label in labels" :key="label.id" kind="label" :color="label.color">
              {{ label.name }}
            </BaseBadge>
            <span v-if="!labels.length" class="empty">
              {{ board.labels.length ? 'Без меток' : 'На доске пока нет меток' }}
            </span>
          </div>
        </section>
      </div>
      <aside class="card-properties" aria-label="Свойства карточки">
        <div class="property">
          <h3>Колонка</h3>
          <BaseDropdown
            v-if="editable"
            :model-value="card.columnId"
            :options="columnOptions"
            label="Колонка"
            quiet
            :disabled="propertiesDisabled"
            @update:model-value="moveCard"
          >
            <template #value="{ option }">
              <span class="property-value">
                <span class="column-mark" />
                {{ option?.label }}
              </span>
            </template>
          </BaseDropdown>
          <p v-else class="static-value">{{ column?.title }}</p>
        </div>
        <div class="property">
          <h3>Исполнитель</h3>
          <BaseDropdown
            v-if="editable"
            :model-value="card.assigneeId"
            :options="assigneeOptions"
            label="Исполнитель"
            quiet
            :disabled="propertiesDisabled"
            @update:model-value="saveField('assigneeId', $event)"
          >
            <template #value="{ option }">
              <span class="property-value">
                <BaseAvatar v-if="assignee" size="small">
                  {{ assignee.login.slice(0, 2).toUpperCase() }}
                </BaseAvatar>
                {{ option?.label ?? 'Не назначен' }}
              </span>
            </template>
          </BaseDropdown>
          <p v-else class="static-value">{{ assignee?.login ?? 'Не назначен' }}</p>
        </div>
        <div class="property">
          <h3>Приоритет</h3>
          <BaseDropdown
            v-if="editable"
            :model-value="card.priority ?? null"
            :options="priorityOptions"
            label="Приоритет"
            quiet
            :disabled="propertiesDisabled"
            @update:model-value="saveField('priority', $event)"
          >
            <template #value="{ option }">
              <span class="property-value">
                <span v-if="card.priority" class="priority-mark" :class="card.priority" />
                {{ option?.label }}
              </span>
            </template>
            <template #option="{ option }">
              <span class="property-value">
                <span v-if="option.value" class="priority-mark" :class="option.value" />
                {{ option.label }}
              </span>
            </template>
          </BaseDropdown>
          <p v-else class="static-value property-value">
            <span v-if="card.priority" class="priority-mark" :class="card.priority" />
            {{ card.priority ? priorityNames[card.priority] : 'Без приоритета' }}
          </p>
        </div>
        <div class="property">
          <h3>Срок</h3>
          <form
            v-if="activeEditor === 'dueDate' && editable"
            class="date-editor"
            @submit.prevent="saveField('dueDate', draftDate || null)"
            @keydown.esc.stop.prevent="cancelEditor"
          >
            <input
              ref="dateInput"
              v-model="draftDate"
              type="date"
              aria-label="Срок"
              :disabled="busy"
              :aria-invalid="!!error && errorField === 'dueDate'"
            />
            <p v-if="error && errorField === 'dueDate'" class="field-error" role="alert">
              {{ error }}
            </p>
            <div class="edit-actions">
              <BaseButton type="submit" variant="primary" size="small" :disabled="busy">
                Сохранить
              </BaseButton>
              <BaseButton type="button" size="small" :disabled="busy" @click="cancelEditor">
                Отмена
              </BaseButton>
            </div>
            <BaseButton
              v-if="card.dueDate"
              type="button"
              variant="text"
              class="clear-date"
              :disabled="busy"
              @click="saveField('dueDate', null)"
            >
              Убрать срок
            </BaseButton>
          </form>
          <button
            v-else-if="editable"
            ref="dateTrigger"
            type="button"
            class="date-trigger"
            :class="{ overdue }"
            :disabled="propertiesDisabled"
            aria-label="Редактировать: Срок"
            @click="startEditor('dueDate')"
          >
            <CalendarDays :size="16" />
            <span>{{ dueDateText }}</span>
            <Pencil :size="14" class="date-pencil" />
          </button>
          <p v-else class="static-value" :class="{ overdue }">{{ dueDateText }}</p>
          <span v-if="overdue" class="overdue-note">Просрочено</span>
        </div>
      </aside>
    </div>
    <p
      v-if="error && !['title', 'description', 'dueDate', 'labelIds'].includes(errorField)"
      class="field-error"
      role="alert"
    >
      {{ error }}
    </p>
    <template #footer>
      <div v-if="deleting" class="delete-confirm" role="alert">
        <p>Удалить карточку? Это действие нельзя отменить.</p>
        <BaseButton type="button" variant="danger" :disabled="busy" @click="removeCard">
          Удалить
        </BaseButton>
        <BaseButton type="button" :disabled="busy" @click="deleting = false">Отмена</BaseButton>
      </div>
      <div v-else class="detail-footer">
        <BaseButton
          v-if="editable"
          type="button"
          variant="icon"
          tone="danger"
          aria-label="Удалить карточку"
          title="Удалить карточку"
          :disabled="busy || !!activeEditor"
          @click="deleting = true"
        >
          <Trash2 :size="16" />
        </BaseButton>
        <span class="save-status" role="status">
          {{
            busy
              ? 'Сохраняем…'
              : !editable
                ? 'Доступ только для просмотра'
                : status || 'Сохраняй изменения в каждом поле'
          }}
        </span>
        <BaseButton type="button" size="small" :disabled="busy" @click="emit('close')">
          Закрыть
        </BaseButton>
      </div>
    </template>
  </BaseModal>
</template>

<style scoped>
.card-detail {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 216px;
  gap: 32px;
}
.card-content {
  min-width: 0;
}
h3 {
  margin: 0;
  color: var(--text-muted);
  font-size: 12px;
  line-height: 20px;
  font-weight: 500;
}
.description-section > h3 {
  margin-bottom: 12px;
}
.labels-section {
  margin-top: 32px;
}
.section-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  min-height: 32px;
  margin-bottom: 8px;
}
.section-heading h3 {
  display: flex;
  align-items: center;
  gap: 8px;
}
.edit-trigger {
  opacity: 0;
}
.labels-section:hover .edit-trigger,
.labels-section:focus-within .edit-trigger {
  opacity: 1;
}
.label-values,
.label-picker {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.label-picker {
  flex-direction: column;
  max-height: 216px;
  overflow-y: auto;
  padding: 12px;
  border: 1px solid var(--line);
  border-radius: var(--radius-control);
  background: var(--surface-page);
}
.label-option {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 32px;
  cursor: pointer;
}
.empty {
  color: var(--text-muted);
  font-size: 14px;
  line-height: 24px;
}
.card-properties {
  display: flex;
  flex-direction: column;
  gap: 20px;
  min-width: 0;
  padding-left: 24px;
  border-left: 1px solid var(--line);
}
.property {
  min-width: 0;
}
.property > h3 {
  padding-left: 8px;
  margin-bottom: 4px;
}
.property-value {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
.column-mark {
  width: 4px;
  height: 16px;
  flex-shrink: 0;
  background: var(--accent);
  border-radius: 2px;
}
.priority-mark {
  width: 8px;
  height: 8px;
  flex-shrink: 0;
  border-radius: 50%;
}
.priority-mark.high {
  background: var(--high);
}
.priority-mark.medium {
  background: var(--medium);
}
.priority-mark.low {
  background: var(--low);
}
.static-value {
  margin: 0;
  padding: 8px;
  font-size: 14px;
  line-height: 24px;
  overflow-wrap: anywhere;
}
.date-trigger {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  min-height: 40px;
  padding: 8px;
  border: 1px solid transparent;
  border-radius: var(--radius-control);
  background: transparent;
  color: var(--text-primary);
  text-align: left;
  font-size: 14px;
  line-height: 20px;
}
.date-trigger:hover:not(:disabled) {
  background: var(--surface-raised);
}
.date-trigger:disabled {
  opacity: 0.6;
  cursor: default;
}
.date-trigger:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 2px;
}
.date-trigger > svg {
  flex-shrink: 0;
}
.date-pencil {
  margin-left: auto;
  opacity: 0;
}
.date-trigger:hover .date-pencil,
.date-trigger:focus-visible .date-pencil {
  opacity: 1;
}
.overdue,
.overdue-note {
  color: var(--warning);
}
.overdue-note {
  display: block;
  padding-left: 8px;
  font-size: 12px;
  line-height: 16px;
}
.date-editor {
  padding-top: 4px;
}
.date-editor input {
  display: block;
  width: 100%;
  min-width: 0;
  padding: 8px;
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-control);
  background: var(--surface-page);
  color: var(--text-primary);
  font-size: 14px;
  line-height: 20px;
}
.date-editor input:focus {
  outline: 2px solid var(--accent);
  outline-offset: 2px;
}
.edit-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 12px;
}
.clear-date {
  margin-top: 12px;
  font-size: 12px;
}
.field-error {
  margin: 8px 0 0;
  color: var(--negative);
  font-size: 12px;
  line-height: 20px;
}
.detail-footer {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
}
.save-status {
  flex: 1;
  color: var(--text-muted);
  font-size: 12px;
  line-height: 20px;
}
.delete-confirm {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  width: 100%;
}
.delete-confirm p {
  flex-basis: 100%;
  margin: 0 0 4px;
  font-size: 14px;
  line-height: 24px;
}
@media (hover: none) {
  .edit-trigger,
  .date-pencil {
    opacity: 1;
  }
}
@media (max-width: 640px) {
  .card-detail {
    grid-template-columns: minmax(0, 1fr);
    gap: 24px;
  }
  .labels-section {
    margin-top: 24px;
  }
  .card-properties {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 16px;
    padding: 20px 0 0;
    border-left: 0;
    border-top: 1px solid var(--line);
  }
  .property > h3 {
    padding-left: 0;
  }
  .detail-footer {
    gap: 8px;
  }
}
@media (max-width: 380px) {
  .card-properties {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
