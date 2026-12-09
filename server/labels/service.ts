import { randomUUID } from 'node:crypto'

import { z } from 'zod'

import { titleSchema } from '../../shared/schemas.js'
import { fail } from '../http/errors.js'
import type { BoardServiceContext } from '../types.js'

const labelInput = z.object({
  name: titleSchema,
  color: z.enum(['sage', 'amber', 'blue', 'rose', 'slate']),
})

export function createLabelService({ db, permissions, events }: BoardServiceContext) {
  function create(boardId: string, userId: string, input: unknown) {
    permissions.requireAccess(boardId, userId, 'manage')
    const data = labelInput.parse(input)
    if (
      db.prepare('SELECT id FROM labels WHERE board_id = ? AND name = ?').get(boardId, data.name)
    ) {
      fail(409, 'Метка уже существует')
    }
    const id = randomUUID()
    db.prepare('INSERT INTO labels VALUES (?, ?, ?, ?)').run(id, boardId, data.name, data.color)
    events.boardChanged(boardId)
    return { id }
  }

  function remove(boardId: string, userId: string, labelId: string) {
    permissions.requireAccess(boardId, userId, 'manage')
    const result = db
      .prepare('DELETE FROM labels WHERE board_id = ? AND id = ?')
      .run(boardId, labelId)
    if (!result.changes) {
      fail(404, 'Метка не найдена')
    }
    events.boardChanged(boardId)
  }

  return { create, remove }
}

export type LabelService = ReturnType<typeof createLabelService>
