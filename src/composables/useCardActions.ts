import {
  cardsApi,
  type CreateCardInput,
  type MoveCardInput,
  type UpdateCardInput,
} from '@/api/cards'
import { useBoardMutation } from '@/composables/useBoardMutation'

export function useCardActions(boardId: string) {
  const { run, busy } = useBoardMutation(boardId)
  return {
    busy,
    createCard: (input: CreateCardInput) => run(() => cardsApi.create(boardId, input)),
    updateCard: (cardId: string, input: UpdateCardInput) =>
      run(() => cardsApi.update(boardId, cardId, input)),
    moveCard: (cardId: string, input: MoveCardInput) =>
      run(() => cardsApi.move(boardId, cardId, input)),
    deleteCard: (cardId: string) => run(() => cardsApi.remove(boardId, cardId)),
  }
}
