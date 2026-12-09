import { randomUUID } from 'node:crypto'

import { z } from 'zod'

import { titleSchema } from '../../shared/schemas.js'
import type { Board, BoardDetail, Card, Column, Label, Member } from '../../shared/types.js'
import type { BoardServiceContext } from '../types.js'

const boardInput = z.object({ title: titleSchema })

export function createBoardService({ db, permissions, events }: BoardServiceContext) {
  function memberIds(boardId: string) {
    return (
      db.prepare('SELECT user_id AS id FROM members WHERE board_id = ?').all(boardId) as {
        id: string
      }[]
    ).map((member) => member.id)
  }

  function list(userId: string): Board[] {
    return db
      .prepare(
        `SELECT b.id, b.title, b.created_at AS createdAt, m.role FROM boards b
      JOIN members m ON m.board_id = b.id WHERE m.user_id = ? ORDER BY b.created_at DESC, b.id`,
      )
      .all(userId) as Board[]
  }

  function create(userId: string, input: unknown): Board {
    const { title } = boardInput.parse(input)
    const id = randomUUID()
    const createdAt = new Date().toISOString()
    db.transaction(() => {
      db.prepare('INSERT INTO boards VALUES (?, ?, ?)').run(id, title, createdAt)
      db.prepare('INSERT INTO members VALUES (?, ?, ?)').run(id, userId, 'owner')
      const defaults = ['Новые', 'В работе', 'Готово']
      defaults.forEach((name, position) =>
        db.prepare('INSERT INTO columns VALUES (?, ?, ?, ?)').run(randomUUID(), id, name, position),
      )
    })()
    events.boardsChanged(userId)
    return { id, title, createdAt, role: 'owner' }
  }

  function get(boardId: string, userId: string): BoardDetail {
    const role = permissions.requireAccess(boardId, userId)
    const board = db
      .prepare('SELECT id, title, created_at AS createdAt FROM boards WHERE id = ?')
      .get(boardId) as Omit<Board, 'role'>
    const cards = db
      .prepare(
        `SELECT c.id, c.column_id AS columnId, c.title, c.description,
      c.assignee_id AS assigneeId, c.priority, c.due_date AS dueDate, c.position FROM cards c
      JOIN columns col ON col.id = c.column_id WHERE col.board_id = ? ORDER BY c.position, c.id`,
      )
      .all(boardId) as Omit<Card, 'labelIds'>[]
    const links = db
      .prepare(
        `SELECT cl.card_id AS cardId, cl.label_id AS labelId FROM card_labels cl
      JOIN labels l ON l.id = cl.label_id WHERE l.board_id = ?`,
      )
      .all(boardId) as { cardId: string; labelId: string }[]
    return {
      ...board,
      role,
      columns: db
        .prepare('SELECT id, title, position FROM columns WHERE board_id = ? ORDER BY position, id')
        .all(boardId) as Column[],
      cards: cards.map((card) => ({
        ...card,
        labelIds: links.filter((link) => link.cardId === card.id).map((link) => link.labelId),
      })),
      members: db
        .prepare(
          `SELECT u.id, u.login, m.role FROM members m JOIN users u ON u.id = m.user_id
        WHERE m.board_id = ? ORDER BY u.login`,
        )
        .all(boardId) as Member[],
      labels: db
        .prepare('SELECT id, name, color FROM labels WHERE board_id = ? ORDER BY name')
        .all(boardId) as Label[],
    }
  }

  function rename(boardId: string, userId: string, input: unknown) {
    permissions.requireAccess(boardId, userId, 'manage')
    const { title } = boardInput.parse(input)
    db.prepare('UPDATE boards SET title = ? WHERE id = ?').run(title, boardId)
    events.boardChanged(boardId)
    memberIds(boardId).forEach((id) => events.boardsChanged(id))
  }

  function remove(boardId: string, userId: string) {
    permissions.requireAccess(boardId, userId, 'owner')
    const affectedUsers = memberIds(boardId)
    db.prepare('DELETE FROM boards WHERE id = ?').run(boardId)
    events.boardRemoved(boardId)
    affectedUsers.forEach((id) => events.boardsChanged(id))
  }

  return { list, create, get, rename, remove }
}

export type BoardService = ReturnType<typeof createBoardService>
