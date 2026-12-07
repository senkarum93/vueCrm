<script setup lang="ts">
import BaseSelect from '../components/ui/BaseSelect.vue'
import BaseInput from '../components/ui/BaseInput.vue'
import BaseAvatar from '../components/ui/BaseAvatar.vue'
import BaseBadge from '../components/ui/BaseBadge.vue'
import BaseButton from '../components/ui/BaseButton.vue'
import { computed, provide, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useQuery } from '@tanstack/vue-query'
import { Settings2, Plus, Search, X, RefreshCw, KanbanSquare, Users } from 'lucide-vue-next'
import type { BoardDetail, Card, Column } from '../../shared/types'
import { canEdit, canManage, roleNames } from '../../shared/types'
import { api } from '../lib/api'
import { boardContext } from '../lib/boardContext'
import { filterCards } from '../composables/useCardFilters'
import { useBoardActions } from '../composables/useBoardActions'
import BoardColumn from '../components/board/BoardColumn.vue'
import CardModal from '../components/board/CardModal.vue'
import BoardSettings from '../components/board/BoardSettings.vue'

const route = useRoute(),
  id = route.params.boardId as string
const {
  data: board,
  error,
  isPending,
  refetch,
  isFetching,
} = useQuery({ queryKey: ['board', id], queryFn: () => api<BoardDetail>(`/boards/${id}`) })
provide(
  boardContext,
  computed(() => board.value),
)
const { execute, busy } = useBoardActions(id)
const editable = computed(() => !!board.value && canEdit(board.value.role))
const manageable = computed(() => !!board.value && canManage(board.value.role))
const settings = ref(''),
  modal = ref<{ card?: Card; columnId: string } | null>(null)
const localColumns = ref<Column[]>([]),
  dragging = ref(false)
watch(
  [() => board.value?.columns, dragging],
  () => {
    if (!dragging.value) localColumns.value = [...(board.value?.columns ?? [])]
  },
  { immediate: true },
)
function queryValue(key: string) {
  const value = route.query[key]
  return typeof value === 'string' ? value : ''
}
const filters = computed(() => ({
  q: queryValue('q'),
  assignee: queryValue('assignee'),
  label: queryValue('label'),
  due: queryValue('due'),
}))
const filtered = computed(() => Object.values(filters.value).some(Boolean))
const visibleCards = computed(() => filterCards(board.value?.cards ?? [], filters.value))
// Route changes update filters without re-mounting the board or opening a new socket.
const router = useRouter()
function setFilter(key: string, value: string) {
  void router.replace({ query: { ...route.query, [key]: value || undefined } })
}
function inputFilter(key: string, event: Event) {
  setFilter(key, (event.target as HTMLInputElement).value)
}
async function move(cardId: string, columnId: string, position: number) {
  await execute(`/cards/${cardId}/move`, 'POST', { columnId, position })
}
watch(error, (value) => {
  if (value) modal.value = null
})
watch(board, (value) => {
  if (value?.role === 'reader') settings.value = ''
  if (modal.value?.card && value && !value.cards.some((c) => c.id === modal.value?.card?.id))
    modal.value = null
})
</script>

