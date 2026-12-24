import { accountButton, openSignedIn, type TestUser } from './accounts.ts'
import { ask, expect, test } from './fixtures.ts'

let user: TestUser

test.beforeEach(async ({ page, request }) => {
  user = await openSignedIn(page, request)
})

test('opens the chats as a drawer', async ({ page }) => {
  const chats = page.getByRole('navigation', { name: 'Chats' })
  await expect(chats).not.toBeInViewport()

  await page.getByRole('button', { name: 'Open chats' }).click()
  await expect(chats).toBeInViewport({ ratio: 1 })
  await chats.getByRole('button', { name: 'Close chats' }).click()
  await expect(chats).not.toBeInViewport()

  await page.getByRole('button', { name: 'Open chats' }).click()
  await expect(chats).toBeInViewport({ ratio: 1 })
  await page.keyboard.press('Escape')
  await expect(chats).not.toBeInViewport()
})

test('opens a chat from the drawer and starts a new one from the top bar', async ({ page }) => {
  await ask(page, 'hoarse from talking')
  await page.getByRole('button', { name: 'New chat' }).click()
  await expect(page.getByRole('list', { name: 'Conversation' })).toBeHidden()

  await page.getByRole('button', { name: 'Open chats' }).click()
  await page.getByRole('button', { name: 'hoarse from talking', exact: true }).click()
  await expect(page.getByRole('navigation', { name: 'Chats' })).not.toBeInViewport()
  await expect(page.getByRole('heading', { name: 'hoarse from talking' })).toBeVisible()
})

test('opens Settings with appearance picker on mobile', async ({ page }) => {
  await page.getByRole('button', { name: 'Open chats' }).click()
  await accountButton(page, user.email).click()
  const dialog = page.getByRole('dialog', { name: 'Settings' })
  await expect(dialog).toBeVisible()
  await dialog.getByRole('radio', { name: 'Dark' }).click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
})
