import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, it, vi } from 'vitest'

import { version } from '../../package.json'
import type { AnswerRatings, Feedback, SavedChat } from './contracts.ts'
import App from './App.tsx'
import type { Account, AuthClient } from './auth.ts'
import { NOTICE_KEY } from './PractitionerNotice.tsx'
import { salutationAt } from './greetings.ts'
import { LocalLibrary } from './library.ts'
import { answerStream, json } from './test/fakes.ts'

const ALICE: Account = { uid: 'alice', email: 'alice@example.com', name: null, verified: true, anonymous: false }
const GUEST_ANON: Account = { uid: 'anon-1', email: null, name: null, verified: false, anonymous: true }

/** A fake Firebase client whose sign-in succeeds unless `failWith` is set. */
const fake = vi.hoisted(() => {
  const state = {
    account: null as Account | null,
    listeners: new Set<(account: Account | null) => void>(),
    failWith: null as { code: string } | null,
    verificationsSent: 0,
    pendingMerge: null as string | null,
    anonSignIns: 0,
    set(account: Account | null) {
      state.account = account
      for (const listener of state.listeners) listener(account)
    },
  }
  return state
})

vi.mock('./auth.ts', async (original) => ({
  ...(await original<typeof import('./auth.ts')>()),
  connectAuth: async (): Promise<AuthClient> => {
    const signIn = async () => {
      if (fake.failWith) throw fake.failWith
      if (fake.account?.anonymous) fake.pendingMerge = `token-${fake.account.uid}`
      fake.set(ALICE)
    }
    return {
      subscribe(listener) {
        fake.listeners.add(listener)
        listener(fake.account)
        return () => fake.listeners.delete(listener)
      },
      token: async () => `token-${fake.account?.uid}`,
      signInAnonymously: async () => {
        fake.anonSignIns++
        fake.set(GUEST_ANON)
      },
      pendingMergeToken: () => fake.pendingMerge,
      clearPendingMergeToken: (token) => {
        if (fake.pendingMerge === token) fake.pendingMerge = null
      },
      signIn,
      signUp: async () => {
        fake.verificationsSent++
        fake.set({ uid: 'alice', email: 'alice@example.com', name: null, verified: false, anonymous: false })
      },
      signInWithGoogle: signIn,
      sendVerification: async () => {
        fake.verificationsSent++
      },
      refresh: async () => Boolean(fake.account?.verified),
      resetPassword: async () => {},
      signOut: async () => {
        fake.pendingMerge = null
        fake.set(null)
      },
    }
  },
}))

