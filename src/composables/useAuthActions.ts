import { useMutation } from '@tanstack/vue-query'

import { authApi, type AuthCredentials } from '../api/auth'
import { queryClient } from '../lib/query'

export function useAuthActions() {
  const authenticate = useMutation({
    mutationFn: ({
      mode,
      credentials,
    }: {
      mode: 'login' | 'register'
      credentials: AuthCredentials
    }) => authApi[mode](credentials),
    onSuccess: (user) => {
      queryClient.clear()
      queryClient.setQueryData(['session'], user)
    },
  })
  const endSession = useMutation({
    mutationFn: authApi.logout,
    onSuccess: () => queryClient.clear(),
  })
  return {
    login: (credentials: AuthCredentials) =>
      authenticate.mutateAsync({ mode: 'login', credentials }),
    register: (credentials: AuthCredentials) =>
      authenticate.mutateAsync({ mode: 'register', credentials }),
    logout: () => endSession.mutateAsync(),
    clearSession: () => queryClient.clear(),
  }
}
