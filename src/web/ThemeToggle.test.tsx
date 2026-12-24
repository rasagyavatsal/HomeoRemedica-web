import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { applyTheme } from '@/lib/theme'
import { ThemeToggle } from './ThemeToggle.tsx'

beforeEach(() => {
  localStorage.clear()
  delete document.documentElement.dataset.theme
  document.documentElement.classList.remove('dark')
})

describe('theme toggle', () => {
  it('steps through system, light and dark, syncs .dark class, and remembers the choice', async () => {
    render(<ThemeToggle />)
    const root = document.documentElement

    await userEvent.click(screen.getByRole('button', { name: 'System theme' }))
    expect(root.dataset.theme).toBe('light')
    expect(root.classList.contains('dark')).toBe(false)
    expect(localStorage.getItem('HomeoRemedica.theme')).toBe('light')

    await userEvent.click(screen.getByRole('button', { name: 'Light theme' }))
    expect(root.dataset.theme).toBe('dark')
    expect(root.classList.contains('dark')).toBe(true)

    await userEvent.click(screen.getByRole('button', { name: 'Dark theme' }))
    expect(root.dataset.theme).toBeUndefined()
    expect(localStorage.getItem('HomeoRemedica.theme')).toBeNull()
  })

  it('starts from the saved theme and syncs storage events across tabs', () => {
    localStorage.setItem('HomeoRemedica.theme', 'dark')
    render(<ThemeToggle />)
    expect(screen.getByRole('button', { name: 'Dark theme' })).toBeInTheDocument()

    act(() => {
      window.dispatchEvent(new StorageEvent('storage', { key: 'HomeoRemedica.theme', newValue: 'light' }))
    })
    expect(screen.getByRole('button', { name: 'Light theme' })).toBeInTheDocument()
    expect(document.documentElement.dataset.theme).toBe('light')
  })

  it('migrates a legacy saved theme key on load', () => {
    localStorage.setItem('homeoremedica.theme', 'dark')
    render(<ThemeToggle />)
    expect(screen.getByRole('button', { name: 'Dark theme' })).toBeInTheDocument()
    expect(localStorage.getItem('HomeoRemedica.theme')).toBe('dark')
    expect(localStorage.getItem('homeoremedica.theme')).toBeNull()
  })

  it('skips view transitions when a modal dialog is open', () => {
    const startViewTransition = vi.fn(() => ({ ready: Promise.resolve() }))
    Object.defineProperty(document, 'startViewTransition', { value: startViewTransition, configurable: true })
    const dialog = document.createElement('dialog')
    dialog.setAttribute('open', '')
    document.body.appendChild(dialog)
    try {
      applyTheme('dark')
      expect(startViewTransition).not.toHaveBeenCalled()
      expect(document.documentElement.dataset.theme).toBe('dark')
      expect(document.documentElement.dataset.themeSwitching).toBeUndefined()
    } finally {
      dialog.remove()
      delete (document as { startViewTransition?: unknown }).startViewTransition
    }
  })
})
