import { Router } from 'express'

import { authenticatedUser, type BoardParams } from '../http/middleware.js'
import type { MemberService } from './service.js'

export function createMemberRoutes(members: MemberService) {
  const router = Router({ mergeParams: true })
  router.put<BoardParams>('/', (req, res) => {
    members.upsert(req.params.boardId, authenticatedUser(res).id, req.body)
    res.status(204).end()
  })
  router.delete<BoardParams<'userId'>>('/:userId', (req, res) => {
    members.remove(req.params.boardId, authenticatedUser(res).id, req.params.userId)
    res.status(204).end()
  })
  return router
}
