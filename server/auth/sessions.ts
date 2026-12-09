import { createHash, randomBytes } from 'node:crypto'

import type { User } from '../../shared/types.js'
import type { AppDatabase } from '../types.js'

export interface AuthenticatedSession extends User {
  token: string
  expires: number
}

export const sessionCookieName = 'crm_session'
export const sessionDuration = 7 * 24 * 60 * 60 * 1000
const tokenHash = (token: string) => createHash('sha256').update(token).digest('hex')

export function createSessions(db: AppDatabase) {
  function find(cookie?: string) {
    const token = cookie
      ?.split(';')
      .map((value) => value.trim())
      .find((value) => value.startsWith(`${sessionCookieName}=`))
      ?.slice(sessionCookieName.length + 1)
    if (!token || !/^[a-f0-9]{64}$/.test(token)) {
      return undefined
    }
    return db
      .prepare(
        `SELECT u.id, u.login, s.token, s.expires FROM sessions s
      JOIN users u ON u.id = s.user_id WHERE s.token = ? AND s.expires > ?`,
      )
      .get(tokenHash(token), Date.now()) as AuthenticatedSession | undefined
  }

  function issue(userId: string) {
    const token = randomBytes(32).toString('hex')
    db.prepare('DELETE FROM sessions WHERE expires <= ?').run(Date.now())
    db.prepare('INSERT INTO sessions VALUES (?, ?, ?)').run(
      tokenHash(token),
      userId,
      Date.now() + sessionDuration,
    )
    return token
  }

  function revoke(hashedToken: string) {
    db.prepare('DELETE FROM sessions WHERE token = ?').run(hashedToken)
  }

  return { find, issue, revoke }
}

export type SessionService = ReturnType<typeof createSessions>
