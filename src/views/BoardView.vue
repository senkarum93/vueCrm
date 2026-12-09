<script setup lang="ts">
import { useQuery } from '@tanstack/vue-query'
import { Plus, RefreshCw, Search, Settings2, SlidersHorizontal, Users, X } from 'lucide-vue-next'
import { computed, provide, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import type { BoardDetail } from '../../shared/types'
import { canEdit, canManage } from '../../shared/types'
import BoardColumn from '../components/board/BoardColumn.vue'
import BoardSettings from '../components/board/BoardSettings.vue'
import CreateCard from '../components/board/CardModals/CreateCard.vue'
import ViewCard from '../components/board/CardModals/ViewCard.vue'
import BaseButton from '../components/ui/BaseButton.vue'
import BaseInput from '../components/ui/BaseInput.vue'
import BaseSelect from '../components/ui/BaseSelect.vue'
import WorkspaceHeader from '../components/ui/WorkspaceHeader.vue'
import { useBoardActions } from '../composables/useBoardActions'
import { filterCards } from '../composables/useCardFilters'
import { api } from '../lib/api'
import { boardContext } from '../lib/boardContext'
import { getCardDropPosition } from '../lib/cardOrder'

const route = useRoute()
const id = route.params.boardId as string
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
const filtersOpen = ref(false)
const settings = ref('')
const isCreatingCard = ref(false)
const selectedCardId = ref<string | null>(null)
const selectedCard = computed(() =>
  board.value?.cards.find((card) => card.id === selectedCardId.value),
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
async function move(cardId: string, columnId: string, visibleIndex: number) {
  if (!board.value) {
    return
  }
  const position = getCardDropPosition(
    board.value.cards,
    visibleCards.value,
    cardId,
    columnId,
    visibleIndex,
  )
  await execute(`/cards/${cardId}/move`, 'POST', { columnId, position })
}
watch(error, (value) => {
  if (value) {
    isCreatingCard.value = false
    selectedCardId.value = null
  }
})
watch(board, (value) => {
  if (value?.role === 'reader') {
    settings.value = ''
  }
  if (
    selectedCardId.value !== null &&
    value &&
    !value.cards.some((card) => card.id === selectedCardId.value)
  ) {
    selectedCardId.value = null
  }
})
</script>

<template>
  <section v-if="isPending" class="page">
    <WorkspaceHeader title="Доска" />
    <p class="state-panel" role="status">Загружаем доску…</p>
  </section>
  <section v-else-if="error" class="page">
    <WorkspaceHeader title="Доска" />
    <div class="state-panel error" role="alert">
      <h1>Не удалось открыть доску</h1>
      <p>{{ error.message }}</p>
      <BaseButton @click="refetch()">Повторить</BaseButton>
      <RouterLink to="/">Вернуться к доскам</RouterLink>
    </div>
  </section>
  <section v-else-if="board" class="page board-page">
    <div class="board-controls">
      <WorkspaceHeader :title="board.title" class="board-heading">
        <template #actions>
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
            @click="isCreatingCard = true"
          >
            <Plus :size="16" />
            Карточка
          </BaseButton>
        </template>
      </WorkspaceHeader>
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
        <BaseButton
          size="small"
          :aria-expanded="filtersOpen"
          aria-controls="board-filter-options"
          aria-label="Фильтры"
          @click="filtersOpen = !filtersOpen"
        >
          <SlidersHorizontal :size="16" />
          Фильтры
          <span
            v-if="filters.assignee || filters.label || filters.due"
            class="active-filter-dot"
            aria-label="Есть активные фильтры"
          />
        </BaseButton>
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
      <div
        v-show="filtersOpen"
        id="board-filter-options"
        class="filter-options"
        role="group"
        aria-label="Фильтры карточек"
      >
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
      </div>
    </div>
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
          @open-card="selectedCardId = $event.id"
          @settings="settings = 'columns'"
          @move="move"
        />
      </div>
      <div v-if="!board.columns.length && !manageable" class="state-panel">
        На этой доске пока нет колонок.
      </div>
    </div>
    <CreateCard v-if="isCreatingCard" :board="board" @close="isCreatingCard = false" />
    <ViewCard
      v-if="selectedCard"
      :board="board"
      :card="selectedCard"
      @close="selectedCardId = null"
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
  padding: 16px var(--page-gutter);
}
.board-page {
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 0;
  padding-top: 0;
  padding-bottom: 0;
}
.board-page > :not(.board-canvas) {
  flex-shrink: 0;
}
.board-controls {
  position: sticky;
  top: 0;
  z-index: 5;
  padding-top: 16px;
  background: var(--surface-page);
}
.board-heading {
  margin-bottom: 12px;
}
.filter-bar {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  padding: 0 0 12px;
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
.filter-options > select {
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
.filter-options {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 12px;
}
.active-filter-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--accent);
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

.board-canvas {
  display: flex;
  align-items: stretch;
  flex: 1 1 0;
  min-width: 0;
  min-height: 400px;
  gap: 16px;
  margin-right: calc(-1 * var(--page-gutter));
  padding: 0 var(--page-gutter) 32px 0;
  overflow-x: auto;
  overflow-y: hidden;
  overscroll-behavior-x: contain;
  scrollbar-width: thin;
  scrollbar-color: var(--line-strong) transparent;
}
.columns-list {
  display: flex;
  flex-shrink: 0;
  align-items: stretch;
  height: 100%;
  min-height: 0;
}
.spinning {
  animation: spin 1s linear infinite;
}
@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}
@media (max-width: 760px) {
  .board-heading :deep(.header-actions) {
    width: 100%;
    margin-left: 0;
  }
  .search-field {
    flex: 1;
    min-width: 120px;
    width: auto;
  }
  .filter-options > select {
    flex: 1;
    max-width: none;
    min-width: 140px;
  }
  .filter-count {
    display: none;
  }
}
</style>
