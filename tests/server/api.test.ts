import { once } from 'node:events'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { io as connect, type Socket } from 'socket.io-client'
import request from 'supertest'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { createApp } from '../../server/app'
import type { BoardDetail, Role } from '../../shared/types'

let runtime: ReturnType<typeof createApp>
const sockets: Socket[] = []
function socketEvent(socket: Socket, event: string) {
  return new Promise<unknown[]>((resolve) =>
    socket.once(event, (...args: unknown[]) => resolve(args)),
  )
}
beforeEach(() => {
  runtime = createApp({ dbPath: ':memory:', authLimit: 1000 })
})
afterEach(async () => {
  sockets.splice(0).forEach((s) => s.disconnect())
  await runtime.close()
})

async function register(login: string) {
  const response = await request(runtime.app)
    .post('/api/auth/register')
    .send({ login, password: 'password123' })
    .expect(201)
  const cookie = (response.headers['set-cookie'] as unknown as string[])[0].split(';')[0]
  return { id: response.body.id as string, cookie }
}
function api(cookie: string) {
  return {
    get: (path: string) => request(runtime.app).get(`/api${path}`).set('Cookie', cookie),
    post: (path: string, body = {}) =>
      request(runtime.app).post(`/api${path}`).set('Cookie', cookie).send(body),
    patch: (path: string, body = {}) =>
      request(runtime.app).patch(`/api${path}`).set('Cookie', cookie).send(body),
    put: (path: string, body = {}) =>
      request(runtime.app).put(`/api${path}`).set('Cookie', cookie).send(body),
    delete: (path: string, body = {}) =>
      request(runtime.app).delete(`/api${path}`).set('Cookie', cookie).send(body),
  }
}
async function fixture() {
  const owner = await register('owner')
  const client = api(owner.cookie)
  const { body: created } = await client.post('/boards', { title: 'Команда' }).expect(201)
  const path = `/boards/${created.id}`
  const { body } = await client.get(path).expect(200)
  return { owner, client, path, board: body as BoardDetail }
}

describe('Sessions and validation', () => {
  it('stores hashed passwords, sets HttpOnly cookies, persists login and invalidates logout', async () => {
    const account = await register('alex')
    const row = runtime.db.prepare('SELECT password FROM users WHERE id = ?').get(account.id) as {
      password: string
    }
    expect(row.password).not.toContain('password123')
    await api(account.cookie).get('/auth/me').expect(200)
    await request(runtime.app)
      .post('/api/auth/login')
      .send({ login: 'alex', password: 'wrong-password' })
      .expect(401)
    const login = await request(runtime.app)
      .post('/api/auth/login')
      .send({ login: 'ALEX', password: 'password123' })
      .expect(200)
    expect(login.headers['set-cookie'][0]).toContain('HttpOnly')
    expect(login.headers['set-cookie'][0]).toContain('SameSite=Strict')
    await api(account.cookie).post('/auth/logout').expect(204)
    await api(account.cookie).get('/auth/me').expect(401)
    await request(runtime.app)
      .post('/api/auth/register')
      .send({ login: 'alex', password: 'password123' })
      .expect(409)
    await request(runtime.app)
      .post('/api/auth/register')
      .send({ login: '', password: 'x' })
      .expect(400)
  })
  it('rejects expired sessions and cross-origin writes', async () => {
    const { cookie } = await register('alex')
    await request(runtime.app)
      .post('/api/boards')
      .set('Cookie', cookie)
      .set('Origin', 'https://evil.example')
      .send({ title: 'Bad' })
      .expect(403)
    runtime.db.prepare('UPDATE sessions SET expires = 0').run()
    await api(cookie).get('/boards').expect(401)
  })
})

