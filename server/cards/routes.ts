import { Router } from 'express'

import { authenticatedUser, type BoardParams } from '../http/middleware.js'
import type { CardService } from './service.js'

export function createCardRoutes(cards: CardService) {
  const router = Router({ mergeParams: true })
  router.post<BoardParams>('/', (req, res) =>
    res.status(201).json(cards.create(req.params.boardId, authenticatedUser(res).id, req.body)),
  )
  router.patch<BoardParams<'cardId'>>('/:cardId', (req, res) => {
    cards.update(req.params.boardId, authenticatedUser(res).id, req.params.cardId, req.body)
    res.status(204).end()
  })
  router.post<BoardParams<'cardId'>>('/:cardId/move', (req, res) => {
    cards.move(req.params.boardId, authenticatedUser(res).id, req.params.cardId, req.body)
    res.status(204).end()
  })
  router.delete<BoardParams<'cardId'>>('/:cardId', (req, res) => {
    cards.remove(req.params.boardId, authenticatedUser(res).id, req.params.cardId)
    res.status(204).end()
  })
  return router
}
