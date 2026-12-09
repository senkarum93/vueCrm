import { useMutation } from '@tanstack/vue-query'

import { boardsApi, type CreateBoardInput } from '../api/boards'
import { queryClient } from '../lib/query'

export function useCreateBoard() {
  const mutation = useMutation({
    mutationFn: boardsApi.create,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['boards'] })
    },
  })
  async function createBoard(input: CreateBoardInput) {
    try {
      return await mutation.mutateAsync(input)
    } catch {
      // The form renders mutation.error and stays open for another attempt.
      return null
    }
  }
  return { createBoard, busy: mutation.isPending, error: mutation.error, reset: mutation.reset }
}
