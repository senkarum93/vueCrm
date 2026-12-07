<script setup lang="ts">
import { useQuery } from '@tanstack/vue-query'
import { useOnline } from '@vueuse/core'
import { ArrowUpRight, LayoutDashboard, LogOut } from 'lucide-vue-next'
import { computed, onBeforeUnmount, onMounted, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import type { Board } from '../shared/types'
import BaseAvatar from './components/ui/BaseAvatar.vue'
import BaseBrand from './components/ui/BaseBrand.vue'
import BaseButton from './components/ui/BaseButton.vue'
import { useRealtime } from './composables/useRealtime'
import { api, ApiError } from './lib/api'
import { queryClient, sessionQuery } from './lib/query'
import { useUiStore } from './stores/ui'

const route = useRoute(),
  router = useRouter(),
  ui = useUiStore(),
  online = useOnline()
const { data: user, error: sessionError } = useQuery({
  ...sessionQuery,
  enabled: computed(() => route.path !== '/auth'),
})
const { data: boards } = useQuery({
  queryKey: ['boards'],
  queryFn: () => api<Board[]>('/boards'),
  enabled: computed(() => !!user.value && route.path !== '/auth'),
})
useRealtime(user)
async function logout() {
  try {
    await api('/auth/logout', 'POST')
    queryClient.clear()
    await router.replace('/auth')
  } catch (error) {
    ui.notify((error as Error).message)
  }
}
let redirecting = false
function expired() {
  if (route.path === '/auth' || redirecting) return
  redirecting = true
  queryClient.clear()
  void router.replace('/auth').finally(() => {
    redirecting = false
  })
}
watch(sessionError, (error) => {
  if (error instanceof ApiError && error.status === 401) expired()
})
onMounted(() => window.addEventListener('session:expired', expired))
onBeforeUnmount(() => window.removeEventListener('session:expired', expired))
</script>

<template>
  <div v-if="route.path === '/auth'" class="auth-shell"><RouterView /></div>
  <div v-else class="app-shell">
    <aside class="sidebar">
      <BaseBrand to="/" aria-label="Дело — главная" />
      <div class="workspace-caption">Рабочее пространство</div>
      <RouterLink to="/" class="nav-link" :class="{ active: route.path === '/' }">
        <LayoutDashboard :size="18" />
        <span>Все доски</span>
        <span class="nav-count">{{ boards?.length ?? 0 }}</span>
      </RouterLink>
      <div class="sidebar-label">Доступные доски</div>
      <nav class="board-nav" aria-label="Доски">
        <RouterLink
          v-for="board in boards"
          :key="board.id"
          :to="`/boards/${board.id}`"
          class="board-nav-link"
          :class="{ active: route.params.boardId === board.id }"
        >
          <span class="board-dot" />
          <span>{{ board.title }}</span>
        </RouterLink>
        <p v-if="boards?.length === 0" class="sidebar-hint">
          Создай доску или попроси участника команды предоставить доступ
        </p>
      </nav>
      <div class="sidebar-bottom">
        <a
          class="docs-link"
          href="https://vuejs.org/guide/introduction.html"
          target="_blank"
          rel="noopener noreferrer"
        >
          Документация Vue
          <ArrowUpRight :size="16" />
        </a>
        <div class="profile">
          <BaseAvatar>{{ user?.login.slice(0, 2).toUpperCase() }}</BaseAvatar>
          <div class="profile-details">
            <strong>{{ user?.login }}</strong>
            <small>Локальный аккаунт</small>
          </div>
          <BaseButton variant="icon" aria-label="Выйти" @click="logout">
            <LogOut :size="18" />
          </BaseButton>
        </div>
      </div>
    </aside>
    <main class="main-area">
      <header class="topbar">
        <nav class="topbar-context" aria-label="Рабочее пространство">
          <span>Рабочее пространство</span>
          <span class="topbar-slash">/</span>
          <span>{{ route.params.boardId ? 'Доска' : 'Обзор' }}</span>
        </nav>
        <span
          class="connection"
          :class="{ disconnected: !online || ui.connection !== 'connected' }"
        >
          <i />
          {{
            !online
              ? 'Нет сети'
              : ui.connection === 'connected'
                ? 'Подключено'
                : 'Восстанавливаем связь'
          }}
        </span>
      </header>
      <div v-if="!online || ui.connection === 'offline'" class="offline-banner" role="status">
        Связь потеряна. Изменения участников появятся после подключения. Неотправленные действия
        нужно повторить.
      </div>
      <RouterView :key="route.path" />
    </main>
  </div>
  <Teleport to="body">
    <Transition name="toast">
      <div v-if="ui.notice" class="toast" role="status">
        <span>{{ ui.notice }}</span>
        <button aria-label="Скрыть сообщение" @click="ui.notice = ''">×</button>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.app-shell {
  min-height: 100dvh;
}
.sidebar {
  position: fixed;
  inset: 0 auto 0 0;
  z-index: 20;
  display: flex;
  flex-direction: column;
  width: var(--sidebar-width);
  padding: 24px 16px 0;
  border-right: 1px solid var(--line);
  background: var(--surface-sidebar);
}
.sidebar > .brand {
  margin: 0 8px 32px;
}
.workspace-caption {
  margin: 0 12px 12px;
  color: var(--text-muted);
  font-size: 12px;
  line-height: 16px;
}
.nav-link {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 36px;
  padding: 8px 12px;
  border: 1px solid transparent;
  border-radius: var(--radius-control);
  color: var(--text-secondary);
  font-size: 14px;
  line-height: 20px;
}
.nav-link:hover {
  background: var(--surface-panel);
}
.nav-link.active {
  border-color: var(--line);
  background: var(--surface-raised);
  color: var(--text-primary);
}
.nav-count {
  margin-left: auto;
  color: var(--text-muted);
  font-family: var(--font-mono);
  font-size: 12px;
  line-height: 16px;
  font-variant-numeric: tabular-nums;
}
.sidebar-label {
  margin: 28px 12px 8px;
  color: var(--text-muted);
  font-size: 12px;
  line-height: 16px;
}
.board-nav {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 4px;
  min-height: 0;
  overflow-y: auto;
}
.board-nav-link {
  display: flex;
  align-items: center;
  gap: 12px;
  min-height: 36px;
  padding: 8px 12px;
  border: 1px solid transparent;
  border-radius: var(--radius-control);
  color: var(--text-secondary);
  font-size: 14px;
  line-height: 20px;
}
.board-nav-link > span:last-child {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.board-nav-link:hover {
  background: var(--surface-panel);
  color: var(--text-primary);
}
.board-nav-link.active {
  border-color: var(--line);
  background: var(--surface-panel);
  color: var(--text-primary);
}
.board-dot {
  display: block;
  flex-shrink: 0;
  width: 4px;
  height: 16px;
  border-radius: 2px;
  background: #65756a;
}
.board-nav-link.active .board-dot {
  background: var(--accent);
}
.sidebar-hint {
  padding: 8px 12px;
  color: var(--text-muted);
  font-size: 12px;
  line-height: 20px;
}
.sidebar-bottom {
  margin-top: 24px;
}
.docs-link {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 12px;
  color: var(--text-muted);
  font-size: 12px;
  line-height: 16px;
}
.docs-link:hover {
  color: var(--text-primary);
}
.profile {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 20px 4px;
  border-top: 1px solid var(--line);
}
.profile-details {
  flex: 1;
  min-width: 0;
}
.profile strong {
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 14px;
  line-height: 20px;
}
.profile small {
  display: block;
  margin-top: 4px;
  color: var(--text-muted);
  font-size: 12px;
  line-height: 16px;
}
.profile .icon-button {
  margin-left: auto;
}
.main-area {
  margin-left: var(--sidebar-width);
  min-width: 0;
}
.topbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  height: 56px;
  padding: 0 var(--page-gutter);
  border-bottom: 1px solid var(--line);
  background: var(--surface-page);
}
.topbar-context {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
  color: var(--text-secondary);
  font-size: 12px;
  line-height: 16px;
}
.topbar-context > span:last-child {
  color: var(--text-primary);
}
.topbar-slash {
  color: var(--text-muted);
}
.connection {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  color: var(--text-secondary);
  font-size: 12px;
  line-height: 16px;
  white-space: nowrap;
}
.connection i {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--accent);
}
.connection.disconnected {
  color: var(--warning);
}
.connection.disconnected i {
  background: var(--warning);
}
.offline-banner {
  padding: 12px var(--page-gutter);
  border-bottom: 1px solid #ddc59020;
  background: var(--warning-surface);
  color: var(--warning);
  font-size: 12px;
  line-height: 20px;
}
@media (max-width: 960px) {
  .topbar-context > span:first-child {
    display: none;
  }
  .topbar-slash {
    display: none;
  }
}
@media (max-width: 760px) {
  .sidebar {
    position: relative;
    inset: auto;
    width: 100%;
    min-height: 64px;
    flex-direction: row;
    align-items: center;
    gap: 20px;
    padding: 12px var(--page-gutter);
    border-right: 0;
    border-bottom: 1px solid var(--line);
  }
  .sidebar > .brand {
    margin: 0;
    font-size: 20px;
    line-height: 28px;
  }
  .workspace-caption,
  .sidebar-label,
  .board-nav,
  .docs-link,
  .nav-count,
  .profile-details,
  .profile > .avatar {
    display: none;
  }
  .sidebar-bottom {
    margin: 0 0 0 auto;
  }
  .profile {
    border: 0;
    padding: 0;
  }
  .nav-link {
    gap: 8px;
    padding: 4px 8px;
    min-height: 36px;
    font-size: 12px;
    white-space: nowrap;
  }
  .main-area {
    margin-left: 0;
  }
  .topbar {
    height: 48px;
    gap: 8px;
  }
  .connection {
    font-size: 12px;
  }
}
@media (max-width: 380px) {
  .sidebar {
    gap: 8px;
  }
  .sidebar .nav-link {
    font-size: 12px;
    padding-inline: 4px;
  }
  .connection {
    font-size: 12px;
    gap: 4px;
  }
}

