import type { Card } from '../../shared/types'

/** Translate a drop in a filtered list into a position in the full destination column. */
export function getCardDropPosition(
  cards: Card[],
  visibleCards: Card[],
  cardId: string,
  columnId: string,
  visibleIndex: number,
) {
  // The API inserts into the destination after removing the moved card.
  const destination = cards
    .filter((card) => card.columnId === columnId && card.id !== cardId)
    .sort((a, b) => a.position - b.position)
  const visibleIds = new Set(visibleCards.map((card) => card.id))
  const visible = destination.filter((card) => visibleIds.has(card.id))
  const next = visible[visibleIndex]
  if (next) {
    return destination.findIndex((card) => card.id === next.id)
  }

  // At the visible end, insert after the last visible card and before any hidden tail.
  const previous = visible.at(-1)
  if (previous) {
    return destination.findIndex((card) => card.id === previous.id) + 1
  }

  // With no visible neighbours, append without rearranging the hidden cards.
  return destination.length
}
