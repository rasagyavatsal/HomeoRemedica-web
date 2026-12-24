import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import App from './App.tsx'
import { salutationAt } from './greetings.ts'
import { pendingAnswer } from './library.ts'
import { NOTICE_KEY } from './PractitionerNotice.tsx'
import { answerStream, json, pending } from './test/fakes.ts'

type Route = (init: RequestInit | undefined) => Response | Promise<Response>

/** Answer requests by path; `/api/chat` takes one handler per question, in order. */
function serve({ chat = [] as Route[] }: { chat?: Route[] } = {}) {
  const asked: unknown[] = []
  let warmups = 0
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
    const path = String(input)
    if (path === '/api/warmup') {
      warmups++
      return json({ status: 'ok', warmed: true })
    }
    if (path === '/api/books') return json({ books: [] })
    if (path === '/api/config') return json({ auth: null, minAndroidVersionCode: 0, billingEnabled: false })
    if (path === '/api/chat') {
      asked.push(JSON.parse(init?.body as string))
      const next = chat.shift()
      if (!next) throw new Error('unexpected question')
      return next(init)
    }
    return json({ detail: 'Not Found' }, 404)
  })
  return { asked, warmups: () => warmups }
}

async function ask(question: string) {
  await userEvent.type(await screen.findByRole('textbox', { name: 'Your question' }), `${question}{Enter}`)
}

beforeEach(() => {
  localStorage.clear()
  sessionStorage.clear()
  // Past the practitioner notice, which has its own tests.
  localStorage.setItem(NOTICE_KEY, 'seen')
})

describe('asking', () => {
  it('warms up on composer focus, shows HomeoLM-1 subtitle, streams answers, and sends Fast/Deep mode', async () => {
    const { asked, warmups } = serve({
      chat: [
        () => answerStream('Fast answer about Pulsatilla.', [], 'First?'),
        () => answerStream('Deep answer.', []),
      ],
    })
    render(<App />)

    expect(await screen.findByText('HomeoLM-1')).toBeInTheDocument()
    expect(await screen.findByText('Your chats will appear here.')).toBeInTheDocument()
    expect(warmups()).toBe(0)

    const composer = screen.getByRole('textbox', { name: 'Your question' })
    composer.blur()
    composer.focus()
    await waitFor(() => expect(warmups()).toBe(1))

    await ask('First?')
    expect(await screen.findByText('Fast answer about Pulsatilla.')).toBeInTheDocument()

    await userEvent.click(screen.getByRole('radio', { name: 'Deep' }))
    expect(screen.getByRole('radio', { name: 'Deep' })).toHaveAttribute('aria-checked', 'true')
    expect(localStorage.getItem('HomeoRemedica.mode')).toBe('deep')

    await ask('Second?')
    expect(await screen.findByText('Deep answer.')).toBeInTheDocument()

    expect(asked).toEqual([
      { message: 'First?', history: [] },
      {
        message: 'Second?',
        mode: 'deep',
        history: [
          { role: 'user', content: 'First?' },
          { role: 'assistant', content: 'Fast answer about Pulsatilla.' },
        ],
      },
    ])
  })

  it('greets an empty chat for the time of day', async () => {
    serve()
    render(<App />)

    const hour = new Date().getHours()
    expect((await screen.findByRole('heading', { level: 1 })).textContent).toBe(salutationAt(hour))
  })

  it('shows a failure and asks again on request', async () => {
    serve({
      chat: [() => json({ detail: 'Too many questions in a short time.' }, 429), () => answerStream('Recovered.')],
    })
    render(<App />)

    await ask('Hello?')
    expect(await screen.findByRole('alert')).toHaveTextContent('Too many questions in a short time.')
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))

    expect(await screen.findByText('Recovered.')).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(screen.getAllByRole('heading', { name: 'Hello?' })).toHaveLength(1)
  })

  it('stops an answer in progress and saves stopped state', async () => {
    serve({ chat: [(init) => pending(init?.signal)] })
    render(<App />)

    await ask('Slow?')
    expect(await screen.findByText('Thinking…')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Stop answering' }))

    expect(screen.getByText('Stopped.')).toBeInTheDocument()
    await waitFor(() => expect(screen.getByRole('button', { name: 'Send question' })).toBeDisabled())
    expect(within(screen.getByRole('navigation', { name: 'Chats' })).getByRole('button', { name: 'Slow?' })).toBeInTheDocument()
  })
})

