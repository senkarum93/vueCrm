import { useMediaQuery, useStorage } from '@vueuse/core'
import { defineStore } from 'pinia'
import { computed, ref } from 'vue'

// Only UI state lives in Pinia. Boards and users remain in the Query cache.
export const useUiStore = defineStore('ui', () => {
  const notice = ref('')
  const connection = ref<'connected' | 'connecting' | 'offline'>('connecting')
  const sidebarCollapsed = useStorage('delo:sidebar-collapsed', false)
  const mobileSidebarOpen = ref(false)
  const isMobile = useMediaQuery('(max-width: 760px)')
  const sidebarExpanded = computed(() =>
    isMobile.value ? mobileSidebarOpen.value : !sidebarCollapsed.value,
  )
  function toggleSidebar() {
    if (isMobile.value) {
      mobileSidebarOpen.value = !mobileSidebarOpen.value
    } else {
      sidebarCollapsed.value = !sidebarCollapsed.value
    }
  }
  function closeMobileSidebar() {
    mobileSidebarOpen.value = false
  }
  let timer: ReturnType<typeof setTimeout>
  function notify(message: string) {
    notice.value = message
    clearTimeout(timer)
    timer = setTimeout(() => {
      notice.value = ''
    }, 6000)
  }
  return {
    notice,
    connection,
    notify,
    isMobile,
    sidebarExpanded,
    toggleSidebar,
    closeMobileSidebar,
  }
})
