import { fail } from '../http/errors.js'
import type { AppDatabase } from '../types.js'

export function createCardRepository(db: AppDatabase) {
  function requireCard(boardId: string, cardId: string) {
    return (
      (db
        .prepare(
          `SELECT c.id, c.column_id AS columnId FROM cards c
      JOIN columns col ON col.id = c.column_id WHERE c.id = ? AND col.board_id = ?`,
        )
        .get(cardId, boardId) as { id: string; columnId: string } | undefined) ??
      fail(404, 'Карточка не найдена')
    )
  }

  function orderedIds(columnId: string) {
    return (
      db
        .prepare('SELECT id FROM cards WHERE column_id = ? ORDER BY position, id')
        .all(columnId) as { id: string }[]
    ).map((card) => card.id)
  }

  // Call inside a database transaction when moving more than one record.
  function setOrder(columnId: string, ids: string[]) {
    ids.forEach((id, position) =>
      db
        .prepare('UPDATE cards SET column_id = ?, position = ? WHERE id = ?')
        .run(columnId, position, id),
    )
  }

  function labelIds(cardId: string) {
    return (
      db.prepare('SELECT label_id AS id FROM card_labels WHERE card_id = ?').all(cardId) as {
        id: string
      }[]
    ).map((label) => label.id)
  }

  function setLabels(cardId: string, ids: string[]) {
    db.prepare('DELETE FROM card_labels WHERE card_id = ?').run(cardId)
    ids.forEach((id) => db.prepare('INSERT INTO card_labels VALUES (?, ?)').run(cardId, id))
  }

  return { requireCard, orderedIds, setOrder, labelIds, setLabels }
}

export type CardRepository = ReturnType<typeof createCardRepository>
