import { Router } from 'express'

import { authenticatedUser, type BoardParams } from '../http/middleware.js'
import type { ColumnService } from './service.js'

export function createColumnRoutes(columns: ColumnService) {
  const router = Router({ mergeParams: true })
  router.post<BoardParams>('/', (req, res) =>
    res.status(201).json(columns.create(req.params.boardId, authenticatedUser(res).id, req.body)),
  )
  router.put<BoardParams>('/order', (req, res) => {
    columns.reorder(req.params.boardId, authenticatedUser(res).id, req.body)
    res.status(204).end()
  })
  router.patch<BoardParams<'columnId'>>('/:columnId', (req, res) => {
    columns.rename(req.params.boardId, authenticatedUser(res).id, req.params.columnId, req.body)
    res.status(204).end()
  })
  router.delete<BoardParams<'columnId'>>('/:columnId', (req, res) => {
    columns.remove(req.params.boardId, authenticatedUser(res).id, req.params.columnId, req.body)
    res.status(204).end()
  })
  return router
}
