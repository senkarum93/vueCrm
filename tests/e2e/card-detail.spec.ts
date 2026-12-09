import { expect, type Page, test } from '@playwright/test'

import type { BoardDetail } from '../../shared/types'

async function fixture(page: Page) {
  const login = `detail_${Date.now().toString(36)}`
  const user = await (
    await page.request.post('/api/auth/register', { data: { login, password: 'password123' } })
  ).json()
  const board = await (
    await page.request.post('/api/boards', { data: { title: 'Клиентский портал' } })
  ).json()
  const path = `/api/boards/${board.id}`
  const detail: BoardDetail = await (await page.request.get(path)).json()
  const label = await (
    await page.request.post(`${path}/labels`, { data: { name: 'Релиз', color: 'sage' } })
  ).json()
  const created = await (
    await page.request.post(`${path}/cards`, {
      data: {
        title: 'Согласовать сценарии регистрации',
        description: 'Проверить вход по логину.\nОбсудить восстановление доступа.',
        columnId: detail.columns[0].id,
        priority: 'low',
      },
    })
  ).json()
  return {
    path,
    detail,
    user,
    label,
    cardId: created.id as string,
    read: async () =>
      ((await (await page.request.get(path)).json()) as BoardDetail).cards.find(
        (card) => card.id === created.id,
      )!,
  }
}
async function openCard(page: Page) {
  await page
    .getByRole('button', {
      name: 'Открыть карточку: Согласовать сценарии регистрации',
      exact: true,
    })
    .click()
  await expect(page.getByRole('dialog')).toBeVisible()
}
async function choose(page: Page, field: string, label: string) {
  await page.getByRole('dialog').getByRole('combobox', { name: field, exact: true }).click()
  await page.getByRole('option', { name: label, exact: true }).click()
  await expect(
    page.getByRole('dialog').getByRole('combobox', { name: field, exact: true }),
  ).toContainText(label)
  await expect(
    page.getByRole('status').filter({ hasText: /Сохранено|Карточка перемещена/ }),
  ).toBeVisible()
}

test('card details edit each field, persist, delete, and reuse the dropdown in creation', async ({
  page,
}) => {
  const { path, detail, user, read, cardId } = await fixture(page)
  const patches: Record<string, unknown>[] = []
  page.on('request', (request) => {
    if (request.method() === 'PATCH' && request.url().endsWith(`/cards/${cardId}`)) {
      patches.push(request.postDataJSON())
    }
  })
  await page.goto(path.replace('/api', ''))
  await openCard(page)
  const dialog = page.getByRole('dialog')
  await expect(dialog.getByRole('textbox')).toHaveCount(0)
  await expect(dialog.getByText('Проверить вход по логину.', { exact: false })).toBeVisible()
  await dialog.getByRole('button', { name: 'Редактировать: Название', exact: true }).click()
  await dialog.getByRole('textbox', { name: 'Название', exact: true }).fill(' ')
  await dialog.getByRole('button', { name: 'Сохранить', exact: true }).click()
  await expect(dialog.getByText('Введите название', { exact: true })).toBeVisible()
  await dialog.getByRole('textbox', { name: 'Название', exact: true }).fill('Регистрация готова')
  await dialog.getByRole('textbox', { name: 'Название', exact: true }).press('Enter')
  await expect(
    dialog.getByRole('heading', { name: 'Регистрация готова', exact: true }),
  ).toBeVisible()

  await dialog.getByRole('button', { name: 'Редактировать: Описание', exact: true }).click()
  await dialog.getByRole('textbox', { name: 'Описание', exact: true }).fill('Черновик для отмены')
  await dialog.getByRole('textbox', { name: 'Описание', exact: true }).press('Escape')
  await expect(dialog).toBeVisible()
  await expect(dialog.getByText('Черновик для отмены', { exact: true })).toHaveCount(0)
  await dialog.getByRole('button', { name: 'Редактировать: Описание', exact: true }).click()
  await dialog
    .getByRole('textbox', { name: 'Описание', exact: true })
    .fill('Сценарии согласованы.\nМожно начинать реализацию.')
  await dialog.getByRole('textbox', { name: 'Описание', exact: true }).press('Control+Enter')
  await expect(dialog.getByRole('textbox', { name: 'Описание', exact: true })).toHaveCount(0)

  await dialog.getByRole('combobox', { name: 'Приоритет', exact: true }).press('Enter')
  await dialog.getByRole('combobox', { name: 'Приоритет', exact: true }).press('Escape')
  await expect(dialog).toBeVisible()
  await expect(dialog.getByRole('listbox')).toHaveCount(0)
  await choose(page, 'Приоритет', 'Высокий')
  await choose(page, 'Исполнитель', user.login)
  await choose(page, 'Колонка', detail.columns[1].title)

  await dialog.getByRole('button', { name: 'Редактировать: Срок', exact: true }).click()
  await dialog.getByLabel('Срок', { exact: true }).fill('2026-12-15')
  await dialog.getByRole('button', { name: 'Сохранить', exact: true }).click()
  await expect(
    dialog.getByRole('button', { name: 'Редактировать: Срок', exact: true }),
  ).toContainText('15 декабря 2026')
  await dialog.getByRole('button', { name: 'Редактировать: Метки', exact: true }).click()
  await dialog.getByRole('checkbox', { name: 'Релиз', exact: true }).check()
  await dialog.getByRole('button', { name: 'Сохранить', exact: true }).click()
  await expect(dialog.getByText('Релиз', { exact: true })).toBeVisible()
  expect(patches.every((patch) => Object.keys(patch).length === 1)).toBe(true)
  expect(await read()).toMatchObject({
    title: 'Регистрация готова',
    description: 'Сценарии согласованы.\nМожно начинать реализацию.',
    priority: 'high',
    assigneeId: user.id,
    columnId: detail.columns[1].id,
    dueDate: '2026-12-15',
  })

  await dialog.getByRole('button', { name: 'Закрыть', exact: true }).first().click()
  await page.reload()
  await page
    .getByRole('button', { name: 'Открыть карточку: Регистрация готова', exact: true })
    .click()
  await expect(dialog.getByRole('combobox', { name: 'Приоритет', exact: true })).toContainText(
    'Высокий',
  )
  await choose(page, 'Приоритет', 'Без приоритета')
  await choose(page, 'Исполнитель', 'Не назначен')
  await dialog.getByRole('button', { name: 'Редактировать: Срок', exact: true }).click()
  await dialog.getByRole('button', { name: 'Убрать срок', exact: true }).click()
  await expect.poll(async () => (await read()).dueDate).toBeNull()
  await dialog.getByRole('button', { name: 'Удалить карточку', exact: true }).click()
  await dialog.getByRole('button', { name: 'Удалить', exact: true }).click()
  await expect(dialog).toHaveCount(0)
  await expect(
    page.getByRole('button', { name: 'Открыть карточку: Регистрация готова', exact: true }),
  ).toHaveCount(0)

  await page.getByRole('button', { name: 'Карточка', exact: true }).click()
  await dialog.getByRole('textbox', { name: 'Название', exact: true }).fill('Новая задача')
  await dialog.getByRole('combobox', { name: 'Приоритет', exact: true }).click()
  await page.getByRole('option', { name: 'Средний', exact: true }).click()
  await dialog.getByRole('combobox', { name: 'Колонка', exact: true }).click()
  await page.getByRole('option', { name: 'Готово', exact: true }).click()
  await dialog.getByRole('button', { name: 'Создать карточку', exact: true }).click()
  await expect(dialog).toHaveCount(0)
  await page.getByRole('button', { name: 'Открыть карточку: Новая задача', exact: true }).click()
  await expect(dialog.getByRole('combobox', { name: 'Приоритет', exact: true })).toContainText(
    'Средний',
  )
  await expect(dialog.getByRole('combobox', { name: 'Колонка', exact: true })).toContainText(
    'Готово',
  )
})

