import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto'

export function hashPassword(password: string) {
  const salt = randomBytes(16).toString('hex')
  return `${salt}:${scryptSync(password, salt, 64).toString('hex')}`
}

// Unknown users still pay the same scrypt cost to avoid an obvious timing oracle.
const dummySalt = randomBytes(16).toString('hex')
export function verifyPassword(password: string, stored?: string) {
  const [salt, hash] = stored?.split(':') ?? [dummySalt, '00'.repeat(64)]
  const matches = timingSafeEqual(scryptSync(password, salt, 64), Buffer.from(hash, 'hex'))
  return Boolean(stored) && matches
}