describe('Boards, columns and cards', () => {
  it('creates, updates and clears optional card priorities', async () => {
    const { client, path, board } = await fixture()
    const created = await client
      .post(`${path}/cards`, { title: 'Priority', columnId: board.columns[0].id, priority: 'low' })
      .expect(201)
    const card = async () =>
      ((await client.get(path).expect(200)).body as BoardDetail).cards.find(
        (item) => item.id === created.body.id,
      )!
    expect((await card()).priority).toBe('low')
    await client.patch(`${path}/cards/${created.body.id}`, { priority: 'high' }).expect(204)
    expect(await card()).toMatchObject({ title: 'Priority', dueDate: null, priority: 'high' })
    await client.patch(`${path}/cards/${created.body.id}`, { priority: null }).expect(204)
    expect((await card()).priority).toBeNull()
    const unassigned = await client
      .post(`${path}/cards`, { title: 'No priority', columnId: board.columns[0].id })
      .expect(201)
    const detail = (await client.get(path).expect(200)).body as BoardDetail
    expect(detail.cards.find((item) => item.id === unassigned.body.id)?.priority).toBeNull()
  })

  it('persists board rename, sorts columns, rejects stale permutations and invalid dates', async () => {
    const { client, path, board } = await fixture()
    await client.patch(path, { title: 'Новое название' }).expect(204)
    const ids = board.columns.map((c) => c.id).reverse()
    await client.put(`${path}/columns/order`, { ids }).expect(204)
    await client.put(`${path}/columns/order`, { ids: [ids[0], ids[0]] }).expect(409)
    const { body } = await client.get(path)
    expect(body.title).toBe('Новое название')
    expect(body.columns.map((c: { id: string }) => c.id)).toEqual(ids)
    await client
      .post(`${path}/cards`, { title: 'Bad', columnId: ids[0], dueDate: '2026-02-30' })
      .expect(400)
  })
  it('atomically moves, reorders and transfers cards before deleting a column', async () => {
    const { client, path, board } = await fixture()
    const [source, target] = board.columns
    const one = (
      await client.post(`${path}/cards`, { title: 'One', columnId: source.id }).expect(201)
    ).body.id
    const two = (
      await client.post(`${path}/cards`, { title: 'Two', columnId: source.id }).expect(201)
    ).body.id
    await client.post(`${path}/cards/${two}/move`, { columnId: source.id, position: 0 }).expect(204)
    let detail = (await client.get(path)).body as BoardDetail
    expect(detail.cards.filter((c) => c.columnId === source.id).map((c) => c.id)).toEqual([
      two,
      one,
    ])
    await client.delete(`${path}/columns/${source.id}`).expect(400)
    await client.post(`${path}/cards/${one}/move`, { columnId: target.id, position: 0 }).expect(204)
    await client.delete(`${path}/columns/${source.id}`, { targetColumnId: target.id }).expect(204)
    detail = (await client.get(path)).body
    expect(detail.cards.filter((c) => c.columnId === target.id).map((c) => c.id)).toEqual([
      one,
      two,
    ])
    expect(detail.cards.filter((c) => c.columnId === target.id).map((c) => c.position)).toEqual([
      0, 1,
    ])
    expect(detail.columns.some((c) => c.id === source.id)).toBe(false)
  })
  it('prevents moving, assigning and labeling across board boundaries', async () => {
    const { client, path, board } = await fixture()
    const other = (await client.post('/boards', { title: 'Другая' })).body.id
    const second = (await client.get(`/boards/${other}`)).body as BoardDetail
    const stranger = await register('stranger')
    const card = (
      await client.post(`${path}/cards`, { title: 'Card', columnId: board.columns[0].id })
    ).body.id
    await client
      .post(`${path}/cards/${card}/move`, { columnId: second.columns[0].id, position: 0 })
      .expect(404)
    await client
      .post(`${path}/cards`, { title: 'Card', columnId: second.columns[0].id })
      .expect(404)
    await client.patch(`${path}/cards/${card}`, { assigneeId: stranger.id }).expect(400)
    const label = (await client.post(`/boards/${other}/labels`, { name: 'Чужая', color: 'sage' }))
      .body.id
    await client.patch(`${path}/cards/${card}`, { labelIds: [label] }).expect(400)
    await client
      .delete(`${path}/columns/${board.columns[0].id}`, { targetColumnId: second.columns[0].id })
      .expect(404)
    expect(((await client.get(path)).body as BoardDetail).cards).toHaveLength(1)
  })
  it('preserves independent field changes, cleans label links and survives database reopening', async () => {
    const directory = mkdtempSync(join(tmpdir(), 'vue-crm-'))
    await runtime.close()
    runtime = createApp({ dbPath: join(directory, 'test.sqlite') })
    try {
      const { client, path, board, owner } = await fixture()
      const label = (await client.post(`${path}/labels`, { name: 'Важно', color: 'rose' })).body.id
      const cardId = (
        await client.post(`${path}/cards`, {
          title: 'Card',
          columnId: board.columns[0].id,
          labelIds: [label],
        })
      ).body.id
      await client.patch(`${path}/cards/${cardId}`, { description: 'Details' }).expect(204)
      await client.patch(`${path}/cards/${cardId}`, { title: 'Updated' }).expect(204)
      await client.delete(`${path}/labels/${label}`).expect(204)
      await runtime.close()
      runtime = createApp({ dbPath: join(directory, 'test.sqlite') })
      const detail = (await api(owner.cookie).get(path).expect(200)).body as BoardDetail
      expect(detail.cards[0]).toMatchObject({
        title: 'Updated',
        description: 'Details',
        labelIds: [],
      })
      await api(owner.cookie).delete(path).expect(204)
      expect(runtime.db.prepare('SELECT * FROM cards').all()).toHaveLength(0)
    } finally {
      rmSync(directory, { recursive: true, force: true })
    }
  })
})

