import { useState } from 'react'

import { greeting } from './greetings.ts'
import { LeafIcon } from './icons.tsx'

/** The empty chat: a herb leaf emblem over a greeting for the time of day, picked once as the chat opens. */
export function Welcome() {
  const [line] = useState(() => greeting())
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
