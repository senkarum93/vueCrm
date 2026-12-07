import { useMutation } from '@tanstack/vue-query'

import { api } from '../lib/api'
import { queryClient } from '../lib/query'
import { useUiStore } from '../stores/ui'

export function useBoardActions(boardId: string) {
  const ui = useUiStore()
  const mutation = useMutation({
    mutationFn: ({ suffix, method, body }: { suffix: string; method: string; body?: unknown }) =>
      api(`/boards/${boardId}${suffix}`, method, body),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['board', boardId] }),
        queryClient.invalidateQueries({ queryKey: ['boards'] }),
      ])
    },
  })
  async function execute(suffix: string, method: string, body?: unknown) {
    try {
      await mutation.mutateAsync({ suffix, method, body })
      return true
    } catch (error) {
      ui.notify((error as Error).message)
      await queryClient.invalidateQueries({ queryKey: ['board', boardId] })
      return false
    }
  }
  return { execute, busy: mutation.isPending }
}
