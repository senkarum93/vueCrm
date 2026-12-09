import type { ErrorRequestHandler } from 'express'
import { z } from 'zod'

export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message)
  }
}

export function fail(status: number, message: string): never {
  throw new HttpError(status, message)
}

// Express distinguishes error middleware by its four-argument signature.
export const errorHandler: ErrorRequestHandler = (error: unknown, _req, res, next) => {
  if (res.headersSent) {
    return next(error)
  }
  if (error instanceof z.ZodError) {
    res.status(400).json({ message: error.issues[0]?.message ?? 'Неверные данные' })
    return
  }
  if (error instanceof HttpError) {
    res.status(error.status).json({ message: error.message })
    return
  }
  if (error instanceof SyntaxError && 'body' in error) {
    res.status(400).json({ message: 'Некорректный JSON' })
    return
  }
  console.error(error)
  res.status(500).json({ message: 'Ошибка сервера' })
}
