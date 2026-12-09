import { useQuery } from '@tanstack/vue-query'

import { boardsApi } from '../api/boards'

export function useBoard(boardId: string) {
  return useQuery({ queryKey: ['board', boardId], queryFn: () => boardsApi.get(boardId) })
}