<template>
  <section v-if="isPending" class="page state-panel" role="status">Загружаем доску…</section>
  <section v-else-if="error" class="page state-panel error" role="alert">
    <h1>Не удалось открыть доску</h1>
    <p>{{ error.message }}</p>
    <BaseButton @click="refetch()">Повторить</BaseButton>
    <RouterLink to="/">Вернуться к доскам</RouterLink>
  </section>
  <section v-else-if="board" class="page board-page">
    <div class="page-heading board-heading">
      <div>
        <div class="board-breadcrumb">
          <KanbanSquare :size="16" />
          <span>Совместная доска</span>
          <BaseBadge>{{ roleNames[board.role] }}</BaseBadge>
        </div>
        <h1>{{ board.title }}</h1>
      </div>
      <div class="heading-actions">
        <div class="member-avatars" :aria-label="`Участников: ${board.members.length}`">
          <BaseAvatar
            v-for="member in board.members.slice(0, 4)"
            :key="member.id"
            :title="member.login"
          >
            {{ member.login.slice(0, 2).toUpperCase() }}
          </BaseAvatar>
          <BaseAvatar v-if="board.members.length > 4">+{{ board.members.length - 4 }}</BaseAvatar>
        </div>
        <BaseButton v-if="manageable" @click="settings = 'members'">
          <Users :size="16" />
          Участники
        </BaseButton>
        <BaseButton
          v-if="manageable"
          variant="icon"
          outlined
          aria-label="Настройки доски"
          @click="settings = 'general'"
        >
          <Settings2 :size="18" />
        </BaseButton>
      </div>
    </div>
    <div class="board-toolbar">
      <div class="board-tab">
        <KanbanSquare :size="18" />
        Доска
        <span>{{ board.cards.length }}</span>
      </div>
      <div class="toolbar-actions">
        <BaseButton
          variant="icon"
          aria-label="Обновить доску"
          :disabled="isFetching"
          @click="refetch()"
        >
          <RefreshCw :size="16" :class="{ spinning: isFetching }" />
        </BaseButton>
        <BaseButton
          v-if="editable"
          variant="primary"
          size="small"
          :disabled="!board.columns.length || busy"
          @click="modal = { columnId: board.columns[0].id }"
        >
          <Plus :size="16" />
          Карточка
        </BaseButton>
      </div>
    </div>
    <div class="filter-bar">
      <label class="search-field">
        <Search :size="16" />
        <BaseInput
          :model-value="filters.q"
          aria-label="Поиск карточек"
          placeholder="Найти карточку…"
          @input="inputFilter('q', $event)"
        />
      </label>
      <BaseSelect
        :model-value="filters.assignee"
        aria-label="Фильтр по исполнителю"
        @change="inputFilter('assignee', $event)"
      >
        <option value="">Все исполнители</option>
        <option value="none">Без исполнителя</option>
        <option v-for="member in board.members" :key="member.id" :value="member.id">
          {{ member.login }}
        </option>
      </BaseSelect>
      <BaseSelect
        :model-value="filters.label"
        aria-label="Фильтр по метке"
        @change="inputFilter('label', $event)"
      >
        <option value="">Все метки</option>
        <option v-for="label in board.labels" :key="label.id" :value="label.id">
          {{ label.name }}
        </option>
      </BaseSelect>
      <BaseSelect
        :model-value="filters.due"
        aria-label="Фильтр по сроку"
        @change="inputFilter('due', $event)"
      >
        <option value="">Любой срок</option>
        <option value="today">Сегодня</option>
        <option value="overdue">Просрочено</option>
        <option value="none">Без срока</option>
      </BaseSelect>
      <BaseButton
        v-if="filtered"
        variant="text"
        class="clear-filters"
        @click="router.replace({ query: {} })"
      >
        <X :size="16" />
        Сбросить
      </BaseButton>
      <span class="filter-count">
        Карточки · {{ filtered ? `${visibleCards.length} / ` : '' }}{{ board.cards.length }}
      </span>
    </div>
    <p v-if="filtered && editable" class="filter-hint">
      Перетаскивание карточек выключено при фильтрации. Переместить карточку можно в её окне.
    </p>
    <div class="board-canvas">
      <div class="columns-list">
        <BoardColumn
          v-for="column in board.columns"
          :key="column.id"
          :column="column"
          :cards="visibleCards.filter((c) => c.columnId === column.id)"
          :editable="editable"
          :manageable="manageable"
          :filtered="filtered"
          :busy="busy"
          @open="modal = { card: $event, columnId: $event.columnId }"
          @add="modal = { columnId: $event }"
          @settings="settings = 'columns'"
          @move="move"
        />
      </div>
      <div v-if="!board.columns.length && !manageable" class="state-panel">
        На этой доске пока нет колонок.
      </div>
    </div>
    <CardModal
      v-if="modal"
      :board="board"
      :card="modal.card"
      :column-id="modal.columnId"
      @close="modal = null"
    />
    <BoardSettings
      v-if="settings && manageable"
      :board="board"
      :initial-tab="settings"
      @close="settings = ''"
    />
  </section>
</template>

<style scoped>
.state-panel {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 16px;
  min-height: 240px;
  padding: 48px 24px;
  color: var(--text-secondary);
  text-align: center;
}
.state-panel.error {
  color: var(--negative);
}
.state-panel h1 {
  font-size: 24px;
  line-height: 32px;
}
.state-panel a {
  text-decoration: underline;
  text-underline-offset: 4px;
}

