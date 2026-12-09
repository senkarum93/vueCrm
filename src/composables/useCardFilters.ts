import type { Card } from '../../shared/types'

export interface CardFilters {
  q: string
  assignee: string
  label: string
  due: string
}
export function filterCards(
  cards: Card[],
  filters: CardFilters,
  today = new Date().toLocaleDateString('en-CA'),
) {
  return cards.filter((card) => {
    if (
      filters.q &&
      !card.title.toLocaleLowerCase().includes(filters.q.trim().toLocaleLowerCase())
    ) {
      return false
    }
    if (filters.assignee === 'none' && card.assigneeId !== null) {
      return false
    }
    if (filters.assignee && filters.assignee !== 'none' && card.assigneeId !== filters.assignee) {
      return false
    }
    if (filters.label && !card.labelIds.includes(filters.label)) {
      return false
    }
    if (filters.due === 'overdue' && (!card.dueDate || card.dueDate >= today)) {
      return false
    }
    if (filters.due === 'today' && card.dueDate !== today) {
      return false
    }
    if (filters.due === 'none' && card.dueDate !== null) {
      return false
    }
    return true
  })
}
