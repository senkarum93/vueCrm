import type { openDatabase } from './db/index'
import type { Permissions } from './permissions'
import type { BoardEvents } from './realtime'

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
