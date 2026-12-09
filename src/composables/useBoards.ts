import { useQuery } from '@tanstack/vue-query'
import { computed, type MaybeRefOrGetter, toValue } from 'vue'

import { boardsApi } from '../api/boards'

export function useBoards(enabled: MaybeRefOrGetter<boolean> = true) {
  return useQuery({
    queryKey: ['boards'],
    queryFn: boardsApi.list,
    enabled: computed(() => toValue(enabled)),
  })
}
