import { existsSync } from 'node:fs'
import { createServer } from 'node:http'
import { resolve } from 'node:path'

import express from 'express'
import helmet from 'helmet'

import { createAuthRoutes } from './auth/routes.js'
import { createAuthService } from './auth/service.js'
import { createSessions } from './auth/sessions.js'
import { createBoardRoutes } from './boards/routes.js'
import { createBoardService } from './boards/service.js'
import { createCardRepository } from './cards/repository.js'
import { createCardRoutes } from './cards/routes.js'
import { createCardService } from './cards/service.js'
import { createColumnRepository } from './columns/repository.js'
import { createColumnRoutes } from './columns/routes.js'
import { createColumnService } from './columns/service.js'
import { openDatabase } from './db/index.js'
import { errorHandler, HttpError } from './http/errors.js'
import { createOriginPolicy, requireJsonOrigin, requireSession } from './http/middleware.js'
import { createLabelRoutes } from './labels/routes.js'
import { createLabelService } from './labels/service.js'
import { createMemberRoutes } from './members/routes.js'
import { createMemberService } from './members/service.js'
import { createPermissions } from './permissions.js'
import { createRealtime } from './realtime.js'
import type { AppOptions, BoardServiceContext } from './types.js'

/** Composition root: one database and isolated services per application instance. */
export function createApp(options: AppOptions = {}) {
  const db = openDatabase(options.dbPath ?? process.env.DB_PATH ?? 'data/crm.sqlite')
  const app = express()
  const http = createServer(app)
  const sessions = createSessions(db)
  const permissions = createPermissions(db)
  const validOrigin = createOriginPolicy(options.production)
  const { io, events } = createRealtime(http, { sessions, permissions, validOrigin })
  const context: BoardServiceContext = { db, permissions, events }
  const cards = createCardRepository(db)
  const columns = createColumnRepository(db)
  const auth = createAuthRoutes(createAuthService(db), sessions, events, options.authLimit)

  app.use(helmet({ contentSecurityPolicy: options.production ? undefined : false }))
  app.use(express.json({ limit: '128kb' }))
  app.use(requireJsonOrigin(validOrigin))
  app.use('/api/auth', auth.publicRoutes)
  app.get('/api/health', (_req, res) => res.json({ ok: true }))

  app.use('/api', requireSession(sessions), auth.protectedRoutes)
  app.use('/api/boards', createBoardRoutes(createBoardService(context)))
  app.use('/api/boards/:boardId/members', createMemberRoutes(createMemberService(context)))
  app.use(
    '/api/boards/:boardId/columns',
    createColumnRoutes(createColumnService(context, columns, cards)),
  )
  app.use(
    '/api/boards/:boardId/cards',
    createCardRoutes(createCardService(context, cards, columns)),
  )
  app.use('/api/boards/:boardId/labels', createLabelRoutes(createLabelService(context)))
  app.use('/api', (_req, _res, next) => next(new HttpError(404, 'Маршрут не найден')))

  if (options.production && existsSync(resolve('dist/index.html'))) {
    app.use(express.static(resolve('dist')))
    app.get('*', (_req, res) => res.sendFile(resolve('dist/index.html')))
  }
  app.use(errorHandler)

  return {
    app,
    http,
    io,
    db,
    async close() {
      await new Promise<void>((resolve) => io.close(() => resolve()))
      db.close()
    },
  }
}
