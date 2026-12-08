import { expect, type Locator, test } from '@playwright/test'

import type { BoardDetail } from '../../shared/types'

async function drag(card: Locator, target: Locator, edge: 'before' | 'after') {
  await target.hover()
  const box = (await target.boundingBox())!
  await card.dragTo(target, {
    targetPosition: { x: box.width / 2, y: edge === 'before' ? 4 : box.height - 4 },
  })
}

for (const mode of ['search', 'combined filters'] as const) {
  test(`dragging with ${mode} preserves hidden order within and between columns`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 1000 })
    const user = await (
      await page.request.post('/api/auth/register', {
        data: {
          login: `drag_${mode === 'search' ? 'q' : 'all'}_${Date.now().toString(36)}`,
          password: 'password123',
        },
      })
    ).json()
    const board = await (
      await page.request.post('/api/boards', { data: { title: 'Порядок при фильтрации' } })
    ).json()
    const path = `/api/boards/${board.id}`
    const detail: BoardDetail = await (await page.request.get(path)).json()
    const label = await (
      await page.request.post(`${path}/labels`, { data: { name: 'Видимые', color: 'sage' } })
    ).json()
    const initial = [
      ['hS0', 'A', 'hS1', 'B', 'hS2', 'C', 'hS3'],
      ['hT0', 'D', 'hT1', 'E', 'hT2'],
      ['hU0', 'hU1'],
    ]
    const title = (id: string) => `${id.startsWith('h') ? 'Скрытая' : 'Показать'} ${id}`
    for (const [index, ids] of initial.entries()) {
      for (const id of ids) {
        const visible = !id.startsWith('h')
        const response = await page.request.post(`${path}/cards`, {
          data: {
            title: title(id),
            columnId: detail.columns[index].id,
            assigneeId: visible ? user.id : null,
            labelIds: visible ? [label.id] : [],
            dueDate: visible ? null : '2030-01-01',
          },
        })
        expect(response.status()).toBe(201)
      }
    }
    const query =
      mode === 'search' ? 'q=Показать' : `assignee=${user.id}&label=${label.id}&due=none`
    await page.goto(`/boards/${board.id}?${query}`)
    const card = (id: string) =>
      page.getByRole('button', { name: `Открыть карточку: ${title(id)}`, exact: true })
    const region = (index: number) =>
      page.getByRole('region', { name: detail.columns[index].title, exact: true })
    const expectOrder = async (expected: string[][]) => {
      await expect
        .poll(async () => {
          const current: BoardDetail = await (await page.request.get(path)).json()
          return detail.columns.map((column) =>
            current.cards
              .filter((item) => item.columnId === column.id)
              .sort((a, b) => a.position - b.position)
              .map((item) => item.title),
          )
        })
        .toEqual(expected.map((ids) => ids.map(title)))
      for (const [index, ids] of expected.entries()) {
        await expect(region(index).locator('.card-tile h3')).toHaveText(
          ids.filter((id) => !id.startsWith('h')).map(title),
        )
      }
    }
    await expectOrder(initial)
    await drag(card('C'), card('B'), 'before')
    const reordered = [['hS0', 'A', 'hS1', 'C', 'B', 'hS2', 'hS3'], initial[1], initial[2]]
    await expectOrder(reordered)

    await drag(card('A'), card('B'), 'after')
    reordered[0] = ['hS0', 'hS1', 'C', 'B', 'A', 'hS2', 'hS3']
    await expectOrder(reordered)

    await drag(card('C'), card('E'), 'before')
    reordered[0] = ['hS0', 'hS1', 'B', 'A', 'hS2', 'hS3']
    reordered[1] = ['hT0', 'D', 'hT1', 'C', 'E', 'hT2']
    await expectOrder(reordered)

    await drag(card('B'), card('E'), 'after')
    reordered[0] = ['hS0', 'hS1', 'A', 'hS2', 'hS3']
    reordered[1] = ['hT0', 'D', 'hT1', 'C', 'E', 'B', 'hT2']
    await expectOrder(reordered)

    // A column with hidden cards but no matches is a valid drop target.
    await drag(card('A'), region(2).locator('.card-list'), 'before')
    reordered[0] = ['hS0', 'hS1', 'hS2', 'hS3']
    reordered[2] = ['hU0', 'hU1', 'A']
    await expectOrder(reordered)

    await page.reload()
    await expectOrder(reordered)
    await page.getByRole('button', { name: 'Сбросить', exact: true }).click()
    for (const [index, ids] of reordered.entries()) {
      await expect(region(index).locator('.card-tile h3')).toHaveText(ids.map(title))
    }
  })
}
