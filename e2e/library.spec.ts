import { setTimeout as sleep } from 'node:timers/promises'

import type { Page } from '@playwright/test'

import { askAndSave, openSignedIn } from './accounts.ts'
import { expect, openApp, replies, test } from './fixtures.ts'

const DAY = 24 * 60 * 60 * 1000

function chats(page: Page) {
  return page.getByRole('navigation', { name: 'Chats' })
}

/** Store chats in the browser as if they had been asked, `daysAgo` each, then move them into the signed-in account. */
async function seed(page: Page, titles: Record<string, number>) {
  const now = Date.now()
  const stored = Object.entries(titles).map(([title, daysAgo], index) => ({
    id: `seeded-${index}`,
    title,
    updatedAt: now - daysAgo * DAY - index * 1_000,
    messages: [
      { id: 0, role: 'user', content: title },
      { id: 1, role: 'assistant', content: `An answer about ${title}.` },
    ],
    history: [],
  }))
  await page.evaluate((value) => localStorage.setItem('HomeoRemedica.library.v1', value), JSON.stringify(stored))
  await page.reload()
}

test.beforeEach(async ({ page, request }) => {
  await openSignedIn(page, request)
})

test('reopens the open chat after a reload', async ({ page }) => {
  await askAndSave(page, 'grief with sighing')
  await page.reload()

  await expect(page.getByRole('heading', { name: 'grief with sighing' })).toBeVisible()
  await expect(replies(page).last()).toContainText("Kent's Repertory lists irritability under Nux vomica")
})

test('keeps chats, newest first, after a tab is closed', async ({ page, context }) => {
  await askAndSave(page, 'first chat')
  await chats(page).getByRole('button', { name: 'New chat' }).click()
  await askAndSave(page, 'second chat')
  await page.close()

  const reopened = await context.newPage()
  await openApp(reopened)
  await expect(chats(reopened).getByRole('region', { name: 'Today' }).getByRole('listitem')).toHaveText([
    'second chat',
    'first chat',
  ])

  await chats(reopened).getByRole('button', { name: 'first chat', exact: true }).click()
  await expect(reopened.getByRole('heading', { name: 'first chat' })).toBeVisible()
})

test('saves a chat answered after config loads', async ({ page }) => {
  await page.route('**/api/config', async (route) => {
    await sleep(500)
    await route.continue()
  })
  await page.goto('/')
  await askAndSave(page, 'asked straight away')

  await expect(page.getByRole('navigation', { name: 'Chats' }).getByRole('listitem')).toHaveText(['asked straight away'])
})

test('groups chats by age and searches them', async ({ page }) => {
  await seed(page, { 'Nux vomica': 0, Bryonia: 0, Pulsatilla: 1, Arsenicum: 3, Sulphur: 30, 'Bryonia again': 40 })

  for (const [group, titles] of [
    ['Today', ['Nux vomica', 'Bryonia']],
    ['Yesterday', ['Pulsatilla']],
    ['Previous 7 days', ['Arsenicum']],
    ['Older', ['Sulphur', 'Bryonia again']],
  ] as const) {
    await expect(chats(page).getByRole('region', { name: group }).getByRole('listitem')).toHaveText([...titles])
  }

  await chats(page).getByRole('searchbox', { name: 'Search chats' }).fill('bryonia')
  await expect(chats(page).getByRole('listitem')).toHaveText(['Bryonia', 'Bryonia again'])
  await chats(page).getByRole('searchbox', { name: 'Search chats' }).fill('calcarea')
  await expect(chats(page)).toContainText('No chats match “calcarea”.')
})

test('deletes a chat and restores it with Undo', async ({ page }) => {
  await seed(page, { 'Nux vomica': 0, Bryonia: 0 })

  await chats(page).getByRole('button', { name: 'Delete “Bryonia”' }).click()
  await expect(chats(page).getByRole('listitem')).toHaveText(['Nux vomica'])
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(chats(page).getByRole('listitem')).toHaveText(['Nux vomica', 'Bryonia'])

  await chats(page).getByRole('button', { name: 'Delete “Bryonia”' }).click()
  await page.getByRole('button', { name: 'Dismiss' }).click()
  await page.reload()
  await expect(chats(page).getByRole('listitem')).toHaveText(['Nux vomica'])
})
