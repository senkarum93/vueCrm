import { Router } from 'express'

import { authenticatedUser } from '../http/middleware.js'
import type { BoardService } from './service.js'

export function createBoardRoutes(boards: BoardService) {
  const router = Router()
  router.get('/', (_req, res) => res.json(boards.list(authenticatedUser(res).id)))
  router.post('/', (req, res) =>
    res.status(201).json(boards.create(authenticatedUser(res).id, req.body)),
  )
  router.get('/:boardId', (req, res) =>
    res.json(boards.get(req.params.boardId, authenticatedUser(res).id)),
  )
  router.patch('/:boardId', (req, res) => {
    boards.rename(req.params.boardId, authenticatedUser(res).id, req.body)
    res.status(204).end()
  })
  router.delete('/:boardId', (req, res) => {
    boards.remove(req.params.boardId, authenticatedUser(res).id)
    res.status(204).end()
  })
  return router
}