.page {
  padding: 32px var(--page-gutter);
}
.page-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 24px;
  margin-bottom: 32px;
}
.page-heading h1 {
  margin-bottom: 12px;
}
.page-heading .muted {
  font-size: 14px;
  line-height: 20px;
}
.page-heading .eyebrow {
  margin-bottom: 8px;
}
@media (max-width: 760px) {
  .page {
    padding-top: 24px;
  }
  .page-heading {
    align-items: flex-start;
    flex-wrap: wrap;
    gap: 20px;
    margin-bottom: 24px;
  }
  .page-heading h1 {
    font-size: 28px;
    line-height: 36px;
  }
}

.board-page {
  display: flex;
  flex-direction: column;
  min-height: calc(100dvh - 56px);
  padding-bottom: 0;
}
.board-heading {
  margin-bottom: 24px;
}
.board-heading h1 {
  margin: 8px 0 0;
  overflow-wrap: anywhere;
}
.board-breadcrumb {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  color: var(--text-muted);
  font-size: 12px;
  line-height: 16px;
}
.board-breadcrumb .role-badge {
  padding-left: 8px;
  border-left: 1px solid var(--line-strong);
}
.heading-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}
.member-avatars {
  display: flex;
  padding: 0 8px;
}
.member-avatars .avatar {
  margin-left: -8px;
  border: 2px solid var(--surface-page);
}
.board-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  min-height: 56px;
  border-bottom: 1px solid var(--line);
}
.board-tab {
  display: flex;
  align-items: center;
  align-self: stretch;
  gap: 8px;
  padding: 16px 0;
  border-bottom: 2px solid var(--accent);
  color: var(--text-primary);
  font-size: 14px;
  line-height: 20px;
}
.board-tab svg {
  color: var(--text-secondary);
}
.board-tab > span {
  margin-left: 4px;
  color: var(--text-muted);
  font-family: var(--font-mono);
  font-size: 12px;
  font-variant-numeric: tabular-nums;
}
.toolbar-actions {
  display: flex;
  align-items: center;
  gap: 12px;
}
.filter-bar {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  padding: 20px 0;
}
.search-field {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 240px;
  min-height: 36px;
  padding: 0 12px;
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-control);
  background: var(--surface-panel);
  color: var(--text-muted);
}
.search-field:focus-within {
  border-color: var(--accent);
  outline: 2px solid #91b79d30;
}
.search-field input {
  border: 0;
  outline: 0;
  border-radius: 0;
  padding: 8px 0;
  background: transparent;
  font-size: 12px;
  line-height: 20px;
}
.search-field input:focus {
  outline: 0;
}
.filter-bar > select {
  width: auto;
  max-width: 184px;
  min-height: 36px;
  padding: 8px 28px 8px 12px;
  border-color: var(--line);
  background: var(--surface-page);
  color: var(--text-secondary);
  font-size: 12px;
  line-height: 20px;
}
.filter-count {
  margin-left: auto;
  color: var(--text-muted);
  font-size: 12px;
  line-height: 16px;
  font-variant-numeric: tabular-nums;
}
.clear-filters {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  line-height: 16px;
}
.filter-hint {
  margin: 0 0 16px;
  color: var(--warning);
  font-size: 12px;
  line-height: 20px;
}
.board-canvas {
  display: flex;
  align-items: flex-start;
  flex: 1;
  min-width: 0;
  min-height: 400px;
  gap: 16px;
  margin-right: calc(-1 * var(--page-gutter));
  padding: 0 var(--page-gutter) 32px 0;
  overflow-x: auto;
  overscroll-behavior-x: contain;
  scrollbar-width: thin;
  scrollbar-color: var(--line-strong) transparent;
}
.columns-list {
  display: flex;
  align-items: flex-start;
  gap: 16px;
  min-height: 320px;
}
.spinning {
  animation: spin 1s linear infinite;
}
@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}
@media (max-width: 1200px) {
  .filter-count {
    flex-basis: 100%;
    margin-top: 4px;
    text-align: right;
  }
}
@media (max-width: 760px) {
  .board-page {
    min-height: calc(100dvh - 112px);
  }
  .board-heading {
    gap: 20px;
  }
  .heading-actions {
    width: 100%;
  }
  .heading-actions .member-avatars {
    margin-right: auto;
  }
  .filter-bar {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 8px;
    padding: 16px 0;
  }
  .search-field {
    width: 100%;
    grid-column: 1 / -1;
  }
  .filter-bar > select {
    width: 100%;
    max-width: none;
    min-height: 40px;
  }
  .filter-count {
    display: none;
  }
  .clear-filters {
    justify-self: end;
  }
  .board-canvas {
    min-height: 400px;
  }
}
@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}
</style>
