import { defineStore } from 'pinia'
import { ref } from 'vue'

// Only UI state lives in Pinia. Boards and users remain in the Query cache.
export const useUiStore = defineStore('ui', () => {
  const notice = ref(''),
    connection = ref<'connected' | 'connecting' | 'offline'>('connecting')
  let timer: ReturnType<typeof setTimeout>
  function notify(message: string) {
    notice.value = message
    clearTimeout(timer)
    timer = setTimeout(() => {
      notice.value = ''
    }, 6000)
  }
  return { notice, connection, notify }
})
