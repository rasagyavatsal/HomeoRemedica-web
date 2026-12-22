import { memo, useId, useLayoutEffect, useRef, useState } from 'react'

import { Answer, AnswerActions } from './Answer.tsx'
import { AnswerFeedback } from './AnswerFeedback.tsx'
import type { AnswerRatings, Rating } from './contracts.ts'
import type { Message } from './conversation.ts'
import { AlertIcon, ChevronDownIcon, RetryIcon } from './icons.tsx'
import type { NoteHandler, RateHandler } from './useFeedback.ts'

interface ThreadProps {
  messages: readonly Message[]
  onRetry: () => void
  /** Ratings by message id. */
  ratings?: ReadonlyMap<number, AnswerRatings>
  /** Rates an answer; answers cannot be rated without it. */
  onRate?: RateHandler | undefined
  onNote?: NoteHandler | undefined
  /** Opens the sign-in dialog when a 401/403 error occurs. */
  onSignIn?: (() => void) | undefined
  /** Navigates to `/billing` when a quota limit (402) error occurs. */
  onOpenBilling?: (() => void) | undefined
}

export function Thread({ messages, onRetry, ratings, onRate, onNote, onSignIn, onOpenBilling }: ThreadProps) {
  return (
    <ol className="thread" aria-label="Conversation">
      {messages.map((message, index) => {
        if (message.role === 'user') {
          return (
            <li key={message.id} className="question">
              <Question content={message.content} />
            </li>
          )
        }
        const previous = messages[index - 1]
        const question = previous?.role === 'user' ? previous.content : ''
        return (
          <li key={message.id} className="reply">
            <Reply
              question={question}
              message={message}
              onRetry={index === messages.length - 1 && message.retryable !== false ? onRetry : undefined}
              ratings={ratings?.get(message.id)}
              onRate={onRate}
              onNote={onNote}
              onSignIn={onSignIn}
              onOpenBilling={onOpenBilling}
            />
          </li>
        )
      })}
    </ol>
  )
}

/** A question; one too long for the fold opens and closes on a click. */
function Question({ content }: { content: string }) {
  const [long, setLong] = useState(false)
  const [open, setOpen] = useState(false)
  const text = useRef<HTMLHeadingElement>(null)
  const id = useId()

  // Measure once the question has width, and again if it changes. Only the folded height can tell.
  useLayoutEffect(() => {
    const element = text.current
    if (!element || open) return
    const measure = () => setLong(element.scrollHeight > element.clientHeight + 1)
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => observer.disconnect()
  }, [content, open])

  const toggle = () => setOpen((value) => !value)

  return (
    <div
      className="question-bubble"
      data-long={long || undefined}
      data-open={open || undefined}
      onClick={
        long
          ? (event) => {
              // Selecting text in the question is not a request to fold it.
              const selection = getSelection()
              if (selection && !selection.isCollapsed && event.currentTarget.contains(selection.anchorNode)) return
              toggle()
            }
          : undefined
      }
    >
      <h2 id={id} ref={text} className="question-text">
        {content}
      </h2>
      {long && (
        <button
          type="button"
          className="question-toggle"
          aria-expanded={open}
          aria-controls={id}
          aria-label={open ? 'Collapse question' : 'Expand question'}
          onClick={(event) => {
            event.stopPropagation()
            toggle()
          }}
        >
          <ChevronDownIcon />
        </button>
      )}
    </div>
  )
}

interface ReplyProps {
  question: string
  message: Message
  onRetry: (() => void) | undefined
  ratings: AnswerRatings | undefined
  onRate: RateHandler | undefined
  onNote: NoteHandler | undefined
  onSignIn: (() => void) | undefined
  onOpenBilling: (() => void) | undefined
}

const Reply = memo(function Reply({
  question,
  message,
  onRetry,
  ratings,
  onRate,
  onNote,
  onSignIn,
  onOpenBilling,
}: ReplyProps) {
  const { id, content, status, progress, errorStatus } = message

  if (status === 'error') {
    const showBilling = errorStatus === 402 && onOpenBilling
    const showSignIn = (errorStatus === 401 || errorStatus === 403) && onSignIn
    return (
      <div className="reply-error" role="alert">
        <AlertIcon />
        <p>{message.error}</p>
        {showBilling && (
          <a
            href="/billing"
            className="button button-primary"
            onClick={(event) => {
              if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return
              event.preventDefault()
              onOpenBilling()
            }}
          >
            View plans
          </a>
        )}
        {showSignIn && (
          <button type="button" className="button button-primary" onClick={onSignIn}>
            Sign in
          </button>
        )}
        {onRetry && (
          <button type="button" className="button button-quiet" onClick={onRetry}>
            <RetryIcon /> Try again
          </button>
        )}
      </div>
    )
  }

  const waiting = status === 'streaming' && !content
  const actions = status !== 'streaming' && content ? <AnswerActions question={question} content={content} /> : null
  const canRate = Boolean(onRate && onNote && !status && content)

  return (
    <>
      {waiting ? (
        <p className="reply-progress" role="status" aria-live="polite">
          <span className="progress-indicator" aria-hidden="true" />
          <span>{progress || 'Thinking…'}</span>
        </p>
      ) : content ? (
        <Answer content={content} />
      ) : null}
      {(status === 'stopped' || (!waiting && !content)) && (
        <p className="reply-note">{content ? 'Stopped before the answer finished.' : 'Stopped.'}</p>
      )}
      {canRate && onRate && onNote ? (
        <div className="reply-actions">
          <AnswerFeedback
            ratings={ratings}
            onRate={(rating: Rating | null) => onRate(id, rating)}
            onNote={(note) => onNote(id, note)}
            trailing={actions}
          />
        </div>
      ) : actions ? (
        <div className="reply-actions reply-actions-end">{actions}</div>
      ) : null}
    </>
  )
})
