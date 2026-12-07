import { fail } from '../http/errors.js'
import type { AppDatabase } from '../types.js'

export function createColumnRepository(db: AppDatabase) {
  function requireColumn(boardId: string, columnId: string) {
    return (
      db.prepare('SELECT id FROM columns WHERE id = ? AND board_id = ?').get(columnId, boardId) ??
      fail(404, 'Колонка не найдена')
    )
  }
  return { requireColumn }
}

export type ColumnRepository = ReturnType<typeof createColumnRepository>
