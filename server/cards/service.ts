import { randomUUID } from 'node:crypto'

import { z } from 'zod'

import { cardPatchSchema, cardSchema } from '../../shared/schemas.js'
import { canEdit } from '../../shared/types.js'
import type { ColumnRepository } from '../columns/repository.js'
import { fail } from '../http/errors.js'
import type { BoardServiceContext } from '../types.js'
import type { CardRepository } from './repository.js'

const createInput = cardSchema.extend({ columnId: z.string().min(1) })
const moveInput = z.object({
  columnId: z.string().min(1),
  position: z.number().int().min(0).max(100000),
})
type CardFields = z.infer<typeof cardSchema>

export function createCardService(
  { db, permissions, events }: BoardServiceContext,
  cards: CardRepository,
  columns: ColumnRepository,
) {
  function validateReferences(boardId: string, data: CardFields) {
    if (data.assigneeId) {
      const role = permissions.memberRole(boardId, data.assigneeId)
      if (!role || !canEdit(role)) {
        fail(400, 'Исполнитель должен быть участником с правом редактирования')
      }
    }
    const labels = db.prepare('SELECT id FROM labels WHERE board_id = ?').all(boardId) as {
      id: string
    }[]
    if (
      new Set(data.labelIds).size !== data.labelIds.length ||
      data.labelIds.some((id) => !labels.some((label) => label.id === id))
    ) {
      fail(400, 'Некорректные метки доски')
    }
  }

  function create(boardId: string, userId: string, input: unknown) {
    permissions.requireAccess(boardId, userId, 'edit')
    const data = createInput.parse(input)
    columns.requireColumn(boardId, data.columnId)
    validateReferences(boardId, data)
    const id = randomUUID()
    db.transaction(() => {
      db.prepare(
        `
        INSERT INTO cards (id, column_id, title, description, assignee_id, due_date, position, priority)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `,
      ).run(
        id,
        data.columnId,
        data.title,
        data.description,
        data.assigneeId,
        data.dueDate,
        cards.orderedIds(data.columnId).length,
        data.priority,
      )
      cards.setLabels(id, data.labelIds)
    })()
    events.boardChanged(boardId)
    return { id }
  }

  function update(boardId: string, userId: string, cardId: string, input: unknown) {
    permissions.requireAccess(boardId, userId, 'edit')
    cards.requireCard(boardId, cardId)
    const patch = cardPatchSchema.parse(input)
    // Merge PATCH fields with the latest database state, never with a stale client snapshot.
    const current = db
      .prepare(
        `SELECT title, description, assignee_id AS assigneeId, priority, due_date AS dueDate
      FROM cards WHERE id = ?`,
      )
      .get(cardId) as Omit<CardFields, 'labelIds'>
    const merged = cardSchema.parse({ ...current, labelIds: cards.labelIds(cardId), ...patch })
    validateReferences(boardId, merged)
    db.transaction(() => {
      db.prepare(
        'UPDATE cards SET title = ?, description = ?, assignee_id = ?, priority = ?, due_date = ? WHERE id = ?',
      ).run(
        merged.title,
        merged.description,
        merged.assigneeId,
        merged.priority,
        merged.dueDate,
        cardId,
      )
      cards.setLabels(cardId, merged.labelIds)
    })()
    events.boardChanged(boardId)
  }

  function move(boardId: string, userId: string, cardId: string, input: unknown) {
    permissions.requireAccess(boardId, userId, 'edit')
    const { columnId, position } = moveInput.parse(input)
    columns.requireColumn(boardId, columnId)
    db.transaction(() => {
      const current = cards.requireCard(boardId, cardId)
      const destination = cards.orderedIds(columnId).filter((id) => id !== current.id)
      destination.splice(Math.min(position, destination.length), 0, current.id)
      if (current.columnId !== columnId) {
        cards.setOrder(
          current.columnId,
          cards.orderedIds(current.columnId).filter((id) => id !== current.id),
        )
      }
      cards.setOrder(columnId, destination)
    })()
    events.boardChanged(boardId)
  }

  function remove(boardId: string, userId: string, cardId: string) {
    permissions.requireAccess(boardId, userId, 'edit')
    const current = cards.requireCard(boardId, cardId)
    db.transaction(() => {
      db.prepare('DELETE FROM cards WHERE id = ?').run(current.id)
      cards.setOrder(current.columnId, cards.orderedIds(current.columnId))
    })()
    events.boardChanged(boardId)
  }

  return { create, update, move, remove }
}

export type CardService = ReturnType<typeof createCardService>
