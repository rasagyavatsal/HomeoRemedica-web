import { useCallback, useEffect, useRef, useState } from 'react'

import { ApiError, type ChatQuestion, errorMessage, streamChat } from './api.ts'
import type { ChatMode } from './contracts.ts'
import { type Conversation, type Message, newConversation, titleFrom } from './conversation.ts'
import { answerMode, pendingAnswer } from './library.ts'

export interface ChatControls {
  conversation: Conversation
  busy: boolean
  mode: ChatMode
  setMode(mode: ChatMode): void
  ask(question: string): void
  /** Ask the failed question at the end of the chat again. */
  retry(): void
  stop(): void
  /** Show another chat, stopping any answer in progress. */
  open(conversation: Conversation): void
}

interface UseChatOptions {
  onSettled?: (conversation: Conversation) => void
  getToken?: () => Promise<string | null>
  onAnswerSettled?: (status?: number) => void
}

/**
 * The open chat and the request streaming its answer. `onSettled` receives the chat whenever an
 * answer finishes or is stopped, so it can be saved.
 */
export function useChat(
  onSettledOrOptions?: ((conversation: Conversation) => void) | UseChatOptions,
): ChatControls {
  const options: UseChatOptions =
    typeof onSettledOrOptions === 'function' ? { onSettled: onSettledOrOptions } : (onSettledOrOptions ?? {})

  const [conversation, setConversation] = useState(newConversation)
  const [mode, setModeState] = useState<ChatMode>(() => answerMode.get())
  // The latest chat, for request callbacks that outlive the render that started them.
  const latest = useRef(conversation)
  const latestMode = useRef(mode)
  const request = useRef<AbortController | null>(null)
  const settled = useRef(options.onSettled)
  const getToken = useRef(options.getToken)
  const onAnswerSettled = useRef(options.onAnswerSettled)

  useEffect(() => {
    settled.current = options.onSettled
    getToken.current = options.getToken
    onAnswerSettled.current = options.onAnswerSettled
  })

  const setMode = useCallback((next: ChatMode) => {
    latestMode.current = next
    setModeState(next)
    answerMode.set(next)
  }, [])

  const commit = useCallback((next: Conversation) => {
    latest.current = next
    setConversation(next)
  }, [])

  /** Change the last message of chat `id`, if it is still open. */
  const updateAnswer = useCallback(
    (id: string, change: (answer: Message) => Message, extra?: Partial<Conversation>) => {
      const current = latest.current
      const answer = current.messages.at(-1)
      if (current.id !== id || !answer) return
      commit({ ...current, ...extra, messages: [...current.messages.slice(0, -1), change(answer)] })
    },
    [commit],
  )

  /** Mark the streaming answer stopped and abort its request. */
  const halt = useCallback(() => {
    const controller = request.current
    const current = latest.current
    if (!controller) return
    request.current = null
    controller.abort()
    updateAnswer(current.id, (answer) => ({ ...answer, status: 'stopped', progress: undefined }), {
      updatedAt: Date.now(),
    })
    pendingAnswer.clear(current.id)
    settled.current?.(latest.current)
  }, [updateAnswer])

  /** Stream the answer to `question` into the last message of chat `id`. */
  const answer = useCallback(
    async (id: string, question: ChatQuestion, controller: AbortController) => {
      try {
        const token = (await getToken.current?.()) ?? null
        const response = await streamChat(
          question,
          {
            onProgress: (stage) => updateAnswer(id, (answer) => ({ ...answer, progress: stage })),
            onSources: (sources) => updateAnswer(id, (answer) => ({ ...answer, sources })),
            onText: (piece) => updateAnswer(id, (answer) => ({ ...answer, content: answer.content + piece })),
          },
          controller.signal,
          token,
        )
        if (request.current !== controller) return
        request.current = null
        pendingAnswer.clear(id)
        updateAnswer(
          id,
          (answer) => ({ id: answer.id, role: 'assistant', content: response.answer, sources: [...response.sources] }),
          { history: response.history, summary: response.summary, updatedAt: Date.now() },
        )
        settled.current?.(latest.current)
        onAnswerSettled.current?.(200)
      } catch (error) {
        // A stopped request was already marked by `halt`.
        if (request.current !== controller) return
        request.current = null
        const status = error instanceof ApiError ? error.status : undefined
        const retryable = status !== 402 && status !== 401 && status !== 403
        updateAnswer(id, (answer) => ({
          ...answer,
          status: 'error',
          error: errorMessage(error),
          retryable,
          ...(status !== undefined ? { errorStatus: status } : {}),
          progress: undefined,
        }))
        pendingAnswer.save(latest.current)
        if (status === 402) onAnswerSettled.current?.(402)
      }
    },
    [updateAnswer],
  )

  const ask = useCallback(
    (text: string) => {
      const question = text.trim()
      if (!question || request.current) return
      const start = latest.current
      const id = start.id
      const next = (start.messages.at(-1)?.id ?? -1) + 1
      const controller = new AbortController()
      request.current = controller
      const started: Conversation = {
        ...start,
        title: start.title || titleFrom(question),
        messages: [
          ...start.messages,
          { id: next, role: 'user', content: question },
          { id: next + 1, role: 'assistant', content: '', status: 'streaming' },
        ],
      }
      commit(started)
      pendingAnswer.save(started)

      const payload: ChatQuestion = {
        message: question,
        history: start.history,
        ...(start.summary !== undefined ? { summary: start.summary } : {}),
        ...(latestMode.current !== 'fast' ? { mode: latestMode.current } : {}),
      }
      void answer(id, payload, controller)
    },
    [answer, commit],
  )

  const retry = useCallback(() => {
    const { messages } = latest.current
    const question = messages.at(-2)
    const last = messages.at(-1)
    if (request.current || last?.status !== 'error' || last.retryable === false || question?.role !== 'user') return
    commit({ ...latest.current, messages: messages.slice(0, -2) })
    ask(question.content)
  }, [ask, commit])

  const open = useCallback(
    (next: Conversation) => {
      const previousId = latest.current.id
      halt()
      if (previousId !== next.id) pendingAnswer.clear(previousId)
      commit(next)
    },
    [commit, halt],
  )

  // Leaving the page ends the requests.
  useEffect(() => () => request.current?.abort(), [])

  const status = conversation.messages.at(-1)?.status
  const busy = status === 'streaming'
  return { conversation, busy, mode, setMode, ask, retry, stop: halt, open }
}