/** The API with accounts and optional billing, keeping each user's chats in memory. */
function serve({ chat = [] as (() => Response)[], billingEnabled = false } = {}) {
  const store = new Map<string, Map<string, SavedChat>>()
  const feedback = new Map<string, Feedback>()
  const requests: string[] = []
  const server = { store, feedback, requests, feedbackFails: false }
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
    const path = String(input)
    const method = init?.method ?? 'GET'
    requests.push(`${method} ${path}`)
    if (path === '/api/warmup') return json({ status: 'ok', warmed: true })
    if (path === '/api/books') return json({ books: [] })
    if (path === '/api/config') {
      return json({
        auth: { apiKey: 'key', authDomain: 'x.firebaseapp.com', projectId: 'x' },
        minAndroidVersionCode: 0,
        billingEnabled,
      })
    }
    if (path === '/api/chat') return chat.shift()!()

    const token = new Headers(init?.headers).get('Authorization')?.replace('Bearer token-', '')
    if (!token || token === 'undefined') return json({ detail: 'Please sign in again.' }, 401)
    if (path === '/api/billing/status') {
      return json({
        enabled: billingEnabled,
        plan: 'free',
        status: 'none',
        cancelAtPeriodEnd: false,
        currentPeriodStart: null,
        currentPeriodEnd: null,
        usage: { fastUsed: 3, fastLimit: 15, deepUsed: 1, deepLimit: 2, periodEnd: '2027-01-01T00:00:00.000Z' },
        priceLabel: '₹999 / month',
        canManage: false,
      })
    }
    if (path === '/api/account/merge' && method === 'POST') {
      const from = (JSON.parse(init?.body as string) as { fromToken: string }).fromToken.replace('token-', '')
      const source = store.get(from)
      const target = store.get(token) ?? new Map<string, SavedChat>()
      if (source) {
        for (const [id, saved] of source) if (!target.has(id)) target.set(id, saved)
        store.delete(from)
      }
      store.set(token, target)
      return new Response(null, { status: 204 })
    }
    const chats = store.get(token) ?? new Map<string, SavedChat>()
    store.set(token, chats)
    const ratedChat = path.match(/^\/api\/chats\/(.+)\/feedback$/)?.[1]
    const id = ratedChat ? undefined : path.match(/^\/api\/chats\/(.+)$/)?.[1]
    const feedbackId = path.match(/^\/api\/feedback\/(.+)$/)?.[1]

    if (ratedChat) {
      const prefix = `${token}/${ratedChat}-`
      const ratings = [...feedback].filter(([key]) => key.startsWith(prefix))
      const rated = ({ rating, sources, reasons, comment }: Feedback): AnswerRatings => ({
        answer: rating,
        sources: Object.fromEntries(sources.flatMap((source, index) => (source.rating ? [[index + 1, source.rating]] : []))),
        reasons,
        comment,
      })
      return json({ ratings: Object.fromEntries(ratings.map(([key, saved]) => [key.slice(prefix.length), rated(saved)])) })
    }

    if (feedbackId && method === 'PUT') {
      if (server.feedbackFails) return json({ detail: 'Ratings are down.' }, 500)
      feedback.set(`${token}/${feedbackId}`, JSON.parse(init?.body as string) as Feedback)
      return new Response(null, { status: 204 })
    }

    if (path === '/api/chats') {
      const list = [...chats].map(([chatId, { title, updatedAt }]) => ({ id: chatId, title, updatedAt }))
      return json({ chats: list.sort((a, b) => b.updatedAt - a.updatedAt) })
    }
    if (path === '/api/account' && method === 'DELETE') {
      store.delete(token)
      return new Response(null, { status: 204 })
    }
    if (id && method === 'PUT') {
      const saved = JSON.parse(init?.body as string) as SavedChat
      chats.set(id, saved)
      return json({ id, title: saved.title, updatedAt: saved.updatedAt })
    }
    if (id && method === 'GET') {
      const saved = chats.get(id)
      return saved ? json({ messages: saved.messages, history: saved.history, updatedAt: saved.updatedAt }) : json({ detail: 'Chat not found.' }, 404)
    }
    return json({ detail: 'Not Found' }, 404)
  })
  return server
}

function sidebar() {
  return screen.getByRole('navigation', { name: 'Chats' })
}

async function initialSignInDialog() {
  return screen.findByRole('dialog', { name: 'Sign in' })
}

beforeEach(() => {
  localStorage.clear()
  sessionStorage.clear()
  localStorage.setItem(NOTICE_KEY, 'seen')
  fake.account = null
  fake.listeners.clear()
  fake.failWith = null
  fake.verificationsSent = 0
  fake.pendingMerge = null
  fake.anonSignIns = 0
})

