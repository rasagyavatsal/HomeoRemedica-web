import { describe, expect, it } from 'vitest'
import { greeting, greetingName, salutationAt } from './greetings.ts'

describe('greetings', () => {
  it('picks morning, afternoon, or evening by the hour', () => {
    expect(salutationAt(5)).toBe('Good morning')
    expect(salutationAt(11)).toBe('Good morning')
    expect(salutationAt(12)).toBe('Good afternoon')
    expect(salutationAt(16)).toBe('Good afternoon')
    expect(salutationAt(17)).toBe('Good evening')
    expect(salutationAt(22)).toBe('Good evening')
    expect(salutationAt(4)).toBe('Good evening')
  })

  it('extracts a concise greeting name when provided', () => {
    expect(greetingName(null)).toBeNull()
    expect(greetingName('   ')).toBeNull()
    expect(greetingName('Rasagya')).toBe('Rasagya')
    expect(greetingName('Rasagya Vatsal')).toBe('Rasagya')
    expect(greetingName('Dr. Rasagya Vatsal')).toBe('Dr. Rasagya')
  })

  it('formats the greeting with or without a name', () => {
    expect(greeting(new Date(2026, 0, 1, 8), null)).toBe('Good morning')
    expect(greeting(new Date(2026, 0, 1, 8), 'Rasagya Vatsal')).toBe('Good morning, Rasagya')
    expect(greeting(new Date(2026, 0, 1, 14), 'Alice')).toBe('Good afternoon, Alice')
    expect(greeting(new Date(2026, 0, 1, 20), '  ')).toBe('Good evening')
  })
})
