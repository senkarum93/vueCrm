import { useQuery } from '@tanstack/vue-query'
import { computed, type MaybeRefOrGetter, toValue } from 'vue'

import { sessionQuery } from '../lib/query'

export function useSession(enabled: MaybeRefOrGetter<boolean> = true) {
  return useQuery({ ...sessionQuery, enabled: computed(() => toValue(enabled)) })
}
