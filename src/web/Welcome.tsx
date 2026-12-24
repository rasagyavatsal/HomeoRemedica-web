import { useState } from 'react'

import { greeting } from './greetings.ts'
import { LeafIcon } from './icons.tsx'

/** The empty chat: a herb leaf emblem over a time-of-day greeting, personalized with the reader's name when signed in. */
export function Welcome({ name }: { name?: string | null }) {
  const [openedAt] = useState(() => new Date())
  const line = greeting(openedAt, name)
  return (
    <div className="welcome">
      <div className="welcome-emblem" aria-hidden="true">
        <LeafIcon />
      </div>
      <h1 className="tagline">
        <span className="tagline-text">{line}</span>
      </h1>
    </div>
  )
}
