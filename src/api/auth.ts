import type { z } from 'zod'

import type { authSchema } from '../../shared/schemas'
import type { User } from '../../shared/types'
import { api } from './client'

export type AuthCredentials = z.input<typeof authSchema>

export const authApi = {
  me: () => api<User>('/auth/me'),
  login: (credentials: AuthCredentials) => api<User>('/auth/login', 'POST', credentials),
  register: (credentials: AuthCredentials) => api<User>('/auth/register', 'POST', credentials),
  logout: () => api('/auth/logout', 'POST'),
}
