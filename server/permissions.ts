import { canEdit, canManage, type Role } from '../shared/types.js'
import { fail } from './http/errors.js'
import type { AppDatabase } from './types.js'

export type AccessLevel = 'read' | 'edit' | 'manage' | 'owner'

export function createPermissions(db: AppDatabase) {
  function memberRole(boardId: string, userId: string) {
    return (
      db
        .prepare('SELECT role FROM members WHERE board_id = ? AND user_id = ?')
        .get(boardId, userId) as { role: Role } | undefined
    )?.role
  }

  function requireAccess(boardId: string, userId: string, level: AccessLevel = 'read') {
    const role = memberRole(boardId, userId)
    if (!role) {
      fail(404, 'Доска не найдена или нет доступа')
    }
    if (
      (level === 'edit' && !canEdit(role)) ||
      (level === 'manage' && !canManage(role)) ||
      (level === 'owner' && role !== 'owner')
    ) {
      fail(403, 'Недостаточно прав')
    }
    return role
  }

  return { memberRole, requireAccess }
}

export type Permissions = ReturnType<typeof createPermissions>
