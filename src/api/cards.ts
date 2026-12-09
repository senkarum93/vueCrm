import type { z } from 'zod'

import type { cardPatchSchema, cardSchema } from '../../shared/schemas'
import { api } from './client'

export type CreateCardInput = z.input<typeof cardSchema> & { columnId: string }
export type UpdateCardInput = z.input<typeof cardPatchSchema>
export interface MoveCardInput {
  columnId: string
  position: number
}

export const cardsApi = {
  create: (boardId: string, input: CreateCardInput) =>
    api<{ id: string }>(`/boards/${boardId}/cards`, 'POST', input),
  update: (boardId: string, cardId: string, input: UpdateCardInput) =>
    api(`/boards/${boardId}/cards/${cardId}`, 'PATCH', input),
  move: (boardId: string, cardId: string, input: MoveCardInput) =>
    api(`/boards/${boardId}/cards/${cardId}/move`, 'POST', input),
  remove: (boardId: string, cardId: string) => api(`/boards/${boardId}/cards/${cardId}`, 'DELETE'),
}
