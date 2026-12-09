<script setup lang="ts">
import { AlignLeft, CalendarDays } from 'lucide-vue-next'
import { computed, inject } from 'vue'

import type { Card } from '@shared/types'
import BaseAvatar from '@/components/ui/BaseAvatar.vue'
import BaseBadge from '@/components/ui/BaseBadge.vue'
import { boardContext } from '@/lib/boardContext'

const props = defineProps<{ card: Card }>()
defineEmits<{ openCard: [card: Card] }>()
const board = inject(boardContext)!
const labels = computed(
  () => board.value?.labels.filter((label) => props.card.labelIds.includes(label.id)) ?? [],
)
const assignee = computed(() =>
  board.value?.members.find((member) => member.id === props.card.assigneeId),
)
const overdue = computed(
  () => !!props.card.dueDate && props.card.dueDate < new Date().toLocaleDateString('en-CA'),
)
const date = computed(() =>
  props.card.dueDate
    ? new Date(`${props.card.dueDate}T00:00:00`).toLocaleDateString('ru-RU', {
        day: 'numeric',
        month: 'short',
      })
    : '',
)
</script>

<template>
  <button
    class="card-tile"
    :aria-label="`Открыть карточку: ${card.title}`"
    @click="$emit('openCard', card)"
  >
    <div v-if="labels.length" class="card-labels">
      <BaseBadge v-for="label in labels" :key="label.id" kind="label" :color="label.color">
        {{ label.name }}
      </BaseBadge>
    </div>
    <h3>{{ card.title }}</h3>
    <div v-if="card.dueDate || assignee || card.description" class="card-meta">
      <span v-if="card.dueDate" class="card-date" :class="{ overdue }">
        <CalendarDays :size="16" />
        {{ date }}
      </span>
      <AlignLeft v-if="card.description" :size="16" aria-label="Есть описание" />
      <BaseAvatar v-if="assignee" size="small" :title="assignee.login">
        {{ assignee.login.slice(0, 2).toUpperCase() }}
      </BaseAvatar>
    </div>
    <div v-if="card.priority" class="card-priority" :class="card.priority"></div>
  </button>
</template>

<style scoped>
.card-tile {
  display: block;
  flex-shrink: 0;
  position: relative;
  overflow: hidden;
  width: 100%;
  padding: 20px;
  border: 1px solid var(--line);
  border-radius: var(--radius-card);
  background: var(--surface-card);
  text-align: left;
  transition:
    background var(--duration-fast) var(--ease),
    border-color var(--duration-fast) var(--ease);
}
.card-tile:hover {
  background: #282c2d;
  border-color: #ffffff28;
}
.card-tile h3 {
  font-size: 14px;
  line-height: 22px;
  font-weight: 400;
  color: var(--text-primary);
  overflow-wrap: anywhere;
}
.card-labels {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  margin-bottom: 12px;
}
.card-meta {
  display: flex;
  align-items: center;
  gap: 12px;
  min-height: 28px;
  margin-top: 20px;
  color: var(--text-muted);
  font-size: 12px;
  line-height: 16px;
}
.card-date {
  display: flex;
  align-items: center;
  gap: 8px;
  font-variant-numeric: tabular-nums;
}
.card-date.overdue {
  color: var(--warning);
}
.card-meta .small-avatar {
  margin-left: auto;
}
.drag-ghost {
  opacity: 0.3;
}
.drag-active {
  border-color: var(--accent);
  cursor: grabbing;
}
.card-priority {
  width: 8px;
  height: 40px;
  position: absolute;
  top: -8px;
  right: 8px;
  transform: rotate(-45deg);
  font-size: 0;
  &.high {
    background: var(--high);
  }
  &.medium {
    background: var(--medium);
  }
  &.low {
    background: var(--low);
  }
}
@media (max-width: 760px) {
  .card-tile {
    padding: 20px;
  }
}
</style>
