export enum PRIORITY {
  LOW = 'low',
  MEDIUM = 'medium',
  HIGH = 'high',
}

export type Role = 'owner' | 'admin' | 'editor' | 'reader'
export interface User {
  id: string
  login: string
}
export interface Member extends User {
  role: Role
}
export interface Board {
  id: string
  title: string
  role: Role
  createdAt: string
}
export interface Column {
  id: string
  title: string
  position: number
}
export interface Label {
  id: string
  name: string
  color: string
}
export interface Card {
  id: string
  columnId: string
  title: string
  description: string
  assigneeId: string | null
  priority?: PRIORITY | null
  dueDate: string | null
  position: number
  labelIds: string[]
}
export interface BoardDetail extends Board {
  columns: Column[]
  cards: Card[]
  members: Member[]
  labels: Label[]
}
export const roleNames: Record<Role, string> = {
  owner: 'Владелец',
  admin: 'Администратор',
  editor: 'Редактор',
  reader: 'Читатель',
}
export const canEdit = (role: Role) => role !== 'reader'
export const canManage = (role: Role) => role === 'owner' || role === 'admin'