it('blocks signed-out users on a non-dismissible sign-in dialog and shows the reference notice only after sign-in', async () => {
  localStorage.removeItem(NOTICE_KEY)
  serve()
  render(<App />)

  const dialog = await initialSignInDialog()
  expect(within(dialog).queryByRole('button', { name: 'Close' })).not.toBeInTheDocument()
  expect(screen.queryByRole('textbox', { name: 'Your question' })).not.toBeInTheDocument()
  expect(screen.queryByRole('dialog', { name: 'Historical reference only' })).not.toBeInTheDocument()

  // Escape, native close events, and backdrop clicks cannot dismiss the mandatory sign-in gate.
  expect(dialog).toHaveAttribute('data-mandatory', '')
  await userEvent.keyboard('{Escape}')
  dialog.dispatchEvent(new Event('close'))
  await userEvent.click(dialog)
  expect(screen.getByRole('dialog', { name: 'Sign in' })).toBeInTheDocument()

  await userEvent.type(within(dialog).getByLabelText('Email'), 'alice@example.com')
  await userEvent.type(within(dialog).getByLabelText('Password'), 'secret123')
  await userEvent.click(within(dialog).getByRole('button', { name: 'Sign in' }))

  expect(await screen.findByRole('dialog', { name: 'Historical reference only' })).toBeInTheDocument()
})

it('blocks anonymous sessions on the mandatory sign-in dialog and merges legacy chats on sign-in', async () => {
  fake.account = GUEST_ANON
  await new LocalLibrary().save({
    id: 'local-1',
    title: 'Saved before signing in',
    updatedAt: 1,
    messages: [
      { id: 0, role: 'user', content: 'Saved before signing in' },
      { id: 1, role: 'assistant', content: 'Answer.' },
    ],
    history: [],
  })
  const { store, requests } = serve()
  render(<App />)

  const dialog = await initialSignInDialog()
  expect(within(dialog).queryByRole('button', { name: 'Close' })).not.toBeInTheDocument()
  expect(screen.queryByRole('textbox', { name: 'Your question' })).not.toBeInTheDocument()

  await userEvent.type(within(dialog).getByLabelText('Email'), 'alice@example.com')
  await userEvent.type(within(dialog).getByLabelText('Password'), 'secret123')
  await userEvent.click(within(dialog).getByRole('button', { name: 'Sign in' }))

  expect(await screen.findByRole('button', { name: 'alice@example.com' })).toBeInTheDocument()
  await waitFor(() => expect(requests).toContain('POST /api/account/merge'))
  expect(store.get('alice')?.get('local-1')?.title).toBe('Saved before signing in')
  expect(await within(sidebar()).findByRole('button', { name: 'Saved before signing in' })).toBeInTheDocument()
  expect(await new LocalLibrary().list()).toEqual([])
  expect(fake.anonSignIns).toBe(0)
})

it('personalizes the greeting with the signed-in reader name', async () => {
  fake.account = {
    uid: 'u1',
    email: 'rasagya@example.com',
    name: 'Rasagya Vatsal',
    verified: true,
    anonymous: false,
  }
  serve()
  render(<App />)

  const expected = `${salutationAt(new Date().getHours())}, Rasagya`
  expect(await screen.findByRole('heading', { level: 1 })).toHaveTextContent(expected)
})

it('saves answers to the account and reopens them', async () => {
  fake.account = ALICE
  const { store } = serve({ chat: [() => answerStream('Synced answer.', [], 'Synced?')] })
  const { unmount } = render(<App />)

  await screen.findByText('alice@example.com')
  await userEvent.type(screen.getByRole('textbox', { name: 'Your question' }), 'Synced?{Enter}')
  await screen.findByText('Synced answer.')

  await waitFor(() => expect([...(store.get('alice')?.values() ?? [])]).toHaveLength(1))
  const [saved] = store.get('alice')!.values()
  expect(saved).toMatchObject({ title: 'Synced?', history: [{ role: 'user', content: 'Synced?' }, { role: 'assistant' }] })

  unmount()
  render(<App />)
  expect(await screen.findByRole('heading', { name: 'Synced?' })).toBeInTheDocument()
})

