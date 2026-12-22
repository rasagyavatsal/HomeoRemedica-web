import { memo, useEffect, useState } from 'react'
import type { Components } from 'react-markdown'

import { version } from '../../package.json'
import { CheckIcon, CopyIcon, FlagIcon, ShareIcon } from './icons.tsx'
import { Markdown } from './Markdown.tsx'

export const REPORT_EMAIL = 'vatsalrasagya1@gmail.com'
const MAX_MAILTO_CONTENT_CHARS = 1_500

// Defined once so streamed updates reuse component instances instead of remounting them.
const components: Components = {
  a({ href, children }) {
    if (!href) return <>{children}</>
    return (
      <a href={href} target="_blank" rel="noreferrer">
        {children}
      </a>
    )
  },
  img: () => null,
  table({ children }) {
    return (
      <div className="table-scroll">
        <table>{children}</table>
      </div>
    )
  },
}

interface AnswerProps {
  content: string
}

/** An answer's Markdown (including GFM tables); raw HTML is dropped by react-markdown. */
export const Answer = memo(function Answer({ content }: AnswerProps) {
  return (
    <div className="prose">
      <Markdown components={components}>{content}</Markdown>
    </div>
  )
})

function reportHref(question: string, answer: string): string {
  const clip = (text: string) =>
    text.length > MAX_MAILTO_CONTENT_CHARS ? `${text.slice(0, MAX_MAILTO_CONTENT_CHARS).trimEnd()}…` : text
  const subject = 'Report: HomeoRemedica answer'
  const body =
    'What is wrong with this answer?\n\n\n' +
    `---\nQuestion:\n${clip(question)}\n\nAnswer:\n${clip(answer)}\n\nWeb version ${version}`
  return `mailto:${REPORT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`
}

interface AnswerActionsProps {
  question: string
  content: string
}

/** Copy, Share (when supported by the browser), and Report actions under a finished or stopped answer. */
export function AnswerActions({ question, content }: AnswerActionsProps) {
  const [copied, setCopied] = useState(false)
  const canShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function'

  useEffect(() => {
    if (!copied) return
    const timer = window.setTimeout(() => setCopied(false), 1600)
    return () => window.clearTimeout(timer)
  }, [copied])

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(content)
      setCopied(true)
    } catch {
      // Ignore clipboard permission denials.
    }
  }

  const share = async () => {
    try {
      await navigator.share({ title: 'HomeoRemedica answer', text: content })
    } catch {
      // Dismissing the share sheet is not an error.
    }
  }

  return (
    <div className="answer-actions" role="group" aria-label="Answer actions">
      <button
        type="button"
        className="icon-button answer-action"
        onClick={() => void copy()}
        aria-label={copied ? 'Copied' : 'Copy answer'}
        title={copied ? 'Copied' : 'Copy answer'}
      >
        {copied ? <CheckIcon /> : <CopyIcon />}
      </button>
      {canShare && (
        <button
          type="button"
          className="icon-button answer-action"
          onClick={() => void share()}
          aria-label="Share answer"
          title="Share answer"
        >
          <ShareIcon />
        </button>
      )}
      <a
        href={reportHref(question, content)}
        className="icon-button answer-action"
        aria-label="Report answer"
        title="Report answer"
      >
        <FlagIcon />
      </a>
    </div>
  )
}
