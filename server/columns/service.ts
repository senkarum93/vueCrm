import { randomUUID } from 'node:crypto'

import { z } from 'zod'

import { titleSchema } from '../../shared/schemas.js'
import type { CardRepository } from '../cards/repository.js'
import { fail } from '../http/errors.js'
import type { BoardServiceContext } from '../types.js'
import type { ColumnRepository } from './repository.js'

const columnInput = z.object({ title: titleSchema })
const orderInput = z.object({ ids: z.array(z.string().min(1)).max(1000) })
const removeInput = z.object({ targetColumnId: z.string().min(1).optional() })

export function createColumnService(
  { db, permissions, events }: BoardServiceContext,
  columns: ColumnRepository,
  cards: CardRepository,
) {
  function create(boardId: string, userId: string, input: unknown) {
    permissions.requireAccess(boardId, userId, 'manage')
    const { title } = columnInput.parse(input)
    const id = randomUUID()
    db.prepare(
      `INSERT INTO columns VALUES (?, ?, ?, (SELECT COALESCE(MAX(position), -1) + 1
      FROM columns WHERE board_id = ?))`,
    ).run(id, boardId, title, boardId)
    events.boardChanged(boardId)
    return { id }
  }

  function reorder(boardId: string, userId: string, input: unknown) {
    permissions.requireAccess(boardId, userId, 'manage')
    const { ids } = orderInput.parse(input)
    const existing = db.prepare('SELECT id FROM columns WHERE board_id = ?').all(boardId) as {
      id: string
    }[]
    if (
      ids.length !== existing.length ||
      new Set(ids).size !== ids.length ||
      existing.some((column) => !ids.includes(column.id))
    ) {
      fail(409, 'Состав колонок изменился. Обновите доску')
    }
    db.transaction(() =>
      ids.forEach((id, position) =>
        db.prepare('UPDATE columns SET position = ? WHERE id = ?').run(position, id),
      ),
    )()
    events.boardChanged(boardId)
  }

  function rename(boardId: string, userId: string, columnId: string, input: unknown) {
    permissions.requireAccess(boardId, userId, 'manage')
    columns.requireColumn(boardId, columnId)
    const { title } = columnInput.parse(input)
    db.prepare('UPDATE columns SET title = ? WHERE id = ?').run(title, columnId)
    events.boardChanged(boardId)
  }

  function remove(boardId: string, userId: string, columnId: string, input: unknown) {
    permissions.requireAccess(boardId, userId, 'manage')
    columns.requireColumn(boardId, columnId)
    const { targetColumnId } = removeInput.parse(input)
    db.transaction(() => {
      const ids = cards.orderedIds(columnId)
      if (ids.length) {
        if (!targetColumnId || targetColumnId === columnId) {
          fail(400, 'Выберите другую колонку для переноса карточек')
        }
        columns.requireColumn(boardId, targetColumnId)
        cards.setOrder(targetColumnId, [...cards.orderedIds(targetColumnId), ...ids])
      }
      db.prepare('DELETE FROM columns WHERE id = ?').run(columnId)
    })()
    events.boardChanged(boardId)
  }

  return { create, reorder, rename, remove }
}

export type ColumnService = ReturnType<typeof createColumnService>
