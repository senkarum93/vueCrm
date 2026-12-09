import { io } from 'socket.io-client'
import { onScopeDispose, type Ref, watch } from 'vue'
import { useRouter } from 'vue-router'

import type { User } from '../../shared/types'
import { queryClient } from '../lib/query'
import { useUiStore } from '../stores/ui'

export function useRealtime(user: Ref<User | undefined>) {
  const router = useRouter()
  const ui = useUiStore()
  const socket = io({ autoConnect: false, withCredentials: true })
  function join() {
    const boardId = router.currentRoute.value.params.boardId
    if (typeof boardId === 'string') {
      socket.emit('board:join', boardId, (result: { ok: boolean }) => {
        // Fetch after joining so an update between initial fetch and join is never lost.
        if (result.ok) {
          void queryClient.invalidateQueries({ queryKey: ['board', boardId] })
        } else {
          void queryClient.refetchQueries({ queryKey: ['board', boardId] })
        }
      })
    }
  }
  socket.on('connect', () => {
    ui.connection = 'connected'
    void queryClient.invalidateQueries({ queryKey: ['boards'] })
    join()
  })
  socket.on('disconnect', () => {
    ui.connection = 'offline'
  })
  socket.on('connect_error', () => {
    ui.connection = 'offline'
  })
  socket.on('boards:changed', () => {
    void queryClient.invalidateQueries({ queryKey: ['boards'] })
  })
  socket.on('board:changed', ({ boardId }: { boardId: string }) => {
    void queryClient.invalidateQueries({ queryKey: ['board', boardId] })
  })
  socket.on('board:removed', ({ boardId }: { boardId: string }) => {
    void queryClient.cancelQueries({ queryKey: ['board', boardId] })
    queryClient.removeQueries({ queryKey: ['board', boardId] })
    if (router.currentRoute.value.params.boardId === boardId) {
      ui.notify('Доска удалена или доступ к ней отозван')
      void router.replace('/')
    }
    void queryClient.invalidateQueries({ queryKey: ['boards'] })
  })
  watch(
    user,
    (value) => {
      if (value) {
        ui.connection = 'connecting'
        socket.connect()
      } else {
        socket.disconnect()
      }
    },
    { immediate: true },
  )
  watch(
    () => router.currentRoute.value.params.boardId,
    (next, previous) => {
      if (previous) {
        socket.emit('board:leave', previous)
      }
      if (next && socket.connected) {
        join()
      }
    },
  )
  onScopeDispose(() => {
    socket.disconnect()
    socket.removeAllListeners()
  })
}
