import { type BrowserContext, expect, type Page, test } from '@playwright/test'

const password = 'password123'
function unique(prefix: string) {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`
}
async function account(context: BrowserContext, login: string) {
  const result = await context.request.post('/api/auth/register', { data: { login, password } })
  expect(result.status()).toBe(201)
  return result.json() as Promise<{ id: string; login: string }>
}
async function createBoard(page: Page, title: string) {
  await page.goto('/')
  await page.getByRole('button', { name: 'Создать доску', exact: true }).click()
  await page.getByRole('textbox', { name: 'Название доски' }).fill(title)
  await page.getByRole('dialog').getByRole('button', { name: 'Создать доску', exact: true }).click()
  await expect(page).toHaveURL(/\/boards\/[a-f0-9-]+$/)
  await expect(page.getByRole('heading', { name: title, exact: true })).toBeVisible()
  return page.url()
}
async function createCard(page: Page, title: string) {
  await page.getByRole('button', { name: 'Карточка', exact: true }).click()
  await page.getByRole('textbox', { name: 'Название', exact: true }).fill(title)
  await page.getByRole('textbox', { name: 'Описание', exact: true }).fill('Подробности для команды')
  await page.getByRole('button', { name: 'Создать карточку', exact: true }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(
    page.getByRole('button', { name: `Открыть карточку: ${title}`, exact: true }),
  ).toBeVisible()
}
async function closeModal(page: Page) {
  await page.getByRole('button', { name: 'Закрыть', exact: true }).first().click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
}

test('registration, validation, login, board settings, labels, filters and card move', async ({
  page,
}) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  const login = unique('participant')
  await page.goto('/auth')
  await page.getByRole('button', { name: 'Зарегистрироваться', exact: true }).click()
  await page.getByRole('textbox', { name: 'Логин' }).fill(login)
  await page.getByLabel('Пароль', { exact: true }).fill('short')
  await page.getByRole('button', { name: 'Создать аккаунт' }).click()
  await expect(page.getByText('Минимум 8 символов', { exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Создать аккаунт' })).toBeEnabled()
  await page.getByLabel('Пароль', { exact: true }).fill(password)
  await page.getByRole('button', { name: 'Создать аккаунт' }).click()
  await expect(page.getByRole('heading', { name: 'Доски', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Выйти', exact: true }).click()
  await page.getByRole('textbox', { name: 'Логин' }).fill(login)
  await page.getByLabel('Пароль', { exact: true }).fill(password)
  await page.getByRole('button', { name: 'Войти', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Доски', exact: true })).toBeVisible()
  await createBoard(page, 'Мой проект')
  await createCard(page, 'Согласовать макеты')
  await page.getByRole('button', { name: 'Настройки доски', exact: true }).click()
  await page.getByRole('button', { name: 'Метки', exact: true }).click()
  await page.getByRole('textbox', { name: 'Новая метка', exact: true }).fill('Дизайн')
  await page.getByRole('button', { name: 'Создать метку', exact: true }).click()
  await expect(page.getByRole('dialog').getByText('Дизайн', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Колонки', exact: true }).click()
  await page.getByRole('textbox', { name: 'Новая колонка', exact: true }).fill('На проверке')
  await page.getByRole('button', { name: 'Добавить', exact: true }).click()
  await expect(
    page.getByRole('textbox', { name: 'Название колонки На проверке', exact: true }),
  ).toBeVisible()
  await closeModal(page)
  await page
    .getByRole('button', { name: 'Открыть карточку: Согласовать макеты', exact: true })
    .click()
  await page.getByRole('button', { name: 'Редактировать: Метки', exact: true }).click()
  await page.getByRole('checkbox', { name: 'Дизайн', exact: true }).check()
  await page.getByRole('button', { name: 'Сохранить', exact: true }).click()
  await page.getByRole('combobox', { name: 'Колонка', exact: true }).click()
  await page.getByRole('option', { name: 'В работе', exact: true }).click()
  await expect(page.getByRole('combobox', { name: 'Колонка', exact: true })).toContainText(
    'В работе',
  )
  await closeModal(page)
  await expect(
    page
      .getByRole('region', { name: 'В работе', exact: true })
      .getByRole('button', { name: 'Открыть карточку: Согласовать макеты' }),
  ).toBeVisible()
  await page.getByRole('textbox', { name: 'Поиск карточек' }).fill('Не существует')
  await expect(
    page.getByRole('button', { name: 'Открыть карточку: Согласовать макеты' }),
  ).toHaveCount(0)
  await page.reload()
  await expect(page.getByRole('textbox', { name: 'Поиск карточек' })).toHaveValue('Не существует')
  await page.getByRole('button', { name: 'Сбросить', exact: true }).click()
  await expect(
    page.getByRole('button', { name: 'Открыть карточку: Согласовать макеты' }),
  ).toBeVisible()
  await page.screenshot({ path: 'test-results/desktop-board.png', fullPage: true })
  await page.setViewportSize({ width: 390, height: 844 })
  await page.screenshot({ path: 'test-results/mobile-board.png', fullPage: true })
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  )
  await page.context().clearCookies()
  await page.getByRole('button', { name: 'Обновить доску' }).click()
  await expect(page).toHaveURL('http://127.0.0.1:4173/auth')
  await expect(page.getByRole('button', { name: 'Войти', exact: true })).toBeVisible()
  expect(errors).toEqual([])
})

test('two users receive changes, reconnect, downgrade to reader and lose access immediately', async ({
  browser,
}) => {
  const ownerContext = await browser.newContext()
  const memberContext = await browser.newContext()
  try {
    await account(ownerContext, unique('owner'))
    const member = await account(memberContext, unique('editor'))
    const ownerPage = await ownerContext.newPage()
    const memberPage = await memberContext.newPage()
    const url = await createBoard(ownerPage, 'Общая доска')
    await memberPage.goto('/')
    await expect(memberPage.getByRole('heading', { name: 'Доски', exact: true })).toBeVisible()
    await ownerPage.getByRole('button', { name: 'Участники', exact: true }).click()
    await ownerPage.getByRole('textbox', { name: 'Найти по логину' }).fill(member.login)
    await ownerPage
      .getByRole('combobox', { name: 'Найденный пользователь' })
      .selectOption(member.id)
    await ownerPage.getByRole('button', { name: 'Добавить участника', exact: true }).click()
    await expect(
      ownerPage.getByRole('combobox', { name: `Роль ${member.login}`, exact: true }),
    ).toBeVisible()
    await closeModal(ownerPage)
    await expect(
      memberPage.getByRole('heading', { name: 'Общая доска', exact: true }),
    ).toBeVisible()
    await memberPage.goto(url)
    await expect(memberPage.getByText('Подключено', { exact: true })).toBeVisible()
    await createCard(ownerPage, 'Первая общая карточка')
    await expect(
      memberPage.getByRole('button', { name: 'Открыть карточку: Первая общая карточка' }),
    ).toBeVisible()
    await memberContext.setOffline(true)
    await expect(memberPage.getByText('Нет сети', { exact: true })).toBeVisible()
    await memberPage.getByRole('button', { name: 'Карточка', exact: true }).click()
    await memberPage
      .getByRole('textbox', { name: 'Название', exact: true })
      .fill('Не отправленная карточка')
    await memberPage.getByRole('button', { name: 'Создать карточку', exact: true }).click()
    await expect(
      memberPage.getByRole('status').filter({
        hasText: 'Не удалось связаться с сервером. Проверь подключение и повтори действие.',
      }),
    ).toBeVisible()
    await expect(
      memberPage.getByRole('button', { name: 'Создать карточку', exact: true }),
    ).toBeEnabled()
    await closeModal(memberPage)
    await createCard(ownerPage, 'Пока нет связи')
    await memberContext.setOffline(false)
    await expect(
      memberPage.getByRole('button', { name: 'Открыть карточку: Пока нет связи' }),
    ).toBeVisible({ timeout: 20000 })
    await expect(
      memberPage.getByRole('button', { name: 'Открыть карточку: Не отправленная карточка' }),
    ).toHaveCount(0)
    await ownerPage.getByRole('button', { name: 'Участники', exact: true }).click()
    await ownerPage
      .getByRole('combobox', { name: `Роль ${member.login}`, exact: true })
      .selectOption('reader')
    await expect(memberPage.getByRole('button', { name: 'Карточка', exact: true })).toHaveCount(0)
    await memberPage
      .getByRole('button', { name: 'Открыть карточку: Первая общая карточка' })
      .click()
    await expect(memberPage.getByRole('dialog').getByRole('textbox')).toHaveCount(0)
    await expect(
      memberPage.getByRole('dialog').getByText('Доступ только для просмотра', { exact: true }),
    ).toBeVisible()
    await closeModal(memberPage)
    await ownerPage
      .getByRole('button', { name: `Удалить участника ${member.login}`, exact: true })
      .click()
    await ownerPage.getByRole('button', { name: 'Отозвать', exact: true }).click()
    await expect(memberPage).toHaveURL('http://127.0.0.1:4173/')
    await expect(memberPage.getByRole('heading', { name: 'Общая доска', exact: true })).toHaveCount(
      0,
    )
    await memberPage.goto(url)
    await expect(
      memberPage.getByText('Доска не найдена или нет доступа', { exact: true }),
    ).toBeVisible()
  } finally {
    await ownerContext.close()
    await memberContext.close()
  }
})

test('drag and drop persists card and column order, deleting a populated column transfers cards', async ({
  page,
  context,
}) => {
  await account(context, unique('drag'))
  await createBoard(page, 'Перемещение')
  await createCard(page, 'Перетащи меня')
  const card = page.getByRole('button', { name: 'Открыть карточку: Перетащи меня' })
  const destination = page
    .getByRole('region', { name: 'В работе', exact: true })
    .locator('.card-list')
  const from = (await card.boundingBox())!
  const to = (await destination.boundingBox())!
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2)
  await page.mouse.down()
  await page.mouse.move(from.x + 8, from.y + 8, { steps: 5 })
  await page.mouse.move(to.x + to.width / 2, to.y + 20, { steps: 20 })
  await page.mouse.up()
  await expect(
    page
      .getByRole('region', { name: 'В работе', exact: true })
      .getByRole('button', { name: 'Открыть карточку: Перетащи меня' }),
  ).toBeVisible()
  await page.reload()
  await expect(
    page
      .getByRole('region', { name: 'В работе', exact: true })
      .getByRole('button', { name: 'Открыть карточку: Перетащи меня' }),
  ).toBeVisible()
  await page.getByRole('button', { name: 'Настройки доски', exact: true }).click()
  await page.getByRole('button', { name: 'Колонки', exact: true }).click()
  const completed = page
    .getByRole('textbox', { name: 'Название колонки Готово', exact: true })
    .locator('..')
  const first = page
    .getByRole('textbox', { name: 'Название колонки Новые', exact: true })
    .locator('..')
  await completed.locator('.column-handle').dragTo(first, { targetPosition: { x: 16, y: 4 } })
  await expect(page.getByRole('dialog').getByRole('textbox').first()).toHaveValue('Готово')
  await closeModal(page)
  await expect(page.locator('.kanban-column').first()).toHaveAttribute('aria-label', 'Готово')
  await page.reload()
  await expect(page.locator('.kanban-column').first()).toHaveAttribute('aria-label', 'Готово')
  await page.getByRole('button', { name: 'Настройки доски', exact: true }).click()
  await page.getByRole('button', { name: 'Колонки', exact: true }).click()
  await page.getByRole('button', { name: 'Удалить колонку В работе', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Удалить', exact: true })).toBeDisabled()
  await page
    .getByRole('combobox', { name: 'Колонка для переноса' })
    .selectOption({ label: 'Готово' })
  await page.getByRole('button', { name: 'Удалить', exact: true }).click()
  await expect(
    page.getByRole('textbox', { name: 'Название колонки В работе', exact: true }),
  ).toHaveCount(0)
  await closeModal(page)
  await expect(
    page
      .getByRole('region', { name: 'Готово', exact: true })
      .getByRole('button', { name: 'Открыть карточку: Перетащи меня' }),
  ).toBeVisible()
})
