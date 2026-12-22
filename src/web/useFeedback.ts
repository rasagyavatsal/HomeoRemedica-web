import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import type { AnswerRatings, Feedback, FeedbackReason, Rating } from './contracts.ts'
import { errorMessage } from './api.ts'
import type { Conversation, Message } from './conversation.ts'
import type { RatingClient } from './library.ts'

export type FeedbackClient = RatingClient

export interface AnswerNote {
  reasons?: FeedbackReason[]
  comment?: string | null
}

export type RateHandler = (messageId: number, rating: Rating | null) => void
export type NoteHandler = (messageId: number, note: AnswerNote) => Promise<boolean>

const UNRATED: AnswerRatings = { answer: null, sources: {}, reasons: [], comment: null }

function feedbackId(chatId: string, messageId: number): string {
  return `${chatId}-${messageId}`
}

function feedbackFor(messages: readonly Message[], messageId: number, ratings: AnswerRatings): Feedback | null {
  const index = messages.findIndex((message) => message.id === messageId)
  const answer = messages[index]
  const question = messages[index - 1]
  if (answer?.role !== 'assistant' || answer.status || !answer.content || question?.role !== 'user') return null
  return {
    question: question.content,
    answer: answer.content,
    rating: ratings.answer,
    sources: (answer.sources ?? []).map((source, i) => ({
      id: source.id,
      cited: false,
      rating: ratings.sources[i + 1] ?? null,
    })),
    reasons: ratings.reasons,
    comment: ratings.comment,
  }
}

function rated(ratings: AnswerRatings, rating: Rating | null): AnswerRatings {
  // Reasons explain a thumbs-down; comments explain the rating that was given. Match Android's Feedback.kt.
  return {
    ...ratings,
    answer: rating,
    reasons: rating === 'down' ? ratings.reasons : [],
    comment: rating === ratings.answer ? ratings.comment : null,
  }
}

function same(a: AnswerRatings, b: AnswerRatings): boolean {
  const numbers = new Set([...Object.keys(a.sources), ...Object.keys(b.sources)].map(Number))
  return (
    a.answer === b.answer &&
    a.comment === b.comment &&
    a.reasons.join() === b.reasons.join() &&
    [...numbers].every((number) => a.sources[number] === b.sources[number])
  )
}

export interface FeedbackControls {
  /** The open chat's ratings, by message id. */
  ratings: ReadonlyMap<number, AnswerRatings>
  rate: RateHandler
  note: NoteHandler
}

/**
 * Ratings of the open chat's answers, loaded when the chat opens and saved as they change. A
 * rating shows at once and is undone if it cannot be saved.
 */
export function useFeedback(
  conversation: Conversation,
  /** Null where ratings cannot be saved, such as without an account library. */
  client: FeedbackClient | null,
  onError: (message: string) => void,
): FeedbackControls {
  const [all, setAll] = useState<ReadonlyMap<string, AnswerRatings>>(() => new Map())
  // The newest ratings, which each request sends, and the ones the server has.
  const latest = useRef(all)
  const saved = useRef(new Map<string, AnswerRatings>())
  const queues = useRef(new Map<string, Promise<boolean>>())
  // Chats whose saved ratings were loaded, or are loading.
  const loaded = useRef(new Set<string>())
  const chat = useRef(conversation)
  useEffect(() => {
    chat.current = conversation
  })

  // A chat opened with answers may have saved ratings; a new chat has none. Ratings given while
  // they load win over the loaded ones.
  useEffect(() => {
    const chatId = conversation.id
    if (!client || !chat.current.messages.length || loaded.current.has(chatId)) return
    loaded.current.add(chatId)
    client.ratings(chatId).then(
      (ratings) => {
        const next = new Map(latest.current)
        for (const [messageId, answer] of Object.entries(ratings)) {
          const id = feedbackId(chatId, Number(messageId))
          if (next.has(id)) continue
          next.set(id, answer)
          saved.current.set(id, answer)
        }
        latest.current = next
        setAll(next)
      },
      // Try again the next time the chat opens.
      () => loaded.current.delete(chatId),
    )
  }, [client, conversation.id, conversation.messages.length])

  const show = useCallback((id: string, ratings: AnswerRatings) => {
    const next = new Map(latest.current).set(id, ratings)
    latest.current = next
    setAll(next)
  }, [])

  /** Change an answer's ratings; resolves with whether the change was saved. */
  const update = useCallback(
    async (messageId: number, change: (ratings: AnswerRatings) => AnswerRatings): Promise<boolean> => {
      if (!client) return false
      const { id: chatId, messages } = chat.current
      const id = feedbackId(chatId, messageId)
      const next = change(latest.current.get(id) ?? UNRATED)
      if (!feedbackFor(messages, messageId, next)) return false
      show(id, next)
      // One request at a time per answer, each sending the newest ratings, so they arrive in order.
      const request = (queues.current.get(id) ?? Promise.resolve(true)).then(async () => {
        const ratings = latest.current.get(id) ?? UNRATED
        if (same(ratings, saved.current.get(id) ?? UNRATED)) return true
        try {
          await client.rate(id, feedbackFor(messages, messageId, ratings)!)
          saved.current.set(id, ratings)
          return true
        } catch (error) {
          show(id, saved.current.get(id) ?? UNRATED)
          onError(`Your feedback could not be saved. ${errorMessage(error)}`)
          return false
        }
      })
      queues.current.set(id, request)
      return request
    },
    [client, onError, show],
  )

  const rate = useCallback<RateHandler>(
    (messageId, rating) => void update(messageId, (ratings) => rated(ratings, rating)),
    [update],
  )

  const note = useCallback<NoteHandler>(
    (messageId, { reasons, comment }) =>
      update(messageId, (ratings) => ({
        ...ratings,
        reasons: reasons ?? ratings.reasons,
        comment: comment === undefined ? ratings.comment : comment?.trim() || null,
      })),
    [update],
  )

  const ratings = useMemo(() => {
    const prefix = `${conversation.id}-`
    const open = new Map<number, AnswerRatings>()
    for (const [id, answer] of all) {
      if (id.startsWith(prefix)) open.set(Number(id.slice(prefix.length)), answer)
    }
    return open
  }, [all, conversation.id])

  return { ratings, rate, note }
}
