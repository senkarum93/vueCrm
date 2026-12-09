import { QueryClient } from '@tanstack/vue-query'

import { authApi } from '../api/auth'
import { ApiError } from '../api/client'

export const queryClient = new QueryClient({
  defaultOptions: {
    // Fail immediately when offline; never queue edits for an automatic replay.
    mutations: { networkMode: 'always', retry: false },
    queries: {
      staleTime: 15_000,
      retry: (count, error) => !(error instanceof ApiError && error.status < 500) && count < 1,
    },
  },
})
export const sessionQuery = {
  queryKey: ['session'],
  queryFn: authApi.me,
  retry: false as const,
}
