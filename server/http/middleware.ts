import type { RequestHandler, Response } from 'express'

import type { AuthenticatedSession, SessionService } from '../auth/sessions.js'
import { HttpError } from './errors.js'

/** Express infers local route parameters, but mergeParams also supplies boardId. */
export type BoardParams<Resource extends string = never> = { boardId: string } & Record<
  Resource,
  string
>

export function createOriginPolicy(production = false) {
  return (origin: string | undefined, host: string | undefined) => {
    if (!origin) {
      return true
    } // Non-browser API clients do not send Origin.
    return (
      origin === `http://${host}` ||
      origin === `https://${host}` ||
      (!production && origin === 'http://127.0.0.1:5173')
    )
  }
}

export function requireJsonOrigin(
  validOrigin: ReturnType<typeof createOriginPolicy>,
): RequestHandler {
  return (req, _res, next) => {
    if (
      !['GET', 'HEAD', 'OPTIONS'].includes(req.method) &&
      (!validOrigin(req.headers.origin, req.headers.host) || !req.is('application/json'))
    ) {
      return next(new HttpError(403, 'Запрос отклонён: неверный источник или формат'))
    }
    next()
  }
}

export function requireSession(sessions: SessionService): RequestHandler {
  return (req, res, next) => {
    const found = sessions.find(req.headers.cookie)
    if (!found) {
      return next(new HttpError(401, 'Войдите в аккаунт'))
    }
    res.locals.user = found
    next()
  }
}

export function authenticatedUser(res: Response): AuthenticatedSession {
  return res.locals.user as AuthenticatedSession
}
