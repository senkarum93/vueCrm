import { randomUUID } from 'node:crypto'

import { z } from 'zod'

import { authSchema } from '../../shared/schemas.js'
import type { User } from '../../shared/types.js'
import { fail } from '../http/errors.js'
import type { AppDatabase } from '../types.js'
import { hashPassword, verifyPassword } from './passwords.js'

export function createAuthService(db: AppDatabase) {
  function register(input: unknown): User {
    const data = authSchema.parse(input)
    if (db.prepare('SELECT id FROM users WHERE login = ?').get(data.login)) {
      fail(409, 'Логин уже занят')
    }
    const id = randomUUID()
    db.prepare('INSERT INTO users VALUES (?, ?, ?)').run(
      id,
      data.login,
      hashPassword(data.password),
    )
    return { id, login: data.login }
  }

  function login(input: unknown): User {
    const data = authSchema.parse(input)
    const found = db.prepare('SELECT * FROM users WHERE login = ?').get(data.login) as
      (User & { password: string }) | undefined
    const valid = verifyPassword(data.password, found?.password)
    if (!found || !valid) {
      fail(401, 'Неверный логин или пароль')
    }
    return { id: found.id, login: found.login }
  }

  function searchUsers(input: unknown): User[] {
    const query = z.string().trim().min(2).max(32).parse(input)
    return db
      .prepare('SELECT id, login FROM users WHERE instr(login, ?) > 0 ORDER BY login LIMIT 20')
      .all(query.toLowerCase()) as User[]
  }

  return { register, login, searchUsers }
}

export type AuthService = ReturnType<typeof createAuthService>
