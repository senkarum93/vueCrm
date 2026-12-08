import { expect, test } from '@playwright/test'

test('board fills remaining height and columns scroll without moving their headers', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 1000 })
  const account = await page.request.post('/api/auth/register', {
    data: { login: `layout_${Date.now().toString(36)}`, password: 'password123' },
  })
  expect(account.status()).toBe(201)
  const created = await page.request.post('/api/boards', { data: { title: 'Рабочая доска' } })
  const board = await created.json()
  const path = `/api/boards/${board.id}`
  const detail = await (await page.request.get(path)).json()
  await page.request.post(`${path}/columns`, { data: { title: 'Проверка' } })
  await page.goto(`/boards/${board.id}`)
  await expect(page.getByRole('heading', { name: 'Рабочая доска', exact: true })).toBeVisible()
  await expect(page.getByText('Подключено', { exact: true })).toBeVisible()

  const canvas = page.locator('.board-canvas')
  const initial = (await canvas.boundingBox())!
  expect(initial.y).toBeLessThan(140)
  expect(initial.height).toBeGreaterThanOrEqual(400)
  expect(initial.y + initial.height).toBeCloseTo(1000, 0)
  const heading = (await page.locator('.board-heading').boundingBox())!
  const filters = (await page.locator('.filter-bar').boundingBox())!
  const columnHeading = (await page.locator('.column-heading').first().boundingBox())!
  const cardList = page.locator('.card-list').first()

  for (let index = 0; index < 24; index++) {
    const card = await page.request.post(`${path}/cards`, {
      data: { title: `Карточка ${index + 1}`, columnId: detail.columns[0].id },
    })
    expect(card.status()).toBe(201)
  }
  await expect(canvas.locator('.card-tile')).toHaveCount(24)
  expect(await canvas.boundingBox()).toEqual(initial)
  const overflow = await canvas.evaluate((el) => ({
    vertical: el.scrollHeight > el.clientHeight,
    horizontal: el.scrollWidth > el.clientWidth,
  }))
  expect(overflow).toEqual({ vertical: false, horizontal: true })
  expect(await cardList.evaluate((el) => el.scrollHeight > el.clientHeight)).toBe(true)

  await cardList.evaluate((el) => {
    el.scrollTop = 500
  })
  expect(await cardList.evaluate((el) => el.scrollTop)).toBeGreaterThan(0)
  expect(
    await page
      .locator('.card-list')
      .nth(1)
      .evaluate((el) => el.scrollTop),
  ).toBe(0)
  expect(await page.locator('.column-heading').first().boundingBox()).toEqual(columnHeading)
  expect(await canvas.evaluate((el) => el.scrollTop)).toBe(0)
  await canvas.evaluate((el) => {
    el.scrollLeft = 100
  })
  expect(await canvas.evaluate((el) => el.scrollLeft)).toBeGreaterThan(0)
  expect(await page.locator('.board-heading').boundingBox()).toEqual(heading)
  expect(await page.locator('.filter-bar').boundingBox()).toEqual(filters)
  expect(await page.evaluate(() => window.scrollY)).toBe(0)
  expect(await page.locator('.page-content').evaluate((el) => el.scrollTop)).toBe(0)

  await page.setViewportSize({ width: 1440, height: 1200 })
  const taller = (await canvas.boundingBox())!
  expect(taller.height - initial.height).toBeCloseTo(200, 0)

  const sidebar = page.getByRole('complementary', { name: 'Навигация' })
  const main = page.getByRole('main')
  await main.getByRole('button', { name: 'Свернуть боковую панель' }).click()
  await expect(sidebar).toBeHidden()
  const fullWidth = (await canvas.boundingBox())!
  expect(fullWidth.width - taller.width).toBeCloseTo(248, 0)
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Рабочая доска', exact: true })).toBeVisible()
  await expect(sidebar).toBeHidden()
  await main.getByRole('button', { name: 'Открыть боковую панель' }).click()
  await expect(sidebar).toBeVisible()
  await expect(sidebar.getByText('Владелец', { exact: true })).toBeVisible()
  await expect(page.getByText('Совместная доска', { exact: true })).toHaveCount(0)
  await expect(page.getByText('Рабочее пространство', { exact: true })).toHaveCount(0)

  const options = page.getByRole('group', { name: 'Фильтры карточек' })
  await expect(options).toBeHidden()
  await page.getByRole('button', { name: 'Фильтры', exact: true }).click()
  await expect(options).toBeVisible()
  await page.getByRole('combobox', { name: 'Фильтр по исполнителю' }).selectOption('none')
  await expect(page).toHaveURL(/assignee=none/)
  await page.getByRole('button', { name: 'Фильтры', exact: true }).click()
  await expect(options).toBeHidden()
  await expect(page.getByLabel('Есть активные фильтры')).toBeVisible()
  await page.reload()
  await expect(canvas.locator('.card-tile')).toHaveCount(24)
  await expect(page.getByLabel('Есть активные фильтры')).toBeVisible()
  await page.getByRole('button', { name: 'Сбросить', exact: true }).click()
  await expect(page).not.toHaveURL(/assignee=/)

  // On small screens navigation overlays the board without changing its size.
  await page.setViewportSize({ width: 390, height: 480 })
  await expect(sidebar).toBeHidden()
  expect((await canvas.boundingBox())!.height).toBeGreaterThanOrEqual(400)
  const mobileCanvas = (await canvas.boundingBox())!
  await main.getByRole('button', { name: 'Открыть боковую панель' }).click()
  await expect(sidebar).toBeVisible()
  await expect(main).toHaveAttribute('inert', '')
  expect(await canvas.boundingBox()).toEqual(mobileCanvas)
  await expect(sidebar.getByRole('button', { name: 'Свернуть боковую панель' })).toBeFocused()
  await sidebar.getByRole('button', { name: 'Выйти', exact: true }).focus()
  await page.keyboard.press('Tab')
  await expect(sidebar.getByRole('link', { name: 'Дело — главная' })).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(sidebar).toBeHidden()
  await expect(main.getByRole('button', { name: 'Открыть боковую панель' })).toBeFocused()

  const controls = (await page.locator('.board-controls').boundingBox())!
  await page.locator('.page-content').evaluate((el) => {
    el.scrollTop = el.scrollHeight
  })
  expect(await page.locator('.board-controls').boundingBox()).toEqual(controls)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390)
  await main.getByRole('button', { name: 'Открыть боковую панель' }).click()
  await sidebar.getByRole('link', { name: 'Все доски' }).click()
  await expect(page.getByRole('heading', { name: 'Доски', exact: true })).toBeVisible()
  await expect(sidebar).toBeHidden()
  await expect(main.getByRole('button', { name: 'Открыть боковую панель' })).toBeVisible()
})
