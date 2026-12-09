import { boardsApi } from '@/api/boards'
import { columnsApi } from '@/api/columns'
import { type CreateLabelInput, labelsApi } from '@/api/labels'
import { type AssignableRole, membersApi } from '@/api/members'
import { useBoardMutation } from '@/composables/useBoardMutation'

export function useBoardActions(boardId: string) {
  const { run, busy } = useBoardMutation(boardId)
  return {
    busy,
    renameBoard: (title: string) => run(() => boardsApi.rename(boardId, title)),
    deleteBoard: () => run(() => boardsApi.remove(boardId)),
    createColumn: (title: string) => run(() => columnsApi.create(boardId, title)),
    renameColumn: (columnId: string, title: string) =>
      run(() => columnsApi.rename(boardId, columnId, title)),
    reorderColumns: (ids: string[]) => run(() => columnsApi.reorder(boardId, ids)),
    deleteColumn: (columnId: string, targetColumnId?: string) =>
      run(() => columnsApi.remove(boardId, columnId, targetColumnId)),
    createLabel: (input: CreateLabelInput) => run(() => labelsApi.create(boardId, input)),
    deleteLabel: (labelId: string) => run(() => labelsApi.remove(boardId, labelId)),
    setMemberRole: (userId: string, role: AssignableRole) =>
      run(() => membersApi.setRole(boardId, userId, role)),
    removeMember: (userId: string) => run(() => membersApi.remove(boardId, userId)),
  }
}
