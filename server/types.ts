import type { openDatabase } from './db/index.js'
import type { Permissions } from './permissions.js'
import type { BoardEvents } from './realtime.js'

export type AppDatabase = ReturnType<typeof openDatabase>

export interface BoardServiceContext {
  db: AppDatabase
  permissions: Permissions
  events: BoardEvents
}

export interface AppOptions {
  dbPath?: string
  production?: boolean
  authLimit?: number
}
