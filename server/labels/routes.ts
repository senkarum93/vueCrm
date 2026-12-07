import { Router } from 'express'

import { authenticatedUser, type BoardParams } from '../http/middleware.js'
import type { LabelService } from './service.js'

export function createLabelRoutes(labels: LabelService) {
  const router = Router({ mergeParams: true })
  router.post<BoardParams>('/', (req, res) =>
    res.status(201).json(labels.create(req.params.boardId, authenticatedUser(res).id, req.body)),
  )
  router.delete<BoardParams<'labelId'>>('/:labelId', (req, res) => {
    labels.remove(req.params.boardId, authenticatedUser(res).id, req.params.labelId)
    res.status(204).end()
  })
  return router
}
