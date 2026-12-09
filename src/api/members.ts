import type { Role } from '../../shared/types'
import { api } from './client'

export type AssignableRole = Exclude<Role, 'owner'>

export const membersApi = {
  setRole: (boardId: string, userId: string, role: AssignableRole) =>
    api(`/boards/${boardId}/members`, 'PUT', { userId, role }),
  remove: (boardId: string, userId: string) =>
    api(`/boards/${boardId}/members/${userId}`, 'DELETE'),
}
