import { api } from './client'

export interface CreateLabelInput {
  name: string
  color: string
}

export const labelsApi = {
  create: (boardId: string, input: CreateLabelInput) =>
    api<{ id: string }>(`/boards/${boardId}/labels`, 'POST', input),
  remove: (boardId: string, labelId: string) =>
    api(`/boards/${boardId}/labels/${labelId}`, 'DELETE'),
}