describe('Permissions', () => {
  it.each(['admin', 'editor', 'reader'] as Role[])(
    'enforces the complete %s role boundary',
    async (currentRole) => {
      const { client, path, board } = await fixture()
      const participant = await register('participant')
      const outsider = await register('outsider')
      await client.put(`${path}/members`, { userId: participant.id, role: currentRole }).expect(204)
      const participantApi = api(participant.cookie)
      await participantApi.get(path).expect(200)
      await api(outsider.cookie).get(path).expect(404)
      await api(outsider.cookie)
        .post(`${path}/cards`, { title: 'No', columnId: board.columns[0].id })
        .expect(404)
      const edit = currentRole !== 'reader'
      const manage = currentRole === 'admin'
      const ownerCard = (
        await client.post(`${path}/cards`, { title: 'Task', columnId: board.columns[0].id })
      ).body.id
      await participantApi
        .post(`${path}/cards`, { title: 'New', columnId: board.columns[0].id })
        .expect(edit ? 201 : 403)
      await participantApi
        .patch(`${path}/cards/${ownerCard}`, { description: 'Changed' })
        .expect(edit ? 204 : 403)
      await participantApi
        .post(`${path}/cards/${ownerCard}/move`, { columnId: board.columns[1].id, position: 0 })
        .expect(edit ? 204 : 403)
      await participantApi.delete(`${path}/cards/${ownerCard}`).expect(edit ? 204 : 403)
      await participantApi.post(`${path}/columns`, { title: 'Extra' }).expect(manage ? 201 : 403)
      await participantApi
        .patch(`${path}/columns/${board.columns[0].id}`, { title: 'Changed' })
        .expect(manage ? 204 : 403)
      await participantApi
        .put(`${path}/columns/order`, { ids: board.columns.map((c) => c.id) })
        .expect(manage ? 409 : 403)
      await participantApi
        .post(`${path}/labels`, { name: 'Label', color: 'sage' })
        .expect(manage ? 201 : 403)
      await participantApi.patch(path, { title: 'Renamed' }).expect(manage ? 204 : 403)
      await participantApi
        .put(`${path}/members`, { userId: outsider.id, role: 'editor' })
        .expect(manage ? 204 : 403)
      await participantApi.delete(path).expect(403)
    },
  )
  it('protects owner/admin memberships and clears assignments on demotion and removal', async () => {
    const { client, path, board, owner } = await fixture()
    const admin = await register('admin')
    const secondAdmin = await register('admin2')
    const editor = await register('editor')
    for (const account of [admin, secondAdmin]) {
      await client.put(`${path}/members`, { userId: account.id, role: 'admin' }).expect(204)
    }
    await client.put(`${path}/members`, { userId: editor.id, role: 'editor' }).expect(204)
    const adminApi = api(admin.cookie)
    for (const account of [owner, admin, secondAdmin]) {
      await adminApi.put(`${path}/members`, { userId: account.id, role: 'reader' }).expect(403)
      await adminApi.delete(`${path}/members/${account.id}`).expect(403)
    }
    await adminApi.put(`${path}/members`, { userId: editor.id, role: 'admin' }).expect(403)
    const cardId = (
      await client.post(`${path}/cards`, {
        title: 'Task',
        columnId: board.columns[0].id,
        assigneeId: editor.id,
      })
    ).body.id
    await adminApi.put(`${path}/members`, { userId: editor.id, role: 'reader' }).expect(204)
    expect(((await client.get(path)).body as BoardDetail).cards[0].assigneeId).toBeNull()
    await client.put(`${path}/members`, { userId: editor.id, role: 'editor' }).expect(204)
    await client.patch(`${path}/cards/${cardId}`, { assigneeId: editor.id }).expect(204)
    await adminApi.delete(`${path}/members/${editor.id}`).expect(204)
    expect(((await client.get(path)).body as BoardDetail).cards[0].assigneeId).toBeNull()
    await api(editor.cookie).get(path).expect(404)
    await client.delete(`${path}/members/${owner.id}`).expect(403)
  })
})

