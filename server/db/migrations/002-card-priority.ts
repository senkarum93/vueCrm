import type Database from 'better-sqlite3'

export function addCardPriority(db: Database.Database) {
  // Keep compatibility with databases updated by the earlier manual ALTER TABLE.
  const columns = db.pragma('table_info(cards)') as { name: string }[]
  if (columns.some((column) => column.name === 'priority')) {
    return
  }
  db.exec(`
    ALTER TABLE cards ADD COLUMN priority TEXT DEFAULT NULL
    CHECK (priority IS NULL OR priority IN ('low', 'medium', 'high'));
  `)
}