test('a rejected save keeps the draft, and a field patch preserves remote edits', async ({
  page,
}) => {
  const { path, cardId, read } = await fixture(page)
  await page.goto(path.replace('/api', ''))
  await openCard(page)
  const dialog = page.getByRole('dialog')
  await dialog.getByRole('button', { name: 'Редактировать: Название', exact: true }).click()
  await dialog.getByRole('textbox', { name: 'Название', exact: true }).fill('Мой заголовок')
  await page.request.patch(`${path}/cards/${cardId}`, {
    data: { description: 'Обновление другого участника' },
  })
  await expect(dialog.getByText('Обновление другого участника', { exact: true })).toBeVisible()
  await expect(dialog.getByRole('textbox', { name: 'Название', exact: true })).toHaveValue(
    'Мой заголовок',
  )
  await page.route(`**${path}/cards/${cardId}`, (route) =>
    route.fulfill({
      status: 503,
      contentType: 'application/json',
      body: JSON.stringify({ message: 'Сервер временно недоступен' }),
    }),
  )
  await dialog.getByRole('button', { name: 'Сохранить', exact: true }).click()
  await expect(dialog.getByRole('alert')).toContainText('Не удалось сохранить')
  await expect(dialog.getByRole('textbox', { name: 'Название', exact: true })).toHaveValue(
    'Мой заголовок',
  )
  await page.unroute(`**${path}/cards/${cardId}`)
  await dialog.getByRole('button', { name: 'Сохранить', exact: true }).click()
  await expect(dialog.getByRole('heading', { name: 'Мой заголовок', exact: true })).toBeVisible()
  expect(await read()).toMatchObject({
    title: 'Мой заголовок',
    description: 'Обновление другого участника',
  })
})

test('readers see all card properties without editing controls', async ({ browser }) => {
  const ownerContext = await browser.newContext()
  const readerContext = await browser.newContext()
  try {
    const ownerPage = await ownerContext.newPage()
    const { path } = await fixture(ownerPage)
    const reader = await (
      await readerContext.request.post('/api/auth/register', {
        data: { login: `reader_${Date.now().toString(36)}`, password: 'password123' },
      })
    ).json()
    expect(
      (
        await ownerPage.request.put(`${path}/members`, {
          data: { userId: reader.id, role: 'reader' },
        })
      ).status(),
    ).toBe(204)
    const page = await readerContext.newPage()
    await page.goto(path.replace('/api', ''))
    await openCard(page)
    const dialog = page.getByRole('dialog')
    await expect(dialog.getByText('Низкий', { exact: true })).toBeVisible()
    await expect(dialog.getByText('Не назначен', { exact: true })).toBeVisible()
    await expect(dialog.getByRole('combobox')).toHaveCount(0)
    await expect(dialog.getByRole('textbox')).toHaveCount(0)
    await expect(dialog.getByRole('button', { name: /Редактировать|Удалить/ })).toHaveCount(0)
    await expect(dialog.getByText('Доступ только для просмотра', { exact: true })).toBeVisible()
  } finally {
    await ownerContext.close()
    await readerContext.close()
  }
})
