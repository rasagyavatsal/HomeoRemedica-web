import { afterEach, describe, expect, it, vi } from 'vitest'

import { ApiError, apiUrl, errorMessage, readEvents, streamChat } from './api.ts'
import { chatResponse, eventStream, json, sse } from './test/fakes.ts'

async function collect(chunks: string[]) {
  const events = []
  for await (const event of readEvents(eventStream(chunks))) events.push(event)
  return events
}

describe('apiUrl', () => {
  afterEach(() => vi.unstubAllEnvs())

  it('calls the API on this page’s origin when the build names none', () => {
    vi.stubEnv('VITE_API_ORIGIN', '')
    expect(apiUrl('/api/chat')).toBe('/api/chat')
  })

  it('calls the API on the origin the build names', () => {
    vi.stubEnv('VITE_API_ORIGIN', 'https://api.example')

    expect(apiUrl('/api/chat')).toBe('https://api.example/api/chat')
  })
})

describe('readEvents', () => {
  it('parses events split across chunks and line endings', async () => {
    expect(await collect(['event: text\r', '\ndata: {"text":"a"}\r\n\r\nevent: done\nda', 'ta: 1\n\n'])).toEqual([
      { event: 'text', data: '{"text":"a"}' },
      { event: 'done', data: '1' },
    ])
  })

  it('joins multi-line data, skips comments and reads a final unterminated event', async () => {
    expect(await collect([': keepalive\n\ndata: one\ndata: two\n\nevent: last\ndata: x'])).toEqual([
      { event: 'message', data: 'one\ntwo' },
      { event: 'last', data: 'x' },
    ])
  })
})

describe('streamChat', () => {
  it('reports progress, sources and text, sends auth header and mode, and resolves done', async () => {
    const done = chatResponse('Answer.', [])
    const fetch = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        eventStream([
          sse('progress', { stage: 'Grounding query…' }),
          ': keepalive\n\n',
          sse('sources', []),
          sse('text', { text: 'Answer' }),
          sse('text', { text: '.' }),
          sse('done', done),
        ]),
        { headers: { 'Content-Type': 'text/event-stream' } },
      ),
    )
    const onProgress = vi.fn()
    const onSources = vi.fn()
    const onText = vi.fn()

    await expect(
      streamChat({ message: 'Q?', history: [], mode: 'deep' }, { onProgress, onSources, onText }, undefined, 'jwt-123'),
    ).resolves.toEqual(done)

    expect(onProgress).toHaveBeenCalledWith('Grounding query…')
    expect(onSources).toHaveBeenCalledWith([])
    expect(onText.mock.calls).toEqual([['Answer'], ['.']])
    const [, init] = fetch.mock.calls[0]!
    expect(new Headers(init?.headers).get('Accept')).toBe('text/event-stream')
    expect(new Headers(init?.headers).get('Authorization')).toBe('Bearer jwt-123')
    expect(JSON.parse(init?.body as string)).toEqual({ message: 'Q?', history: [], mode: 'deep' })
  })

  it('rejects with the detail of an error event', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(eventStream([sse('error', { detail: 'Provider down.' })])))

    await expect(streamChat({ message: 'Q?', history: [] })).rejects.toThrow('Provider down.')
  })

  it('rejects with the detail and code of a failed request', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      json({ detail: 'Monthly limit reached.', code: 'quota_exceeded' }, 402),
    )

    const error = await streamChat({ message: 'Q?', history: [] }).catch((caught: unknown) => caught)
    expect(error).toBeInstanceOf(ApiError)
    expect(error).toMatchObject({ message: 'Monthly limit reached.', status: 402, code: 'quota_exceeded' })
  })

  it('rejects when the stream ends without an answer', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(eventStream([sse('text', { text: 'Half' })])))

    await expect(streamChat({ message: 'Q?', history: [] })).rejects.toThrow('stopped before it finished')
  })
})

it('describes network failures and unknown errors safely', () => {
  expect(errorMessage(new TypeError('Failed to fetch'))).toMatch(/could not be reached/)
  expect(errorMessage(new Error('secret stack'))).toBe('Something went wrong. Please try again.')
})
