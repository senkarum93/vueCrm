import { PRIORITY } from '../../shared/types'

export const priorityNames: Record<PRIORITY, string> = {
  [PRIORITY.LOW]: 'Низкий',
  [PRIORITY.MEDIUM]: 'Средний',
  [PRIORITY.HIGH]: 'Высокий',
}
