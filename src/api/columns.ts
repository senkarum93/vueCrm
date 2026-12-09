import { api } from '@/api/client'

export const columnsApi = {
  create: (boardId: string, title: string) =>
    api<{ id: string }>(`/boards/${boardId}/columns`, 'POST', { title }),
  rename: (boardId: string, columnId: string, title: string) =>
    api(`/boards/${boardId}/columns/${columnId}`, 'PATCH', { title }),
  reorder: (boardId: string, ids: string[]) =>
    api(`/boards/${boardId}/columns/order`, 'PUT', { ids }),
  remove: (boardId: string, columnId: string, targetColumnId?: string) =>
    api(`/boards/${boardId}/columns/${columnId}`, 'DELETE', { targetColumnId }),
}
