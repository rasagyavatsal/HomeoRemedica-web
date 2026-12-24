import { openSignedIn } from './accounts.ts'
import { ask, expect, replies, test, unique } from './fixtures.ts'
import { CHAT_LIMIT, FAIL_ONCE, SLOW, SUMMARY_PREFIX } from '../../HomeoRemedica-server/e2e/scenario.ts'

test.beforeEach(async ({ page, request }) => {
  await openSignedIn(page, request)
})

test('streams a HomeoLM-1 answer in Fast and Deep modes with report and copy actions', async ({ page }) => {
  await ask(page, 'irritable and chilly')

  const reply = replies(page).last()
  await expect(reply).toContainText("Kent's Repertory lists irritability under Nux vomica")
  await expect(reply.getByRole('button', { name: 'Copy answer' })).toBeVisible()
  await expect(reply.getByRole('link', { name: 'Report answer' })).toHaveAttribute(
    'href',
    /^mailto:vatsalrasagya1@gmail\.com\?/,
  )

  await page.getByRole('radio', { name: 'Deep' }).click()
  await ask(page, 'worse from motion')
  await expect(replies(page).last()).toContainText('(deep review)')
})

test('sends on Enter and adds a line on Shift+Enter', async ({ page }) => {
  const field = page.getByLabel('Your question')
  await field.fill('worse in the morning')
  await field.press('Shift+Enter')
  await field.pressSequentially('better from warmth')
  await expect(field).toHaveValue('worse in the morning\nbetter from warmth')
  await expect(page.getByRole('list', { name: 'Conversation' })).toBeHidden()

  await field.press('Enter')
  await expect(field).toHaveValue('')
  await expect(page.getByRole('heading', { name: /worse in the morning\s+better from warmth/ })).toBeVisible()
})

test('stops an answer while it is written', async ({ page }) => {
  await ask(page, `${SLOW} restless at night`, { wait: false })
  const reply = replies(page).last()
  await expect(reply).toContainText("Kent's Repertory")

  await page.getByRole('button', { name: 'Stop answering' }).click()
  await expect(reply).toContainText('Stopped before the answer finished.')
  await expect(reply).not.toContainText("Kent's Repertory goes on at length. ".repeat(40))
  await expect(page.getByRole('button', { name: 'Send question' })).toBeVisible()
})

test('asks a failed question again', async ({ page }) => {
  await ask(page, unique(`${FAIL_ONCE} thirstless fever`))
  const reply = replies(page).last()
  await expect(reply.getByRole('alert')).toContainText('The request took too long. Please try again.')

  await reply.getByRole('button', { name: 'Try again' }).click()
  await expect(replies(page).last()).toContainText("Kent's Repertory lists irritability under Nux vomica")
  await expect(page.getByRole('alert')).toBeHidden()
})

test('sends the conversation so far with a follow-up', async ({ page }) => {
  await ask(page, 'craves open air')
  await ask(page, 'and at night?')

  await expect(replies(page).last()).toContainText('Following on from “craves open air”')
})

test('sends the summary of a nearly full chat with the question after it', async ({ page }) => {
  const first = unique('craves open air').padEnd(3_000, '.')
  const second = unique('and at night?').padEnd(3_000, '.')
  await ask(page, first)
  await ask(page, second)
  await ask(page, 'and in the morning?')

  const sent = page.waitForRequest((request) => new URL(request.url()).pathname === '/api/chat')
  await ask(page, 'and at noon?')

  expect((await sent).postDataJSON()).toMatchObject({ summary: `${SUMMARY_PREFIX} ${first}` })
})

test('explains when too many questions are asked', async ({ page }) => {
  for (let count = 0; count < CHAT_LIMIT; count++) await ask(page, `question ${count + 1}`)
  await ask(page, 'one too many')

  await expect(replies(page).last().getByRole('alert')).toContainText('Too many questions in a short time.')
})
