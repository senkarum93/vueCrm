import { describe, expect, it } from 'vitest'

import type { Card } from '../../shared/types'
import { getCardDropPosition } from '../../src/lib/cardOrder'

function column(ids: string[], columnId = 'target'): Card[] {
  return ids.map((id, position) => ({
    id,
    columnId,
    title: id,
    description: '',
    assigneeId: null,
    dueDate: null,
    labelIds: [],
    position,
  }))
}

describe('Card drops with hidden cards', () => {
  it.each([
    {
      name: 'moves up before the first visible card, keeping the hidden prefix',
      full: ['h1', 'A', 'h2', 'B', 'h3', 'C', 'h4'],
      visible: ['A', 'B', 'C'],
      moving: 'C',
      index: 0,
      expected: ['h1', 'C', 'A', 'h2', 'B', 'h3', 'h4'],
    },
    {
      name: 'moves up into a visible gap, just before the next visible card',
      full: ['h1', 'A', 'h2', 'B', 'h3', 'C', 'h4'],
      visible: ['A', 'B', 'C'],
      moving: 'C',
      index: 1,
      expected: ['h1', 'A', 'h2', 'C', 'B', 'h3', 'h4'],
    },
    {
      name: 'moves down into a visible gap without counting the moved card twice',
      full: ['h1', 'A', 'h2', 'B', 'h3', 'C', 'h4'],
      visible: ['A', 'B', 'C'],
      moving: 'A',
      index: 1,
      expected: ['h1', 'h2', 'B', 'h3', 'A', 'C', 'h4'],
    },
    {
      name: 'moves to the visible end before the hidden tail',
      full: ['h1', 'A', 'h2', 'B', 'h3', 'C', 'h4'],
      visible: ['A', 'B', 'C'],
      moving: 'A',
      index: 2,
      expected: ['h1', 'h2', 'B', 'h3', 'C', 'A', 'h4'],
    },
    {
      name: 'inserts a card from another column before the first visible card',
      full: ['h1', 'A', 'h2', 'B', 'h3'],
      visible: ['A', 'B', 'X'],
      moving: 'X',
      index: 0,
      expected: ['h1', 'X', 'A', 'h2', 'B', 'h3'],
    },
    {
      name: 'inserts a card from another column between visible cards',
      full: ['h1', 'A', 'h2', 'B', 'h3'],
      visible: ['A', 'B', 'X'],
      moving: 'X',
      index: 1,
      expected: ['h1', 'A', 'h2', 'X', 'B', 'h3'],
    },
    {
      name: 'inserts a card from another column at the visible end',
      full: ['h1', 'A', 'h2', 'B', 'h3'],
      visible: ['A', 'B', 'X'],
      moving: 'X',
      index: 2,
      expected: ['h1', 'A', 'h2', 'B', 'X', 'h3'],
    },
    {
      name: 'appends when all destination cards are hidden',
      full: ['h1', 'h2'],
      visible: ['X'],
      moving: 'X',
      index: 0,
      expected: ['h1', 'h2', 'X'],
    },
    {
      name: 'inserts into an empty column',
      full: [],
      visible: ['X'],
      moving: 'X',
      index: 0,
      expected: ['X'],
    },
    {
      name: 'preserves ordinary unfiltered downward moves',
      full: ['A', 'B', 'C'],
      visible: ['A', 'B', 'C'],
      moving: 'A',
      index: 2,
      expected: ['B', 'C', 'A'],
    },
    {
      name: 'preserves ordinary unfiltered upward moves',
      full: ['A', 'B', 'C'],
      visible: ['A', 'B', 'C'],
      moving: 'C',
      index: 0,
      expected: ['C', 'A', 'B'],
    },
  ])('$name', ({ full, visible, moving, index, expected }) => {
    // Interleaving other columns and reversing input ensures positions determine the order.
    const cards = [...column(full), ...column(['X', 'other'], 'source')].reverse()
    const snapshot = structuredClone(cards)
    const position = getCardDropPosition(
      cards,
      cards.filter((card) => visible.includes(card.id)),
      moving,
      'target',
      index,
    )
    const result = full.filter((id) => id !== moving)
    result.splice(position, 0, moving)
    expect(result).toEqual(expected)
    expect(result.filter((id) => id.startsWith('h'))).toEqual(
      full.filter((id) => id.startsWith('h')),
    )
    expect(cards).toEqual(snapshot)
  })
})
