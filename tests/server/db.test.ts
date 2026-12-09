import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import Database from 'better-sqlite3'
import { afterEach, describe, expect, it } from 'vitest'

import { openDatabase } from '../../server/db/index'
import { migrateDatabase } from '../../server/db/migrate'
import { createInitialSchema } from '../../server/db/migrations/001-initial-schema'

const directories: string[] = []
const databases: Database.Database[] = []
afterEach(() => {
  databases.splice(0).forEach((db) => {
    if (db.open) {
      db.close()
    }
  })
  directories.splice(0).forEach((directory) => rmSync(directory, { recursive: true, force: true }))
})
function legacyDatabase(manualPriority = false) {
  const directory = mkdtempSync(join(tmpdir(), 'vuecrm-migration-'))
  directories.push(directory)
  const path = join(directory, 'test.sqlite')
  const db = new Database(path)
  databases.push(db)
  createInitialSchema(db)
  db.exec(`
    INSERT INTO boards VALUES ('board', 'Доска', '2026-12-08');
    INSERT INTO columns VALUES ('column', 'board', 'Колонка', 0);
    INSERT INTO cards VALUES ('card', 'column', 'Существующая карточка', 'Описание', NULL, '2026-12-08', 0);
    PRAGMA user_version = 1;
  `)
  if (manualPriority) {
    db.exec(`
      ALTER TABLE cards ADD COLUMN priority TEXT DEFAULT NULL
        CHECK (priority IS NULL OR priority IN ('low', 'medium', 'high'));
      UPDATE cards SET priority = 'high';
    `)
  }
  db.close()
  return path
}
function open(path: string) {
  const db = openDatabase(path)
  databases.push(db)
  return db
}

describe('Database migrations', () => {
  it('creates a new database at version 2 with a nullable priority column', () => {
    const db = open(':memory:')
    expect(db.pragma('user_version', { simple: true })).toBe(2)
    expect(db.pragma('table_info(cards)')).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ name: 'priority', type: 'TEXT', notnull: 0 }),
      ]),
    )
  })

  it('upgrades existing cards without losing data and can reopen the migrated database', () => {
    const path = legacyDatabase()
    const db = open(path)
    const expected = {
      id: 'card',
      column_id: 'column',
      title: 'Существующая карточка',
      description: 'Описание',
      assignee_id: null,
      due_date: '2026-12-08',
      position: 0,
      priority: null,
    }
    expect(db.prepare('SELECT * FROM cards').get()).toEqual(expected)
    for (const priority of ['low', 'medium', 'high', null]) {
      db.prepare('UPDATE cards SET priority = ?').run(priority)
    }
    expect(() => db.prepare('UPDATE cards SET priority = ?').run('invalid')).toThrow(/CHECK/)
    db.close()
    const reopened = open(path)
    expect(reopened.pragma('user_version', { simple: true })).toBe(2)
    expect(reopened.prepare('SELECT * FROM cards').get()).toEqual(expected)
  })

  it('recognizes the manually added priority column and preserves its values', () => {
    const path = legacyDatabase(true)
    const db = open(path)
    expect(db.pragma('user_version', { simple: true })).toBe(2)
    expect(db.prepare('SELECT priority FROM cards').get()).toEqual({ priority: 'high' })
    db.close()
    expect(open(path).prepare('SELECT priority FROM cards').get()).toEqual({ priority: 'high' })
  })

  it('upgrades an unversioned existing database without deleting its cards', () => {
    const path = legacyDatabase()
    const legacy = new Database(path)
    databases.push(legacy)
    legacy.pragma('user_version = 0')
    legacy.close()
    const db = open(path)
    expect(db.pragma('user_version', { simple: true })).toBe(2)
    expect(db.prepare('SELECT title, priority FROM cards').get()).toEqual({
      title: 'Существующая карточка',
      priority: null,
    })
  })

  it('rolls back a failed step and its version while keeping completed migrations', () => {
    const db = new Database(':memory:')
    databases.push(db)
    expect(() =>
      migrateDatabase(db, [
        {
          version: 1,
          name: 'first',
          up: (connection) => connection.exec('CREATE TABLE kept (id TEXT)'),
        },
        {
          version: 2,
          name: 'broken',
          up: (connection) => {
            connection.exec('CREATE TABLE rolled_back (id TEXT)')
            throw new Error('Failure during migration')
          },
        },
      ]),
    ).toThrow('Не удалось применить миграцию 2: broken')
    expect(db.pragma('user_version', { simple: true })).toBe(1)
    expect(db.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all()).toEqual([
      { name: 'kept' },
    ])
  })

  it('rejects databases newer than the application without resetting their version', () => {
    const path = legacyDatabase()
    const newer = new Database(path)
    databases.push(newer)
    newer.pragma('user_version = 3')
    newer.close()
    expect(() => open(path)).toThrow('Версия базы 3 новее поддерживаемой версии 2')
    const unchanged = new Database(path)
    databases.push(unchanged)
    expect(unchanged.pragma('user_version', { simple: true })).toBe(3)
    expect(unchanged.prepare('SELECT title FROM cards').get()).toEqual({
      title: 'Существующая карточка',
    })
  })
})
