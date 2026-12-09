import { useQuery } from '@tanstack/vue-query'
import { computed, type MaybeRefOrGetter, toValue } from 'vue'

import { usersApi } from '../api/users'

export function useUserSearch(
  query: MaybeRefOrGetter<string>,
  enabled: MaybeRefOrGetter<boolean> = true,
) {
  const term = computed(() => toValue(query))
  return useQuery({
    queryKey: ['users', term],
    queryFn: () => usersApi.search(term.value),
    enabled: computed(() => toValue(enabled) && term.value.trim().length >= 2),
  })
}