.toast {
  position: fixed;
  z-index: 100;
  bottom: 24px;
  left: 50%;
  display: flex;
  align-items: center;
  gap: 16px;
  max-width: min(560px, calc(100vw - 32px));
  padding: 12px 16px;
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-control);
  background: var(--surface-raised);
  color: var(--text-primary);
  font-size: 14px;
  line-height: 20px;
  transform: translateX(-50%);
}
.toast button {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: 24px;
  height: 24px;
  padding: 0;
  border: 0;
  border-radius: 4px;
  background: transparent;
  color: var(--text-muted);
  font-size: 20px;
  line-height: 24px;
}
.toast button:hover {
  background: var(--surface-hover);
  color: var(--text-primary);
}
.toast-enter-active,
.toast-leave-active {
  transition:
    opacity var(--duration-enter) var(--ease),
    transform var(--duration-enter) var(--ease);
}
.toast-enter-from,
.toast-leave-to {
  opacity: 0;
  transform: translate(-50%, 8px);
}
@media (max-width: 640px) {
  .toast {
    bottom: 16px;
    width: calc(100vw - 32px);
    font-size: 12px;
    line-height: 20px;
  }
}
.auth-shell {
  display: grid;
  grid-template-columns: 1.15fr 1fr;
  min-height: 100dvh;
  background: var(--surface-page);
}
@media (max-width: 1100px) {
  .auth-shell {
    grid-template-columns: 1fr 1fr;
  }
}
@media (max-width: 760px) {
  .auth-shell {
    grid-template-columns: 1fr;
  }
}
</style>
