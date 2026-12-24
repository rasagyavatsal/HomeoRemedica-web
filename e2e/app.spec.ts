import { openSignedIn } from './accounts.ts'
import { ask, expect, openApp, replies, test } from './fixtures.ts'

test('remembers the chosen theme', async ({ page, request }) => {
  await openSignedIn(page, request)
  const html = page.locator('html')
  await expect(html).not.toHaveAttribute('data-theme')

  await page.getByRole('button', { name: 'System theme' }).click()
  await expect(html).toHaveAttribute('data-theme', 'light')
  await page.getByRole('button', { name: 'Light theme' }).click()
  await expect(html).toHaveAttribute('data-theme', 'dark')

  await page.reload()
  await expect(html).toHaveAttribute('data-theme', 'dark')
  await page.getByRole('button', { name: 'Dark theme' }).click()
  await expect(html).not.toHaveAttribute('data-theme')
  await expect(page.getByRole('button', { name: 'System theme' })).toBeVisible()
})

test('works without accounts when the server has none', async ({ page }) => {
  await page.route('**/api/config', (route) =>
    route.fulfill({ json: { auth: null, minAndroidVersionCode: 0, billingEnabled: false } }),
  )
  await page.route('**/api/chat', (route) =>
    route.fulfill({
      json: {
        answer: "Kent's Repertory lists Lachesis for jealousy.",
        corpusVersion: 'HomeoLM-1',
        model: 'scripted',
        sources: [],
        history: [
          { role: 'user', content: 'jealous and suspicious' },
          { role: 'assistant', content: "Kent's Repertory lists Lachesis for jealousy." },
        ],
      },
    }),
  )
  await openApp(page)

  await ask(page, 'jealous and suspicious')
  await expect(replies(page).last()).toContainText("Kent's Repertory")
  await expect(page.getByRole('navigation', { name: 'Chats' }).getByRole('listitem')).toHaveText(['jealous and suspicious'])
  await page.getByRole('button', { name: 'Guest' }).click()
  await expect(page.getByRole('menu', { name: 'Account' }).getByRole('menuitem', { name: 'Sign in to sync chats' })).toBeHidden()
})

test('fails closed when /api/config cannot be reached and recovers on retry', async ({ page }) => {
  let fail = true
  await page.route('**/api/config', (route) =>
    fail ? route.fulfill({ status: 500, json: { detail: 'unavailable' } }) : route.continue(),
  )
  await page.goto('/')

  const errorDialog = page.getByRole('dialog', { name: 'Could not connect' })
  await expect(errorDialog).toBeVisible()
  await expect(page.getByLabel('Your question')).toBeHidden()

  fail = false
  await errorDialog.getByRole('button', { name: 'Try again' }).click()
  await expect(page.getByRole('dialog', { name: 'Sign in' })).toBeVisible()
})
