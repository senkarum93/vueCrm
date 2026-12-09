import type { Server as HttpServer } from 'node:http'

import { Server } from 'socket.io'
import { z } from 'zod'

import type { SessionService } from './auth/sessions.js'
import type { createOriginPolicy } from './http/middleware.js'
import type { Permissions } from './permissions.js'

const boardRoom = (id: string) => `board:${id}`

export interface BoardEvents {
  boardChanged(boardId: string): void
  boardsChanged(userId: string): void
  boardRemoved(boardId: string): void
  memberRemoved(boardId: string, userId: string): void
  sessionEnded(token: string): void
}

export function createRealtime(
  http: HttpServer,
  dependencies: {
    sessions: SessionService
    permissions: Permissions
    validOrigin: ReturnType<typeof createOriginPolicy>
  },
) {
  const { sessions, permissions, validOrigin } = dependencies
  const io = new Server(http, {
    maxHttpBufferSize: 16384,
    allowRequest: (req, callback) =>
      callback(null, validOrigin(req.headers.origin, req.headers.host)),
  })

  const events: BoardEvents = {
    boardChanged(boardId) {
      io.to(boardRoom(boardId)).emit('board:changed', { boardId })
    },
    boardsChanged(userId) {
      io.to(`user:${userId}`).emit('boards:changed')
    },
    boardRemoved(boardId) {
      io.to(boardRoom(boardId)).emit('board:removed', { boardId })
      io.in(boardRoom(boardId)).socketsLeave(boardRoom(boardId))
    },
    memberRemoved(boardId, userId) {
      for (const socket of io.sockets.sockets.values()) {
        if (socket.data.userId === userId) {
          socket.emit('board:removed', { boardId })
          socket.leave(boardRoom(boardId))
        }
      }
    },
    sessionEnded(token) {
      io.in(`session:${token}`).disconnectSockets(true)
    },
  }

  io.use((socket, next) => {
    const found = sessions.find(socket.request.headers.cookie)
    if (!found) {
      return next(new Error('Войдите в аккаунт'))
    }
    socket.data.userId = found.id
    socket.data.sessionToken = found.token
    socket.data.expires = found.expires
    next()
  })
  io.on('connection', (socket) => {
    socket.join(`user:${socket.data.userId}`)
    socket.join(`session:${socket.data.sessionToken}`)
    const timer = setTimeout(
      () => socket.disconnect(true),
      Math.max(0, socket.data.expires - Date.now()),
    )
    timer.unref()
    socket.on('disconnect', () => clearTimeout(timer))
    socket.on('board:join', (id: unknown, ack?: (result: { ok: boolean }) => void) => {
      let ok = false
      try {
        if (!sessions.find(socket.request.headers.cookie)) {
          throw new Error('Session expired')
        }
        const boardId = z.string().uuid().parse(id)
        permissions.requireAccess(boardId, socket.data.userId)
        for (const room of socket.rooms) {
          if (room.startsWith('board:')) {
            socket.leave(room)
          }
        }
        socket.join(boardRoom(boardId))
        ok = true
      } catch {
        /* No board data is exposed to unauthorized sockets. */
      }
      if (typeof ack === 'function') {
        ack({ ok })
      }
    })
    socket.on('board:leave', (id: unknown) => {
      if (typeof id === 'string') {
        socket.leave(boardRoom(id))
      }
    })
  })
  return { io, events }
}
