<script setup lang="ts">
import { useQuery } from '@tanstack/vue-query'
import { useDebounce } from '@vueuse/core'
import { Plus, Trash2 } from 'lucide-vue-next'
import { GripVertical } from 'lucide-vue-next'
import { computed, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import Draggable from 'vuedraggable'

import type { BoardDetail, Column, Member, Role, User } from '../../../shared/types'
import { roleNames } from '../../../shared/types'
import { useBoardActions } from '../../composables/useBoardActions'
import { api } from '../../lib/api'
import { sessionQuery } from '../../lib/query'
import BaseAvatar from '../ui/BaseAvatar.vue'
import BaseBadge from '../ui/BaseBadge.vue'
import BaseButton from '../ui/BaseButton.vue'
import BaseField from '../ui/BaseField.vue'
import BaseInput from '../ui/BaseInput.vue'
import BaseModal from '../ui/BaseModal.vue'
import BaseSelect from '../ui/BaseSelect.vue'

const props = defineProps<{ board: BoardDetail; initialTab?: string }>()
const emit = defineEmits<{ close: [] }>()
const tab = ref(props.initialTab ?? 'general')
const title = ref(props.board.title)
const router = useRouter()
const { execute, busy } = useBoardActions(props.board.id)
const { data: me } = useQuery(sessionQuery)
const deleting = ref(false)
const newColumn = ref('')
const columnTitles = ref<Record<string, string>>({})
const targets = ref<Record<string, string>>({})
const confirmingColumn = ref('')
const confirmingMember = ref('')
const localColumns = ref<Column[]>([])
const dragging = ref(false)
watch(
  [() => props.board.columns, dragging],
  () => {
    if (!dragging.value) {
      localColumns.value = [...(props.board.columns ?? [])]
    }
  },
  { immediate: true },
)
watch(
  () => props.board.columns,
  (columns) => {
    columnTitles.value = Object.fromEntries(columns.map((c) => [c.id, c.title]))
  },
  { immediate: true },
)
const search = ref('')
const debounced = useDebounce(search, 300)
const selectedUser = ref('')
const selectedRole = ref<'admin' | 'editor' | 'reader'>('editor')
const {
  data: users,
  isFetching,
  error: searchError,
} = useQuery({
  queryKey: ['users', debounced],
  queryFn: () => api<User[]>(`/users?q=${encodeURIComponent(debounced.value)}`),
  enabled: computed(() => debounced.value.trim().length >= 2 && tab.value === 'members'),
})
const candidates = computed(
  () => users.value?.filter((u) => !props.board.members.some((m) => m.id === u.id)) ?? [],
)
watch(search, () => {
  selectedUser.value = ''
})

const availableRoles = computed(() =>
  props.board.role === 'owner'
    ? (['admin', 'editor', 'reader'] as const)
    : (['editor', 'reader'] as const),
)
function mayManageMember(member: Member) {
  return member.role !== 'owner' && (props.board.role === 'owner' || member.role !== 'admin')
}
async function addMember() {
  if (
    selectedUser.value &&
    (await execute('/members', 'PUT', { userId: selectedUser.value, role: selectedRole.value }))
  ) {
    search.value = ''
    selectedUser.value = ''
  }
}
async function changeRole(member: Member, event: Event) {
  const select = event.target as HTMLSelectElement
  const ok = await execute('/members', 'PUT', { userId: member.id, role: select.value })
  if (!ok) {
    select.value = member.role
  }
}
async function removeMember(id: string) {
  if (await execute(`/members/${id}`, 'DELETE')) {
    confirmingMember.value = ''
  }
}
async function addColumn() {
  if (await execute('/columns', 'POST', { title: newColumn.value })) {
    newColumn.value = ''
  }
}
async function deleteColumn(id: string) {
  if (
    await execute(`/columns/${id}`, 'DELETE', { targetColumnId: targets.value[id] || undefined })
  ) {
    confirmingColumn.value = ''
  }
}
async function orderColumns() {
  await execute('/columns/order', 'PUT', { ids: localColumns.value.map((c) => c.id) })
  dragging.value = false
}
const labelName = ref('')
const labelColor = ref('sage')
async function addLabel() {
  if (await execute('/labels', 'POST', { name: labelName.value, color: labelColor.value })) {
    labelName.value = ''
  }
}
async function deleteBoard() {
  if (await execute('', 'DELETE')) {
    emit('close')
    await router.replace('/')
  }
}
</script>

<template>
  <BaseModal title="Настройки доски" wide :busy="busy" @close="emit('close')">
    <nav class="settings-tabs" aria-label="Разделы настроек">
      <button
        v-for="item in [
          { id: 'general', name: 'Основное' },
          { id: 'columns', name: 'Колонки' },
          { id: 'members', name: 'Участники' },
          { id: 'labels', name: 'Метки' },
        ]"
        :key="item.id"
        :class="{ active: tab === item.id }"
        @click="tab = item.id"
      >
        {{ item.name }}
      </button>
    </nav>
    <div v-if="tab === 'general'" class="settings-section">
      <form @submit.prevent="execute('', 'PATCH', { title })">
        <BaseField v-model="title" label="Название доски" required maxlength="120" />
        <BaseButton variant="primary" :disabled="busy || !title.trim()">
          Сохранить название
        </BaseButton>
      </form>
      <div v-if="board.role === 'owner'" class="danger-zone">
        <h3>Удаление доски</h3>
        <p class="muted small">
          Колонки, карточки и доступы будут удалены без возможности восстановления.
        </p>
        <BaseButton v-if="!deleting" variant="danger" :disabled="busy" @click="deleting = true">
          Удалить доску
        </BaseButton>
        <div v-else class="inline-confirm">
          <strong>Удалить «{{ board.title }}»?</strong>
          <BaseButton variant="danger" :disabled="busy" @click="deleteBoard">
            Да, удалить
          </BaseButton>
          <BaseButton :disabled="busy" @click="deleting = false">Отмена</BaseButton>
        </div>
      </div>
    </div>
    <div v-if="tab === 'columns'" class="settings-section">
      <Draggable
        v-model="localColumns"
        item-key="id"
        handle=".column-handle"
        :disabled="busy"
        :animation="180"
        class="columns-list"
        ghost-class="column-ghost"
        @start="dragging = true"
        @end="orderColumns"
      >
        <template #item="{ element: column }">
          <div class="column-settings-row">
            <form
              class="inline-form"
              @submit.prevent="
                execute(`/columns/${column.id}`, 'PATCH', { title: columnTitles[column.id] })
              "
            >
              <BaseInput
                v-model="columnTitles[column.id]"
                :aria-label="`Название колонки ${column.title}`"
                required
                maxlength="120"
                name="columnName"
              />
              <BaseButton size="small" :disabled="busy">Сохранить</BaseButton>
              <BaseButton
                variant="icon"
                tone="danger"
                type="button"
                :aria-label="`Удалить колонку ${column.title}`"
                :disabled="busy"
                @click="confirmingColumn = column.id"
              >
                <Trash2 :size="18" />
              </BaseButton>
              <GripVertical class="column-handle" :size="16" aria-label="Перетащить колонку" />
            </form>
            <div v-if="confirmingColumn === column.id" class="inline-confirm">
              <span class="small">Удалить «{{ column.title }}»?</span>
              <label v-if="board.cards.some((c) => c.columnId === column.id)" class="field">
                Перенести карточки в
                <BaseSelect v-model="targets[column.id]" aria-label="Колонка для переноса">
                  <option value="" disabled>Выбери колонку</option>
                  <option
                    v-for="target in board.columns.filter((c) => c.id !== column.id)"
                    :key="target.id"
                    :value="target.id"
                  >
                    {{ target.title }}
                  </option>
                </BaseSelect>
                <span v-if="board.columns.length === 1" class="field-error">
                  Сначала создай другую колонку.
                </span>
              </label>
              <BaseButton
                variant="danger"
                size="small"
                :disabled="
                  busy || (board.cards.some((c) => c.columnId === column.id) && !targets[column.id])
                "
                @click="deleteColumn(column.id)"
              >
                Удалить
              </BaseButton>
              <BaseButton size="small" :disabled="busy" @click="confirmingColumn = ''">
                Отмена
              </BaseButton>
            </div>
          </div>
        </template>
      </Draggable>

      <form class="inline-form" @submit.prevent="addColumn">
        <BaseInput
          v-model="newColumn"
          aria-label="Новая колонка"
          placeholder="Название новой колонки"
          required
          maxlength="120"
        />
        <BaseButton variant="primary" :disabled="busy || !newColumn.trim()">
          <Plus :size="16" />
          Добавить
        </BaseButton>
      </form>
    </div>
    <div v-if="tab === 'members'" class="settings-section">
      <div v-for="member in board.members" :key="member.id" class="member-row">
        <BaseAvatar>{{ member.login.slice(0, 2).toUpperCase() }}</BaseAvatar>
        <strong>
          {{ member.login }}
          <span v-if="member.id === me?.id" class="muted small">(ты)</span>
        </strong>
        <template v-if="mayManageMember(member)">
          <BaseSelect
            :model-value="member.role"
            :aria-label="`Роль ${member.login}`"
            :disabled="busy"
            @change="changeRole(member, $event)"
          >
            <option v-for="role in availableRoles" :key="role" :value="role">
              {{ roleNames[role] }}
            </option>
          </BaseSelect>
          <BaseButton
            variant="icon"
            tone="danger"
            :aria-label="`Удалить участника ${member.login}`"
            :disabled="busy"
            @click="confirmingMember = member.id"
          >
            <Trash2 :size="18" />
          </BaseButton>
        </template>
        <BaseBadge v-else>{{ roleNames[member.role as Role] }}</BaseBadge>
        <div v-if="confirmingMember === member.id" class="inline-confirm">
          <span>Отозвать доступ и снять назначения?</span>
          <BaseButton
            variant="danger"
            size="small"
            :disabled="busy"
            @click="removeMember(member.id)"
          >
            Отозвать
          </BaseButton>
          <BaseButton size="small" :disabled="busy" @click="confirmingMember = ''">
            Отмена
          </BaseButton>
        </div>
      </div>
      <div class="invite-section">
        <h3>Добавить участника</h3>
        <p class="muted small">Пользователь должен сначала зарегистрироваться на этом сервере.</p>
        <BaseField v-model="search" label="Найти по логину" placeholder="Минимум 2 символа" />
        <p v-if="isFetching" class="muted small">Ищем…</p>
        <p v-if="searchError" class="field-error">{{ searchError.message }}</p>
        <template v-if="debounced.trim().length >= 2 && !isFetching">
          <label v-if="candidates.length" class="field">
            Пользователь
            <BaseSelect v-model="selectedUser" aria-label="Найденный пользователь">
              <option value="" disabled>Выбери пользователя</option>
              <option v-for="candidate in candidates" :key="candidate.id" :value="candidate.id">
                {{ candidate.login }}
              </option>
            </BaseSelect>
          </label>
          <p v-else class="muted small">Новых пользователей не найдено.</p>
        </template>
        <div class="inline-form">
          <BaseSelect v-model="selectedRole" aria-label="Роль нового участника">
            <option v-for="role in availableRoles" :key="role" :value="role">
              {{ roleNames[role] }}
            </option>
          </BaseSelect>
          <BaseButton variant="primary" :disabled="busy || !selectedUser" @click="addMember">
            Добавить участника
          </BaseButton>
        </div>
      </div>
    </div>
    <div v-if="tab === 'labels'" class="settings-section">
      <p class="muted small">Общие метки доступны во всех карточках этой доски.</p>
      <div class="settings-labels">
        <div v-for="label in board.labels" :key="label.id">
          <BaseBadge kind="label" :color="label.color">{{ label.name }}</BaseBadge>
          <BaseButton
            variant="icon"
            :aria-label="`Удалить метку ${label.name}`"
            :disabled="busy"
            @click="execute(`/labels/${label.id}`, 'DELETE')"
          >
            <Trash2 :size="16" />
          </BaseButton>
        </div>
        <p v-if="!board.labels.length" class="muted small">Пока нет меток.</p>
      </div>
      <form @submit.prevent="addLabel">
        <BaseField v-model="labelName" label="Новая метка" required maxlength="120" />
        <div class="inline-form">
          <BaseSelect v-model="labelColor" aria-label="Цвет метки">
            <option value="sage">Зелёный</option>
            <option value="amber">Жёлтый</option>
            <option value="blue">Синий</option>
            <option value="rose">Розовый</option>
            <option value="slate">Серый</option>
          </BaseSelect>
          <BaseButton variant="primary" :disabled="busy || !labelName.trim()">
            Создать метку
          </BaseButton>
        </div>
      </form>
    </div>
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
.inline-form {
  display: flex;
  align-items: center;
  gap: 8px;
}
.inline-form input,
.inline-form select {
  flex: 1;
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
  .inline-confirm {
    gap: 8px;
    padding: 12px;
  }
}

