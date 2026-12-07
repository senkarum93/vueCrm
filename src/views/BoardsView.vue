<script setup lang="ts">
import { useMutation, useQuery } from '@tanstack/vue-query'
import { ArrowUpRight, LayoutGrid, PanelsTopLeft, Plus, Users } from 'lucide-vue-next'
import { ref } from 'vue'
import { useRouter } from 'vue-router'

import type { Board } from '../../shared/types'
import { roleNames } from '../../shared/types'
import BaseBadge from '../components/ui/BaseBadge.vue'
import BaseButton from '../components/ui/BaseButton.vue'
import BaseField from '../components/ui/BaseField.vue'
import BaseModal from '../components/ui/BaseModal.vue'
import BaseModalFooter from '../components/ui/BaseModalFooter.vue'
import { api } from '../lib/api'
import { queryClient } from '../lib/query'

const router = useRouter(),
  creating = ref(false),
  title = ref('')
const {
  data: boards,
  isPending,
  error,
  refetch,
} = useQuery({ queryKey: ['boards'], queryFn: () => api<Board[]>('/boards') })
const create = useMutation({
  mutationFn: () => api<Board>('/boards', 'POST', { title: title.value }),
  onSuccess: async (board) => {
    await queryClient.invalidateQueries({ queryKey: ['boards'] })
    creating.value = false
    title.value = ''
    await router.push(`/boards/${board.id}`)
  },
})
function openCreate() {
  title.value = ''
  create.reset()
  creating.value = true
}
const date = (value: string) =>
  new Date(value).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' })
</script>

<template>
  <section class="page overview">
    <div class="page-heading">
      <div>
        <p class="eyebrow">Рабочее пространство</p>
        <h1>Доски</h1>
        <p class="muted">Проекты и процессы, к которым у тебя есть доступ</p>
      </div>
      <BaseButton variant="primary" @click="openCreate">
        <Plus :size="18" />
        Создать доску
      </BaseButton>
    </div>
    <div class="overview-banner">
      <span class="banner-icon"><PanelsTopLeft :size="18" /></span>
      <div>
        <h2>Одна доска — один процесс</h2>
        <p>Настрой колонки, добавь карточки и предоставь команде нужный доступ</p>
      </div>
    </div>
    <div class="section-heading">
      <h2>
        <LayoutGrid :size="18" />
        Все доски
        <span>{{ boards?.length ?? 0 }}</span>
      </h2>
      <span class="muted small">Общие и личные проекты</span>
    </div>
    <p v-if="isPending" class="state-panel" role="status">Загружаем доски…</p>
    <div v-else-if="error" class="state-panel error" role="alert">
      {{ error.message }}
      <BaseButton @click="refetch()">Повторить</BaseButton>
    </div>
    <div v-else class="boards-grid">
      <RouterLink
        v-for="board in boards"
        :key="board.id"
        :to="`/boards/${board.id}`"
        class="board-tile"
      >
        <div class="tile-top">
          <span class="tile-icon"><PanelsTopLeft :size="18" /></span>
          <BaseBadge>{{ roleNames[board.role] }}</BaseBadge>
          <ArrowUpRight :size="18" class="tile-arrow" />
        </div>
        <h3>{{ board.title }}</h3>
        <div class="tile-footer">
          <span>
            <Users :size="16" />
            Совместная доска
          </span>
          <time :datetime="board.createdAt">{{ date(board.createdAt) }}</time>
        </div>
      </RouterLink>
      <button class="new-board-tile" @click="openCreate">
        <span><Plus :size="18" /></span>
        <strong>{{ boards?.length ? 'Ещё одна доска' : 'Создай первую доску' }}</strong>
        <small>Настрой колонки и начни работу</small>
      </button>
    </div>
    <p class="overview-note">Доступ к каждой доске настраивается отдельно</p>
  </section>
  <BaseModal
    v-if="creating"
    title="Новая доска"
    :busy="create.isPending.value"
    @close="creating = false"
  >
    <form @submit.prevent="create.mutate()">
      <p class="muted modal-intro">
        Назови проект или процесс. Колонки и доступы можно настроить после создания доски.
      </p>
      <BaseField
        v-model="title"
        label="Название доски"
        autofocus
        maxlength="120"
        required
        placeholder="Например, Запуск проекта"
      />
      <p v-if="create.error.value" class="form-error" role="alert">
        {{ create.error.value.message }}
      </p>
      <BaseModalFooter>
        <BaseButton type="button" :disabled="create.isPending.value" @click="creating = false">
          Отмена
        </BaseButton>
        <BaseButton variant="primary" :disabled="create.isPending.value || !title.trim()">
          {{ create.isPending.value ? 'Создаём…' : 'Создать доску' }}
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
.eyebrow {
  color: var(--text-muted);
  font-size: 12px;
  line-height: 16px;
  font-weight: 400;
  margin-bottom: 12px;
}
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