describe('compacting', () => {
  it('sends the summary the server condensed a chat into with the next question', async () => {
    const kept = [
      { role: 'user' as const, content: 'Second?' },
      { role: 'assistant' as const, content: 'Second answer.' },
    ]
    const summary = 'The user first asked about Nux vomica.'
    const { asked } = serve({
      chat: [() => answerStream('Second answer.', [], 'Second?', kept, summary), () => answerStream('Third answer.')],
    })
    render(<App />)

    await ask('Second?')
    await screen.findByText('Second answer.')
    await ask('Third?')

    await screen.findByText('Third answer.')
    expect(asked[1]).toEqual({ message: 'Third?', history: kept, summary })
  })
})

describe('saved chats', () => {
  it('lists an answered chat, preserves draft across switches, reopens after reload', async () => {
    serve({ chat: [() => answerStream('Keynotes.')] })
    const { unmount } = render(<App />)

    await ask('Pulsatilla keynotes?')
    await screen.findByText('Keynotes.')
    const chats = screen.getByRole('navigation', { name: 'Chats' })
    expect(within(chats).getByRole('button', { name: 'Pulsatilla keynotes?' })).toHaveAttribute('aria-current', 'page')

    // Reload before starting a new chat so openChat restores the conversation.
    unmount()
    render(<App />)
    expect(await screen.findByRole('heading', { name: 'Pulsatilla keynotes?' })).toBeInTheDocument()
    expect(screen.getByText('Keynotes.')).toBeInTheDocument()

    // Draft survives switching to New chat and back.
    const sidebar = screen.getByRole('navigation', { name: 'Chats' })
    await userEvent.type(screen.getByRole('textbox', { name: 'Your question' }), 'Draft note')
    await userEvent.click(within(sidebar).getByRole('button', { name: 'New chat' }))
    expect(screen.getByRole('textbox', { name: 'Your question' })).toHaveValue('Draft note')
    expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument()

    // Reopen and verify the brand name starts a new chat too.
    await userEvent.click(within(sidebar).getByRole('button', { name: 'Pulsatilla keynotes?' }))
    expect(await screen.findByRole('heading', { name: 'Pulsatilla keynotes?' })).toBeInTheDocument()
    await userEvent.click(within(sidebar).getByRole('button', { name: 'HomeoRemedica' }))
    expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument()
  })

  it('deletes a chat immediately and restores it with Undo', async () => {
    serve({ chat: [() => answerStream('Answer.')] })
    render(<App />)
    await ask('Delete me?')
    await screen.findByText('Answer.')

    await userEvent.click(screen.getByRole('button', { name: 'Delete “Delete me?”' }))
    expect(await screen.findByText('Chat deleted')).toBeInTheDocument()
    expect(await screen.findByText('Your chats will appear here.')).toBeInTheDocument()
    expect(localStorage.getItem('HomeoRemedica.library.v1')).toBe('[]')

    await userEvent.click(screen.getByRole('button', { name: 'Undo' }))
    expect(await screen.findByRole('heading', { name: 'Delete me?' })).toBeInTheDocument()
    expect(within(screen.getByRole('navigation', { name: 'Chats' })).getByRole('button', { name: 'Delete me?' })).toBeInTheDocument()
  })

  it('recovers an interrupted pending answer as a retryable error on reload', async () => {
    localStorage.setItem('HomeoRemedica.openChat', 'pending-chat')
    pendingAnswer.save({
      id: 'pending-chat',
      title: 'Interrupted?',
      updatedAt: 50,
      messages: [
        { id: 0, role: 'user', content: 'Interrupted?' },
        { id: 1, role: 'assistant', content: '', status: 'streaming', progress: 'Grounding query…' },
      ],
      history: [],
    })
    serve({ chat: [() => answerStream('Recovered after reload.')] })
    render(<App />)

    expect(await screen.findByRole('heading', { name: 'Interrupted?' })).toBeInTheDocument()
    expect(screen.getByRole('alert')).toHaveTextContent('stopped before it finished')
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByText('Recovered after reload.')).toBeInTheDocument()
  })
})