it('shows plan usage and billing links when billing is enabled', async () => {
  fake.account = ALICE
  serve({ billingEnabled: true })
  render(<App />)

  await userEvent.click(await screen.findByRole('button', { name: 'alice@example.com' }))
  expect(await screen.findByText('Free plan')).toBeInTheDocument()
  expect(screen.getByText('Fast: 3 / 15 · Deep: 1 / 2')).toBeInTheDocument()
  expect(screen.getByRole('menuitem', { name: 'Plans & billing' })).toHaveAttribute('href', '/billing')
  expect(screen.getByRole('menu').querySelectorAll('a[href="/billing"]')).toHaveLength(1)
})

it('keeps newly created unverified accounts on a non-dismissible verification screen until verified', async () => {
  await new LocalLibrary().save({
    id: 'legacy-1',
    title: 'Legacy chat',
    updatedAt: 1,
    messages: [
      { id: 0, role: 'user', content: 'Legacy chat' },
      { id: 1, role: 'assistant', content: 'Answer.' },
    ],
    history: [],
  })
  const { store } = serve()
  render(<App />)

  const dialog = await initialSignInDialog()
  await userEvent.click(within(dialog).getByRole('button', { name: 'Create an account' }))
  await userEvent.type(within(dialog).getByLabelText('Email'), 'alice@example.com')
  await userEvent.type(within(dialog).getByLabelText('Password'), 'secret123')
  await userEvent.click(within(dialog).getByRole('button', { name: 'Create an account' }))

  const verify = await screen.findByRole('dialog', { name: 'Verify your email' })
  expect(within(verify).queryByRole('button', { name: 'Close' })).not.toBeInTheDocument()
  expect(screen.queryByRole('textbox', { name: 'Your question' })).not.toBeInTheDocument()
  expect(fake.verificationsSent).toBe(1)

  await userEvent.click(within(verify).getByRole('button', { name: 'I verified my email' }))
  expect(await within(verify).findByRole('status')).toHaveTextContent('not verified yet')

  await userEvent.click(within(verify).getByRole('button', { name: 'Resend verification email' }))
  expect(await within(verify).findByRole('status')).toHaveTextContent(
    'A new verification link was sent to alice@example.com.',
  )
  expect(fake.verificationsSent).toBe(2)

  act(() => fake.set(ALICE))

  expect(await within(sidebar()).findByRole('button', { name: 'Legacy chat' })).toBeInTheDocument()
  await waitFor(() => expect([...(store.get('alice')?.values() ?? [])].map((chat) => chat.title)).toEqual(['Legacy chat']))
  expect(await new LocalLibrary().list()).toEqual([])
})

it('lets an unverified account delete itself from the verification screen', async () => {
  fake.account = { uid: 'alice', email: 'alice@example.com', name: null, verified: false, anonymous: false }
  const { requests } = serve()
  render(<App />)

  const verify = await screen.findByRole('dialog', { name: 'Verify your email' })
  await userEvent.click(within(verify).getByRole('button', { name: 'Delete account…' }))
  const confirm = await screen.findByRole('dialog', { name: 'Delete your account?' })
  await userEvent.click(within(confirm).getByRole('button', { name: 'Delete account' }))

  const signIn = await initialSignInDialog()
  expect(within(signIn).getByRole('status')).toHaveTextContent('Your account and its chats were deleted.')
  expect(requests).toContain('DELETE /api/account')
})

