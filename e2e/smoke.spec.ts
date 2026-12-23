import { ask, expect, openApp, replies, test } from './fixtures.ts'

test('answers a question from HomoeoLM-1 without errors', async ({ page }) => {
  await openApp(page)
  await ask(page, 'Irritable, chilly and oversensitive to noise, worse in the morning')

  const reply = replies(page).last()
  await expect(reply.getByRole('alert')).toBeHidden()
  await expect(reply).not.toBeEmpty()
})
