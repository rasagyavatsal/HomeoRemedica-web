import { expect, it } from 'vitest'

import { type Message, savedMessages, titleFrom } from './conversation.ts'
import { citation } from './test/fakes.ts'

it('titles a chat with the first line of its question, shortened', () => {
  expect(titleFrom('  What   is\nPulsatilla? ')).toBe('What is Pulsatilla?')
  expect(titleFrom('x'.repeat(100))).toHaveLength(80)
})

it('saves answered and stopped turns (preserving stopped status) but not failed ones', () => {
  const messages: Message[] = [
    { id: 0, role: 'user', content: 'First?' },
    { id: 1, role: 'assistant', content: 'Answer.', sources: [citation(1)] },
    { id: 2, role: 'user', content: 'Failed?' },
    { id: 3, role: 'assistant', content: '', status: 'error', error: 'Down.' },
    { id: 4, role: 'user', content: 'Stopped?' },
    { id: 5, role: 'assistant', content: 'Part', status: 'stopped' },
  ]

  expect(savedMessages(messages)).toEqual([
    { id: 0, role: 'user', content: 'First?' },
    { id: 1, role: 'assistant', content: 'Answer.', sources: [citation(1)] },
    { id: 4, role: 'user', content: 'Stopped?' },
    { id: 5, role: 'assistant', content: 'Part', status: 'stopped' },
  ])
})
