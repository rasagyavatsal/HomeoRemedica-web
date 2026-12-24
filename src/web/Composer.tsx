import { type FormEvent, type KeyboardEvent, type Ref, useEffect, useImperativeHandle, useLayoutEffect, useRef } from 'react'

import type { ChatMode } from './contracts.ts'
import { ArrowUpIcon, CheckIcon, StopIcon } from './icons.tsx'

// The server's limit on one question.
export const MAX_QUESTION_CHARS = 4_000
export const COUNTER_FROM = MAX_QUESTION_CHARS - 500

const MODES: { value: ChatMode; label: string }[] = [
  { value: 'fast', label: 'Fast' },
  { value: 'deep', label: 'Deep' },
]

export interface ComposerHandle {
  focus(): void
}

interface ComposerProps {
  draft: string
  onDraftChange: (value: string) => void
  mode: ChatMode
  onModeChange: (mode: ChatMode) => void
  compact?: boolean
  busy: boolean
  onAsk: (question: string) => void
  onStop: () => void
  onFocus?: (() => void) | undefined
  ref?: Ref<ComposerHandle>
}

/** The question box: Enter sends, Shift+Enter adds a line, with the HomeoLM-1 Fast/Deep toggle. */
export function Composer({
  draft,
  onDraftChange,
  mode,
  onModeChange,
  compact = false,
  busy,
  onAsk,
  onStop,
  onFocus,
  ref,
}: ComposerProps) {
  const field = useRef<HTMLTextAreaElement>(null)
  const mounted = useRef(false)
  useEffect(() => {
    mounted.current = true
  }, [])
  useImperativeHandle(ref, () => ({ focus: () => field.current?.focus() }), [])

  // Grow with the text, up to the height the stylesheet allows.
  useLayoutEffect(() => {
    const element = field.current
    if (!element) return
    element.style.height = 'auto'
    element.style.height = `${element.scrollHeight}px`
  }, [draft])

  const canSend = draft.trim() !== '' && !busy

  function submit(event?: FormEvent) {
    event?.preventDefault()
    if (!canSend) return
    onAsk(draft)
    onDraftChange('')
  }

  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault()
      submit()
    }
  }

  return (
    <form className="composer" onSubmit={submit}>
      <label htmlFor="question" className="visually-hidden">
        Your question
      </label>
      <textarea
        id="question"
        ref={field}
        className="composer-field"
        rows={1}
        value={draft}
        maxLength={MAX_QUESTION_CHARS}
        placeholder={compact ? 'Ask about a remedy or symptom…' : 'Ask about a remedy, symptom or principle…'}
        onChange={(event) => onDraftChange(event.target.value.slice(0, MAX_QUESTION_CHARS))}
        onFocus={() => {
          if (mounted.current) onFocus?.()
        }}
        onKeyDown={onKeyDown}
        autoFocus
      />
      {draft.length >= COUNTER_FROM && (
        <span className="composer-count" aria-live="polite">
          {draft.length.toLocaleString()} / {MAX_QUESTION_CHARS.toLocaleString()}
        </span>
      )}
      <div className="composer-bar">
        <div className="mode-toggle" role="radiogroup" aria-label="Answer mode">
          {MODES.map((option) => {
            const checked = mode === option.value
            return (
              <button
                key={option.value}
                type="button"
                role="radio"
                aria-checked={checked}
                className="mode-option"
                data-selected={checked || undefined}
                disabled={busy}
                onClick={() => {
                  if (!checked) onModeChange(option.value)
                }}
              >
                {checked && <CheckIcon />}
                <span>{option.label}</span>
              </button>
            )
          })}
        </div>
        <div className="composer-actions">
          {busy ? (
            <button type="button" className="send-button send-button-stop" onClick={onStop} aria-label="Stop answering">
              <StopIcon />
            </button>
          ) : (
            <button type="submit" className="send-button" disabled={!canSend} aria-label="Send question">
              <ArrowUpIcon />
            </button>
          )}
        </div>
      </div>
    </form>
  )
}