.settings-tabs {
  display: flex;
  gap: 24px;
  margin: -4px 0 24px;
  overflow-x: auto;
  border-bottom: 1px solid var(--line);
}
.settings-tabs button {
  padding: 12px 0;
  border: 0;
  border-bottom: 2px solid transparent;
  background: transparent;
  color: var(--text-secondary);
  font-size: 14px;
  line-height: 20px;
  white-space: nowrap;
}
.settings-tabs button:hover {
  color: var(--text-primary);
}
.settings-tabs button.active {
  border-bottom-color: var(--accent);
  color: var(--text-primary);
}
.settings-section {
  display: flex;
  flex-direction: column;
  gap: 20px;
}
.danger-zone {
  margin-top: 12px;
  padding-top: 24px;
  border-top: 1px solid var(--line);
}
.danger-zone h3 {
  color: var(--negative);
}
.danger-zone p {
  margin: 8px 0 16px;
}
.column-settings-row {
  padding-bottom: 8px;
}
.column-settings-row + .column-settings-row {
  padding: 8px 0;
  border-top: 1px solid var(--line);
}
.column-settings-row input {
  font-size: 14px;
}
.member-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
  min-height: 40px;
}
.member-row > strong {
  flex: 1;
  min-width: 0;
  font-size: 14px;
  line-height: 20px;
  overflow-wrap: anywhere;
}
.member-row select {
  width: 168px;
  padding: 8px 12px;
  font-size: 12px;
  line-height: 20px;
}
.member-row .inline-confirm {
  width: 100%;
  margin: 0;
  font-size: 12px;
}
.invite-section {
  padding-top: 24px;
  border-top: 1px solid var(--line);
}
.invite-section h3 {
  font-size: 16px;
  line-height: 24px;
}
.invite-section > p {
  margin: 8px 0 20px;
}
.settings-labels {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
}
.settings-labels > div {
  display: flex;
  align-items: center;
  gap: 4px;
}
.column-handle {
  cursor: grab;
  color: var(--text-muted);
}
.column-handle:active {
  cursor: grabbing;
}
@media (max-width: 640px) {
  .settings-tabs {
    gap: 20px;
  }
  .settings-tabs button {
    font-size: 12px;
  }
  .column-settings-row .inline-form {
    flex-wrap: wrap;
  }
  .column-settings-row input {
    flex-basis: 100%;
  }
  .member-row {
    gap: 8px;
  }
  .member-row select {
    width: 144px;
  }
  .member-row > .role-badge {
    margin-left: auto;
  }
  .invite-section > .inline-form {
    flex-wrap: wrap;
  }
  .invite-section > .inline-form > .button {
    width: 100%;
  }
}
</style>