it('rates answers without Irrelevant sources and clears comment when rating flips', async () => {
  fake.account = ALICE
  const { feedback } = serve({ chat: [() => answerStream('Thin answer.', [], 'Thin?')] })
  render(<App />)
  await screen.findByText('alice@example.com')
  await userEvent.type(screen.getByRole('textbox', { name: 'Your question' }), 'Thin?{Enter}')
  await screen.findByText('Thin answer.')
  const answer = screen.getByRole('group', { name: 'Rate this answer' })

  await userEvent.click(within(answer).getByRole('button', { name: 'Not helpful' }))
  const comment = screen.getByRole('textbox', { name: 'Comment' })
  expect(comment).toHaveFocus()
  expect(screen.queryByRole('button', { name: 'Irrelevant sources' })).not.toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'Wrong remedy' }))
  await userEvent.click(screen.getByRole('button', { name: 'Unclear' }))
  await userEvent.click(screen.getByRole('button', { name: 'Unclear' }))
  await userEvent.type(comment, '  Wrong keynote.{Enter}')

  await waitFor(() =>
    expect([...feedback.values()][0]).toMatchObject({
      rating: 'down',
      reasons: ['wrong_remedy'],
      comment: 'Wrong keynote.',
    }),
  )

  // Flipping to thumbs-up drops both reasons and comment (matching Android Feedback.kt).
  await userEvent.click(within(answer).getByRole('button', { name: 'Helpful' }))
  await waitFor(() =>
    expect([...feedback.values()][0]).toMatchObject({
      rating: 'up',
      reasons: [],
      comment: null,
    }),
  )
})

it('fails closed when /api/config fails instead of entering guest mode', async () => {
  let calls = 0
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
    const path = String(input)
    if (path === '/api/config') {
      calls++
      if (calls === 1) return json({ detail: 'unavailable' }, 500)
      return json({
        auth: { apiKey: 'key', authDomain: 'x.firebaseapp.com', projectId: 'x' },
        minAndroidVersionCode: 0,
        billingEnabled: false,
      })
    }
    return json({ detail: 'Not Found' }, 404)
  })
  render(<App />)

  const errorDialog = await screen.findByRole('dialog', { name: 'Could not connect' })
  expect(within(errorDialog).queryByRole('button', { name: 'Close' })).not.toBeInTheDocument()
  expect(screen.queryByRole('textbox', { name: 'Your question' })).not.toBeInTheDocument()

  await userEvent.click(within(errorDialog).getByRole('button', { name: 'Try again' }))
  expect(await initialSignInDialog()).toBeInTheDocument()
})

it('undoes a rating that could not be saved', async () => {
  fake.account = ALICE
  const server = serve({ chat: [() => answerStream('Answer.', [], 'Question?')] })
  server.feedbackFails = true
  render(<App />)
  await screen.findByText('alice@example.com')
  await userEvent.type(screen.getByRole('textbox', { name: 'Your question' }), 'Question?{Enter}')
  await screen.findByText('Answer.')

  const helpful = within(screen.getByRole('group', { name: 'Rate this answer' })).getByRole('button', { name: 'Helpful' })
  await userEvent.click(helpful)

  expect(await screen.findByText('Your feedback could not be saved. Ratings are down.')).toBeInTheDocument()
  expect(helpful).toHaveAttribute('aria-pressed', 'false')
})

it('signs out back to the mandatory sign-in screen', async () => {
  fake.account = ALICE
  serve({ chat: [() => answerStream('Private answer.')] })
  render(<App />)
  await screen.findByText('alice@example.com')
  await userEvent.type(screen.getByRole('textbox', { name: 'Your question' }), 'Private?{Enter}')
  await screen.findByText('Private answer.')

  await userEvent.click(screen.getByRole('button', { name: 'alice@example.com' }))
  await userEvent.click(screen.getByRole('menuitem', { name: 'Sign out' }))

  expect(await initialSignInDialog()).toBeInTheDocument()
  expect(screen.queryByText('Private answer.')).not.toBeInTheDocument()
  expect(screen.queryByRole('textbox', { name: 'Your question' })).not.toBeInTheDocument()
})

