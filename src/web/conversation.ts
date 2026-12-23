/** A chat as the browser holds it, and the helpers that read it. */

import type { ChatTurn, Citation, SavedMessage } from './contracts.ts'

const MAX_TITLE_CHARS = 80

export interface Message {
  id: number
  role: 'user' | 'assistant'
  content: string
  /** Legacy field kept for saved chats; HomoeoLM-1 returns an empty list. */
  sources?: Citation[]
  /** Unset once an answer is complete. */
  status?: 'streaming' | 'stopped' | 'error'
  error?: string
  /** False when retrying the same request cannot succeed (e.g. 401, 402, 403). */
  retryable?: boolean
  /** HTTP status code of an error response, when known. */
  errorStatus?: number
  /** Transient server progress stage shown while waiting for streamed text. */
  progress?: string
}

export interface Conversation {
  id: string
  title: string
  /** When the last answer finished, in milliseconds; 0 for a chat with no answers yet. */
  updatedAt: number
  messages: Message[]
  /** The trimmed history the server returned with the last answer. */
  history: ChatTurn[]
  /** What the server condensed the chat's earlier turns into, returned with an answer. */
  summary?: string
}

export function newConversation(): Conversation {
  return { id: crypto.randomUUID(), title: '', updatedAt: 0, messages: [], history: [] }
}

export function titleFrom(question: string): string {
  const line = question.replace(/\s+/g, ' ').trim()
  return line.length > MAX_TITLE_CHARS ? `${line.slice(0, MAX_TITLE_CHARS - 1).trimEnd()}…` : line
}

/** The messages worth keeping: failed questions and their errors are left out, stopped status is preserved. */
export function savedMessages(messages: readonly Message[]): SavedMessage[] {
  const kept: SavedMessage[] = []
  for (const [index, message] of messages.entries()) {
    if (message.status === 'error' || messages[index + 1]?.status === 'error') continue
    const { id, role, content, sources, status } = message
    kept.push({
      id,
      role,
      content,
      ...(sources ? { sources: sources.map((source) => ({ ...source, passageIndexes: [...source.passageIndexes] })) } : {}),
      ...(status === 'stopped' ? { status: 'stopped' as const } : {}),
    })
  }
  return kept
}
