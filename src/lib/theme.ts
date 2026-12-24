import { useCallback, useEffect, useState } from 'react'

import { readMigratedStorage, writeStorage } from './storage.ts'

export type ThemeChoice = 'system' | 'light' | 'dark'
export type ResolvedTheme = 'light' | 'dark'

export const THEME_CHOICES: readonly ThemeChoice[] = ['system', 'light', 'dark']
export const THEME_STORAGE_KEY = 'HomeoRemedica.theme'
const LEGACY_THEME_STORAGE_KEY = 'homeoremedica.theme'

const LIGHT_META = '#f7f5f0'
const DARK_META = '#141412'

function prefersDark(): boolean {
  return typeof window !== 'undefined' && (window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false)
}

export function savedThemeChoice(): ThemeChoice {
  try {
    const value = readMigratedStorage(localStorage, THEME_STORAGE_KEY, LEGACY_THEME_STORAGE_KEY)
    return THEME_CHOICES.includes(value as ThemeChoice) ? (value as ThemeChoice) : 'system'
  } catch {
    return 'system'
  }
}

export function resolveTheme(choice: ThemeChoice): ResolvedTheme {
  return choice === 'system' ? (prefersDark() ? 'dark' : 'light') : choice
}

function writeThemeToDom(choice: ThemeChoice, persist: boolean) {
  const root = document.documentElement
  const dark = resolveTheme(choice) === 'dark'
  if (choice === 'system') delete root.dataset.theme
  else root.dataset.theme = choice
  root.classList.toggle('dark', dark)
  for (const meta of document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')) {
    meta.content =
      choice === 'system' ? (meta.media.includes('dark') ? DARK_META : LIGHT_META) : dark ? DARK_META : LIGHT_META
  }
  if (persist) {
    try {
      writeStorage(localStorage, THEME_STORAGE_KEY, choice === 'system' ? null : choice, LEGACY_THEME_STORAGE_KEY)
    } catch {
      // Ignore storage access failures.
    }
  }
}

function swapThemeWithoutTransitions(update: () => void) {
  const root = document.documentElement
  root.dataset.themeSwitching = ''
  update()
  void root.offsetHeight
  delete root.dataset.themeSwitching
}

/** Apply `choice` immediately, crossfading with View Transitions where supported and no modal dialog is open. */
export function applyTheme(choice: ThemeChoice): void {
  const update = () => writeThemeToDom(choice, false)
  const still = typeof window !== 'undefined' && (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false)
  const hasModal = typeof document !== 'undefined' && document.querySelector('dialog[open]') !== null
  if (typeof document.startViewTransition === 'function' && !still && !hasModal) {
    document.startViewTransition(update).ready.catch(() => {})
  } else {
    swapThemeWithoutTransitions(update)
  }
  try {
    writeStorage(localStorage, THEME_STORAGE_KEY, choice === 'system' ? null : choice, LEGACY_THEME_STORAGE_KEY)
  } catch {
    // Ignore storage access failures.
  }
}

export function useTheme() {
  const [choice, setChoiceState] = useState<ThemeChoice>(savedThemeChoice)
  const [systemDark, setSystemDark] = useState<boolean>(prefersDark)

  const setTheme = useCallback((next: ThemeChoice) => {
    applyTheme(next)
    setChoiceState(next)
  }, [])

  const cycleTheme = useCallback(() => {
    setChoiceState((current) => {
      const next = THEME_CHOICES[(THEME_CHOICES.indexOf(current) + 1) % THEME_CHOICES.length]!
      applyTheme(next)
      return next
    })
  }, [])

  const toggleTheme = useCallback(() => {
    setChoiceState((current) => {
      const next: ResolvedTheme = resolveTheme(current) === 'dark' ? 'light' : 'dark'
      applyTheme(next)
      return next
    })
  }, [])

  useEffect(() => {
    writeThemeToDom(choice, false)
  }, [choice, systemDark])

  useEffect(() => {
    const query = window.matchMedia?.('(prefers-color-scheme: dark)')
    const onChange = (event: MediaQueryListEvent) => setSystemDark(event.matches)
    query?.addEventListener('change', onChange)

    const onStorage = (event: StorageEvent) => {
      if (event.key !== THEME_STORAGE_KEY) return
      const next: ThemeChoice = THEME_CHOICES.includes(event.newValue as ThemeChoice)
        ? (event.newValue as ThemeChoice)
        : 'system'
      writeThemeToDom(next, false)
      setChoiceState(next)
    }
    window.addEventListener('storage', onStorage)

    return () => {
      query?.removeEventListener('change', onChange)
      window.removeEventListener('storage', onStorage)
    }
  }, [])

  const resolvedTheme: ResolvedTheme = choice === 'system' ? (systemDark ? 'dark' : 'light') : choice
  return { theme: choice, resolvedTheme, dark: resolvedTheme === 'dark', setTheme, cycleTheme, toggleTheme }
}
