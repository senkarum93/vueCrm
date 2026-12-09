import type Database from 'better-sqlite3'

import { createInitialSchema } from './migrations/001-initial-schema.js'
import { addCardPriority } from './migrations/002-card-priority.js'

export interface Migration {
  version: number
  name: string
  up: (db: Database.Database) => void
}

const migrations: readonly Migration[] = [
  { version: 1, name: 'initial-schema', up: createInitialSchema },
  { version: 2, name: 'card-priority', up: addCardPriority },
]

export function migrateDatabase(db: Database.Database, steps: readonly Migration[] = migrations) {
  const version = db.pragma('user_version', { simple: true }) as number
  const latest = steps.at(-1)?.version ?? 0
  if (version > latest) {
    throw new Error(`Версия базы ${version} новее поддерживаемой версии ${latest}`)
  }
  for (const migration of steps) {
    try {
      db.transaction(() => {
        const current = db.pragma('user_version', { simple: true }) as number
        if (current >= migration.version) {
          return
        }
        migration.up(db)
        db.pragma(`user_version = ${migration.version}`)
      }).immediate()
    } catch (error) {
      throw new Error(`Не удалось применить миграцию ${migration.version}: ${migration.name}`, {
        cause: error,
      })
    }
  }
}
