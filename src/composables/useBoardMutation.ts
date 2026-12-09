import { useMutation } from '@tanstack/vue-query'

import { queryClient } from '../lib/query'
import { useUiStore } from '../stores/ui'

/** Shared mutation lifecycle; domain composables supply typed API operations. */
export function useBoardMutation(boardId: string) {
  const ui = useUiStore()
  const mutation = useMutation({
    mutationFn: (operation: () => Promise<unknown>) => operation(),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['board', boardId] }),
        queryClient.invalidateQueries({ queryKey: ['boards'] }),
      ])
    },
  })
  async function run(operation: () => Promise<unknown>) {
    try {
      await mutation.mutateAsync(operation)
      return true
    } catch (error) {
      ui.notify((error as Error).message)
      await queryClient.invalidateQueries({ queryKey: ['board', boardId] })
      return false
    }
  }
  return { run, busy: mutation.isPending }
}
