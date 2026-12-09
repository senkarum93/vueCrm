import type { Board, BoardDetail } from '../../shared/types'
import { api } from './client'

export interface CreateBoardInput {
  title: string
}

export const boardsApi = {
  list: () => api<Board[]>('/boards'),
  get: (boardId: string) => api<BoardDetail>(`/boards/${boardId}`),
  create: (input: CreateBoardInput) => api<Board>('/boards', 'POST', input),
  rename: (boardId: string, title: string) => api(`/boards/${boardId}`, 'PATCH', { title }),
  remove: (boardId: string) => api(`/boards/${boardId}`, 'DELETE'),
}
