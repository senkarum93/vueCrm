import { z } from 'zod'

import type { Role } from '../../shared/types.js'
import { fail } from '../http/errors.js'
import type { BoardServiceContext } from '../types.js'

const memberInput = z.object({
  userId: z.string().min(1),
  role: z.enum(['admin', 'editor', 'reader']),
})

export function createMemberService({ db, permissions, events }: BoardServiceContext) {
  function change(
    boardId: string,
    actorId: string,
    userId: string,
    nextRole: Exclude<Role, 'owner'>,
    remove: boolean,
  ) {
    const actorRole = permissions.requireAccess(boardId, actorId, 'manage')
    const existingRole = permissions.memberRole(boardId, userId)
    if (
      existingRole === 'owner' ||
      (actorRole === 'admin' && (existingRole === 'admin' || nextRole === 'admin'))
    ) {
      fail(403, 'Нельзя изменить права этого участника')
    }
    if (!db.prepare('SELECT id FROM users WHERE id = ?').get(userId)) {
      fail(404, 'Пользователь не найден')
    }
    if (remove && !existingRole) {
      fail(404, 'Участник не найден')
    }
    db.transaction(() => {
      if (remove) {
        db.prepare('DELETE FROM members WHERE board_id = ? AND user_id = ?').run(boardId, userId)
      } else {
        db.prepare(
          `INSERT INTO members VALUES (?, ?, ?) ON CONFLICT(board_id, user_id)
        DO UPDATE SET role = excluded.role`,
        ).run(boardId, userId, nextRole)
      }
      if (remove || nextRole === 'reader') {
        db.prepare(
          `UPDATE cards SET assignee_id = NULL WHERE assignee_id = ?
        AND column_id IN (SELECT id FROM columns WHERE board_id = ?)`,
        ).run(userId, boardId)
      }
    })()
    if (remove) {
      events.memberRemoved(boardId, userId)
    }
    events.boardsChanged(userId)
    events.boardChanged(boardId)
  }

  function upsert(boardId: string, actorId: string, input: unknown) {
    permissions.requireAccess(boardId, actorId, 'manage')
    const { userId, role } = memberInput.parse(input)
    change(boardId, actorId, userId, role, false)
  }

  function remove(boardId: string, actorId: string, userId: string) {
    change(boardId, actorId, userId, 'reader', true)
  }

  return { upsert, remove }
}

export type MemberService = ReturnType<typeof createMemberService>