.form-error {
  color: var(--negative);
  font-size: 12px;
  line-height: 20px;
}
.form-error {
  padding: 12px 16px;
  margin: 16px 0;
  border: 1px solid #eeaaa320;
  border-radius: var(--radius-control);
  background: var(--negative-surface);
}

.page {
  padding: 24px var(--page-gutter);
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
.overview {
  max-width: 1536px;
}
.overview-banner {
  display: flex;
  align-items: flex-start;
  gap: 16px;
  margin-bottom: 32px;
  padding: 20px 24px;
  border: 1px solid var(--line);
  border-radius: var(--radius-card);
  background: var(--surface-panel);
}
.banner-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: 32px;
  height: 32px;
  color: var(--text-muted);
}
.overview-banner h2 {
  margin-bottom: 4px;
  font-size: 14px;
  line-height: 20px;
  font-weight: 500;
}
.overview-banner p {
  color: var(--text-secondary);
  font-size: 14px;
  line-height: 20px;
}
.section-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 16px;
}
.section-heading h2 {
  display: flex;
  align-items: center;
  gap: 8px;
  color: var(--text-secondary);
  font-size: 14px;
  line-height: 20px;
}
.section-heading h2 > svg {
  color: var(--text-muted);
}
.section-heading h2 > span {
  margin-left: 4px;
  color: var(--text-muted);
  font-family: var(--font-mono);
  font-size: 12px;
  font-variant-numeric: tabular-nums;
}
.boards-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(272px, 1fr));
  gap: 16px;
}
.board-tile {
  min-height: 200px;
  padding: 24px;
  border: 1px solid var(--line);
  border-radius: var(--radius-card);
  background: var(--surface-panel);
  transition:
    background var(--duration-fast) var(--ease),
    border-color var(--duration-fast) var(--ease);
}
.board-tile:hover {
  border-color: #ffffff30;
  background: var(--surface-card);
}
.tile-top {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 24px;
}
.tile-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  color: var(--text-muted);
  border: 1px solid var(--line);
  border-radius: var(--radius-control);
}
.tile-top .role-badge {
  margin-left: auto;
}
.tile-arrow {
  color: var(--text-muted);
}
.board-tile h3 {
  font-size: 20px;
  line-height: 28px;
  font-weight: 500;
  overflow-wrap: anywhere;
}
.tile-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 24px;
  padding-top: 16px;
  border-top: 1px solid var(--line);
  color: var(--text-muted);
  font-size: 12px;
  line-height: 16px;
}
.tile-footer > span {
  display: flex;
  align-items: center;
  gap: 8px;
}
.tile-footer time {
  font-variant-numeric: tabular-nums;
}
.new-board-tile {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-height: 200px;
  padding: 24px;
  border: 1px dashed var(--line-strong);
  border-radius: var(--radius-card);
  background: transparent;
  color: var(--text-secondary);
  transition:
    background var(--duration-fast) var(--ease),
    border-color var(--duration-fast) var(--ease);
}
.new-board-tile:hover {
  background: var(--surface-panel);
  border-color: #ffffff30;
}
.new-board-tile > span {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  margin-bottom: 4px;
  color: var(--text-muted);
}
.new-board-tile strong {
  font-size: 14px;
  line-height: 20px;
}
.new-board-tile small {
  color: var(--text-muted);
  font-size: 12px;
  line-height: 16px;
}
.overview-note {
  margin-top: 24px;
  color: var(--text-muted);
  font-size: 12px;
  line-height: 16px;
}
@media (max-width: 760px) {
  .boards-grid {
    grid-template-columns: repeat(auto-fill, minmax(256px, 1fr));
  }
  .overview-banner {
    padding: 16px;
    gap: 12px;
    margin-bottom: 24px;
  }
  .overview-banner p {
    font-size: 12px;
    line-height: 20px;
  }
  .section-heading > .muted {
    display: none;
  }
}

.modal-intro {
  margin-bottom: 24px;
  color: var(--text-secondary);
  font-size: 14px;
  line-height: 22px;
}
</style>