describe('Realtime access', () => {
  async function socket(cookie: string) {
    if (!runtime.http.listening) {
      runtime.http.listen(0, '127.0.0.1')
    }
    if (!runtime.http.listening) {
      await once(runtime.http, 'listening')
    }
    const port = (runtime.http.address() as { port: number }).port
    const connection = connect(`http://127.0.0.1:${port}`, {
      extraHeaders: { Cookie: cookie },
      transports: ['websocket'],
      forceNew: true,
    })
    sockets.push(connection)
    await socketEvent(connection, 'connect')
    return connection
  }
  async function enter(connection: Socket, boardId: string) {
    return new Promise<{ ok: boolean }>((resolve) =>
      connection.emit('board:join', boardId, resolve),
    )
  }
  it('broadcasts to members, denies unauthorized joins, revokes sockets immediately and rejects rejoin', async () => {
    const { client, path, board } = await fixture()
    const editor = await register('editor')
    const outsider = await register('outsider')
    await client.put(`${path}/members`, { userId: editor.id, role: 'editor' })
    const memberSocket = await socket(editor.cookie)
    const outsiderSocket = await socket(outsider.cookie)
    expect(await enter(memberSocket, board.id)).toEqual({ ok: true })
    expect(await enter(outsiderSocket, board.id)).toEqual({ ok: false })
    const update = socketEvent(memberSocket, 'board:changed')
    await client.post(`${path}/cards`, { title: 'Live', columnId: board.columns[0].id }).expect(201)
    expect((await update)[0]).toEqual({ boardId: board.id })
    const revoked = socketEvent(memberSocket, 'board:removed')
    await client.delete(`${path}/members/${editor.id}`).expect(204)
    expect((await revoked)[0]).toEqual({ boardId: board.id })
    expect(await enter(memberSocket, board.id)).toEqual({ ok: false })
    const serverSocket = [...runtime.io.sockets.sockets.values()].find(
      (s) => s.data.userId === editor.id,
    )!
    expect(serverSocket.rooms.has(`board:${board.id}`)).toBe(false)
    await api(editor.cookie)
      .post(`${path}/cards`, { title: 'No', columnId: board.columns[0].id })
      .expect(404)
  })
  it('disconnects the corresponding session on logout and allows refreshing after reconnect', async () => {
    const { client, path, board, owner } = await fixture()
    const connection = await socket(owner.cookie)
    expect(await enter(connection, board.id)).toEqual({ ok: true })
    connection.disconnect()
    await client.post(`${path}/cards`, { title: 'While offline', columnId: board.columns[0].id })
    connection.connect()
    await socketEvent(connection, 'connect')
    expect(await enter(connection, board.id)).toEqual({ ok: true })
    expect(((await client.get(path)).body as BoardDetail).cards[0].title).toBe('While offline')
    const disconnected = socketEvent(connection, 'disconnect')
    await client.post('/auth/logout').expect(204)
    await disconnected
    expect(connection.connected).toBe(false)
  })
})
