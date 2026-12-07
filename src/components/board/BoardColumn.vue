<script setup lang="ts">
import { ref, watch } from 'vue'
import Draggable from 'vuedraggable'
import { GripVertical, Plus, MoreHorizontal } from 'lucide-vue-next'
import type { Card, Column } from '../../../shared/types'
import CardTile from './CardTile.vue'
import BaseButton from '../ui/BaseButton.vue'

const props = defineProps<{
  column: Column
  cards: Card[]
  editable: boolean
  manageable: boolean
  filtered: boolean
  busy: boolean
}>()
const emit = defineEmits<{
  open: [card: Card]
  add: [columnId: string]
  settings: []
  move: [cardId: string, columnId: string, position: number]
}>()
const local = ref<Card[]>([]),
  dragging = ref(false)
watch(
  [() => props.cards, dragging],
  () => {
    if (!dragging.value) local.value = [...props.cards]
  },
  { immediate: true },
)
function change(event: {
  added?: { element: Card; newIndex: number }
  moved?: { element: Card; newIndex: number }
}) {
  const movement = event.added ?? event.moved
  if (movement) emit('move', movement.element.id, props.column.id, movement.newIndex)
}
</script>

<template>
  <section class="kanban-column" :aria-label="column.title">
    <header class="column-heading">
      <span class="column-status" />
      <h2>{{ column.title }}</h2>
      <span class="column-count">{{ local.length }}</span>
      <BaseButton
        v-if="manageable"
        variant="icon"
        :aria-label="`Настройки колонки ${column.title}`"
        @click="emit('settings')"
      >
        <MoreHorizontal :size="18" />
      </BaseButton>
    </header>
    <Draggable
      v-model="local"
      item-key="id"
      group="cards"
      :disabled="!editable || filtered || busy"
      :animation="180"
      ghost-class="drag-ghost"
      drag-class="drag-active"
      class="card-list"
      :data-column-id="column.id"
      @change="change"
      @start="dragging = true"
      @end="dragging = false"
    >
      <template #item="{ element }">
        <CardTile :card="element" @open="emit('open', $event)" />
      </template>
      <template #footer>
        <div v-if="local.length === 0" class="column-empty">
          {{ filtered ? 'Нет совпадений' : 'Здесь пока пусто' }}
        </div>
      </template>
    </Draggable>
    <button v-if="editable" class="add-card" :disabled="busy" @click="emit('add', column.id)">
      <Plus :size="16" />
      Добавить карточку
    </button>
  </section>
</template>

<style scoped>
.kanban-column {
  flex-shrink: 0;
  width: 304px;
  min-height: 256px;
  padding: 0;
}
.column-heading {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 40px;
  margin-bottom: 12px;
  padding: 0 4px 8px;
  border-bottom: 1px solid var(--line);
}
.column-heading h2 {
  flex: 1;
  color: var(--text-secondary);
  font-size: 14px;
  line-height: 20px;
  font-weight: 500;
  overflow-wrap: anywhere;
}
.column-status {
  display: block;
  flex-shrink: 0;
  width: 4px;
  height: 16px;
  border-radius: 2px;
  background: #75887b;
}
.column-count {
  color: var(--text-muted);
  font-family: var(--font-mono);
  font-size: 12px;
  line-height: 16px;
  font-variant-numeric: tabular-nums;
}
.column-heading > .icon-button {
  width: 28px;
  height: 28px;
}
.card-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-height: 104px;
}
.column-empty {
  padding: 32px 16px;
  border: 1px dashed var(--line);
  border-radius: var(--radius-card);
  color: var(--text-muted);
  font-size: 12px;
  line-height: 20px;
  text-align: center;
  pointer-events: none;
}
.add-card {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  min-height: 40px;
  margin-top: 8px;
  padding: 8px 12px;
  border: 1px solid transparent;
  border-radius: var(--radius-control);
  background: transparent;
  color: var(--text-muted);
  font-size: 12px;
  line-height: 20px;
  text-align: left;
  transition:
    background var(--duration-fast) var(--ease),
    color var(--duration-fast) var(--ease);
}
.add-card:hover:not(:disabled) {
  background: var(--surface-panel);
  color: var(--text-primary);
}
.column-ghost {
  opacity: 0.3;
}
@media (max-width: 760px) {
  .kanban-column {
    width: 288px;
  }
}
</style>
