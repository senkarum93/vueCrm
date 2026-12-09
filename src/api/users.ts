import type { User } from '../../shared/types'
import { api } from './client'

export const usersApi = {
  search: (login: string) => api<User[]>(`/users?q=${encodeURIComponent(login)}`),
}
