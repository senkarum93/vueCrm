import { type Response, Router } from 'express'
import { rateLimit } from 'express-rate-limit'

import { authenticatedUser } from '../http/middleware.js'
import type { BoardEvents } from '../realtime.js'
import type { AuthService } from './service.js'
import { sessionCookieName, sessionDuration, type SessionService } from './sessions.js'

export function createAuthRoutes(
  auth: AuthService,
  sessions: SessionService,
  events: BoardEvents,
  authLimit = 50,
) {
  const publicRoutes = Router()
  const protectedRoutes = Router()
  const limiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: authLimit,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: { message: 'Слишком много попыток. Попробуйте позже.' },
  })

  function setSession(userId: string, res: Response) {
    res.cookie(sessionCookieName, sessions.issue(userId), {
      httpOnly: true,
      sameSite: 'strict',
      secure: process.env.COOKIE_SECURE === 'true',
      maxAge: sessionDuration,
      path: '/',
    })
  }

  publicRoutes.post('/register', limiter, (req, res) => {
    const user = auth.register(req.body)
    setSession(user.id, res)
    res.status(201).json(user)
  })
  publicRoutes.post('/login', limiter, (req, res) => {
    const user = auth.login(req.body)
    setSession(user.id, res)
    res.json(user)
  })
  protectedRoutes.get('/auth/me', (_req, res) => {
    const { id, login } = authenticatedUser(res)
    res.json({ id, login })
  })
  protectedRoutes.post('/auth/logout', (_req, res) => {
    const { token } = authenticatedUser(res)
    sessions.revoke(token)
    events.sessionEnded(token)
    res.clearCookie(sessionCookieName, { path: '/' })
    res.status(204).end()
  })
  protectedRoutes.get('/users', (req, res) => res.json(auth.searchUsers(req.query.q)))
  return { publicRoutes, protectedRoutes }
}