it('does not leak an unsaved guest pending answer into a newly signed-in account', async () => {
  localStorage.setItem('HomeoRemedica.openChat', 'guest-pending')
  localStorage.setItem(
    'HomeoRemedica.pending.v1',
    JSON.stringify({
      id: 'guest-pending',
      title: 'Unsaved guest question',
      updatedAt: 100,
      messages: [
        { id: 0, role: 'user', content: 'Unsaved guest question' },
        { id: 1, role: 'assistant', content: '', status: 'streaming' },
      ],
      history: [],
    }),
  )
  const { requests } = serve()
  render(<App />)

  const dialog = await initialSignInDialog()
  await userEvent.type(within(dialog).getByLabelText('Email'), 'alice@example.com')
  await userEvent.type(within(dialog).getByLabelText('Password'), 'secret123')
  await userEvent.click(within(dialog).getByRole('button', { name: 'Sign in' }))

  expect(await screen.findByRole('button', { name: 'alice@example.com' })).toBeInTheDocument()
  expect(requests).not.toContain('GET /api/chats/guest-pending')
  expect(localStorage.getItem('HomeoRemedica.openChat')).toBeNull()
  expect(localStorage.getItem('HomeoRemedica.pending.v1')).toBeNull()
})

it('deletes the account after confirmation with subscription warning', async () => {
  fake.account = ALICE
  const { requests } = serve({ billingEnabled: true })
  render(<App />)
  await screen.findByText('alice@example.com')

  await userEvent.click(screen.getByRole('button', { name: 'alice@example.com' }))
  await userEvent.click(screen.getByRole('menuitem', { name: 'Delete account…' }))
  const dialog = screen.getByRole('dialog', { name: 'Delete your account?' })
  expect(within(dialog).getByText(/active subscription/i)).toBeInTheDocument()
  await userEvent.click(within(dialog).getByRole('button', { name: 'Delete account' }))

  const signIn = await initialSignInDialog()
  expect(within(signIn).getByRole('status')).toHaveTextContent('Your account and its chats were deleted.')
  expect(requests).toContain('DELETE /api/account')
})

it('links Android app, legal pages, and shows version in the account menu', async () => {
  fake.account = ALICE
  serve()
  render(<App />)

  await userEvent.click(await screen.findByRole('button', { name: 'alice@example.com' }))
  expect(screen.getByRole('menuitem', { name: 'Get the Android app' })).toHaveAttribute(
    'href',
    expect.stringContaining('play.google.com'),
  )
  expect(screen.getByRole('menuitem', { name: 'Terms of Use' })).toHaveAttribute('href', '/terms')
  expect(screen.getByRole('menuitem', { name: 'Privacy Policy' })).toHaveAttribute('href', '/privacy')
  expect(within(screen.getByRole('menu')).getByText(`v${version}`)).toBeInTheDocument()
})

it('explains a failed sign-in and offers a password reset', async () => {
  fake.failWith = { code: 'auth/invalid-credential' }
  serve()
  render(<App />)

  const dialog = await initialSignInDialog()
  await userEvent.type(within(dialog).getByLabelText('Email'), 'alice@example.com')
  await userEvent.type(within(dialog).getByLabelText('Password'), 'wrong')
  await userEvent.click(within(dialog).getByRole('button', { name: 'Sign in' }))

  expect(await within(dialog).findByRole('alert')).toHaveTextContent('The email or password is incorrect.')
  await userEvent.click(within(dialog).getByRole('button', { name: 'Forgot password?' }))
  await userEvent.click(within(dialog).getByRole('button', { name: 'Send reset link' }))
  expect(await within(dialog).findByRole('status')).toHaveTextContent('a reset link is on its way')
})

it('keeps chats on this device when the server has no accounts', async () => {
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
    const path = String(input)
    if (path === '/api/warmup') return json({ status: 'ok', warmed: false })
    if (path === '/api/config') return json({ auth: null, minAndroidVersionCode: 0, billingEnabled: false })
    return json({ books: [] })
  })
  render(<App />)

  const nav = await screen.findByRole('navigation', { name: 'Chats' })
  expect(await within(nav).findByText('Your chats will appear here.')).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'Guest' }))
  expect(screen.getByRole('menuitem', { name: 'Privacy Policy' })).toBeInTheDocument()
  expect(screen.queryByRole('menuitem', { name: 'Sign in to sync chats' })).not.toBeInTheDocument()
})
