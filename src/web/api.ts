/** Browser client for the HomeoRemedica API. */

import type { ChatMode, ChatTurn, Citation, WebChatResponse } from './contracts.ts'

export const FALLBACK_DETAIL = 'Something went wrong. Please try again.'
export const INTERRUPTED_DETAIL = 'The answer stopped before it finished. Please try again.'

const DEFAULT_PROD_API_ORIGIN = 'https://homeoremedica-619837289655.asia-south1.run.app'

/** An error whose message is written for the reader. */
export class ShownError extends Error {
  override name = 'ShownError'
}

/** A failed request, with a message that is safe to show. */
export class ApiError extends ShownError {
  override name = 'ApiError'
  readonly status: number
  readonly code?: string

  constructor(message: string, status: number, code?: string) {
    super(message)
    this.status = status
    if (code) this.code = code
  }
}

export async function failure(response: Response): Promise<ApiError> {
  let detail: unknown
  let code: unknown
  try {
    const payload = (await response.json()) as { detail?: unknown; code?: unknown }
    detail = payload.detail
    code = payload.code
  } catch {
    // Not JSON, such as a proxy's error page.
  }
  return new ApiError(
    typeof detail === 'string' && detail ? detail : FALLBACK_DETAIL,
    response.status,
    typeof code === 'string' ? code : undefined,
  )
}

/** A message to show for any error a request may throw. */
export function errorMessage(error: unknown): string {
  if (error instanceof ShownError) return error.message
  if (error instanceof TypeError) return 'The server could not be reached. Check your connection and try again.'
  return FALLBACK_DETAIL
}

/**
 * The address of an API path:
 * - uses `VITE_API_ORIGIN` when defined (including `''` for explicit same-origin)
 * - falls back to `VITE_API_BASE_URL`
 * - in dev mode uses same-origin (Vite proxies `/api` to localhost:8000)
 * - in production builds without an explicit env var calls Cloud Run
 */
export function apiUrl(path: string): string {
  const origin =
    import.meta.env.VITE_API_ORIGIN !== undefined
      ? String(import.meta.env.VITE_API_ORIGIN)
      : import.meta.env.VITE_API_BASE_URL !== undefined
        ? String(import.meta.env.VITE_API_BASE_URL)
        : import.meta.env.PROD
          ? DEFAULT_PROD_API_ORIGIN
          : ''
  return origin.replace(/\/+$/, '') + path
}

export async function getJson<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(apiUrl(path), init)
  if (!response.ok) throw await failure(response)
  return (await response.json()) as T
}

/** Best-effort wakeup for the scale-to-zero HomeoLM-1 Memory Model instance. */
export async function warmup(token?: string | null): Promise<void> {
  try {
    await fetch(apiUrl('/api/warmup'), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: '{}',
    })
  } catch {
    // Best-effort warmup; asking a question retries if the instance is still cold.
  }
}

export interface ChatQuestion {
  message: string
  history: readonly ChatTurn[]
  summary?: string | undefined
  mode?: ChatMode | undefined
}

export interface StreamHandlers {
  /** Receives each stage label while HomeoLM-1 retrieves and prepares the answer. */
  onProgress?: (stage: string) => void
  /** Receives the citation list (empty for HomeoLM-1) before any answer text. */
  onSources?: (sources: Citation[]) => void
  /** Receives each piece of the answer as it is generated. */
  onText?: (text: string) => void
}

/** Ask a question and stream the answer; resolves with the complete response. */
export async function streamChat(
  question: ChatQuestion,
  { onProgress, onSources, onText }: StreamHandlers = {},
  signal?: AbortSignal,
  token?: string | null,
): Promise<WebChatResponse> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'text/event-stream',
  }
  if (token) headers.Authorization = `Bearer ${token}`
  const response = await fetch(apiUrl('/api/chat'), {
    method: 'POST',
    headers,
    body: JSON.stringify(question),
    signal,
  })
  if (!response.ok) throw await failure(response)
  const type = response.headers.get('Content-Type') ?? ''
  if (type && !type.includes('text/event-stream')) {
    return (await response.json()) as WebChatResponse
  }
  if (!response.body) throw new ApiError(INTERRUPTED_DETAIL, response.status)

  for await (const { event, data } of readEvents(response.body)) {
    const payload: unknown = JSON.parse(data)
    switch (event) {
      case 'progress':
        if (typeof (payload as { stage?: unknown }).stage === 'string') {
          onProgress?.((payload as { stage: string }).stage)
        }
        break
      case 'sources':
        onSources?.(payload as Citation[])
        break
      case 'text':
        onText?.((payload as { text: string }).text)
        break
      case 'done':
        return payload as WebChatResponse
      case 'error':
        throw new ApiError((payload as { detail?: string }).detail || FALLBACK_DETAIL, response.status)
    }
  }
  throw new ApiError(INTERRUPTED_DETAIL, response.status)
}

export interface ServerEvent {
  event: string
  data: string
}

/** Parse a server-sent event stream. */
export async function* readEvents(body: ReadableStream<Uint8Array>): AsyncGenerator<ServerEvent> {
  // TypeScript's DOM types reject the decoder's BufferSource input for a byte stream.
  const reader = body.pipeThrough(new TextDecoderStream() as ReadableWritablePair<string, Uint8Array>).getReader()
  let buffer = ''
  try {
    for (;;) {
      const { value, done } = await reader.read()
      if (done) break
      buffer += value
      // An event ends at a blank line. Hold back a trailing \r: its \n may be in the next chunk.
      const usable = buffer.endsWith('\r') ? buffer.slice(0, -1) : buffer
      const blocks = usable.replace(/\r\n?/g, '\n').split('\n\n')
      buffer = (blocks.pop() ?? '') + buffer.slice(usable.length)
      for (const block of blocks) {
        const parsed = parseEvent(block)
        if (parsed) yield parsed
      }
    }
    const last = parseEvent(buffer.replace(/\r\n?/g, '\n'))
    if (last) yield last
  } finally {
    await reader.cancel().catch(() => {})
  }
}

function parseEvent(block: string): ServerEvent | undefined {
  let event = 'message'
  const data: string[] = []
  for (const line of block.split('\n')) {
    if (!line || line.startsWith(':')) continue
    const colon = line.indexOf(':')
    const field = colon === -1 ? line : line.slice(0, colon)
    const value = colon === -1 ? '' : line.slice(colon + 1).replace(/^ /, '')
    if (field === 'event') event = value
    else if (field === 'data') data.push(value)
  }
  return data.length ? { event, data: data.join('\n') } : undefined
}
