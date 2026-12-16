import { useCallback, useEffect, useRef, useState } from 'react'

export type Theme = 'light' | 'dark'

const STORAGE_KEY = 'homeoremedica.theme'
const LIGHT_META = '#f7f5f0'
const DARK_META = '#141412'

function readInitialTheme(): Theme {
  if (typeof document === 'undefined') return 'light'
  const current = document.documentElement.dataset.theme
  if (current === 'light' || current === 'dark') return current
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    if (saved === 'light' || saved === 'dark') return saved
  } catch {
    // Ignore storage access failures.
  }
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

function writeThemeToDom(theme: Theme, persist: boolean) {
  const dark = theme === 'dark'
  document.documentElement.dataset.theme = theme
  document.documentElement.classList.toggle('dark', dark)
  for (const meta of document.querySelectorAll('meta[name="theme-color"]')) {
    meta.setAttribute('content', dark ? DARK_META : LIGHT_META)
  }
  if (persist) {
    try {
      localStorage.setItem(STORAGE_KEY, theme)
    } catch {
      // Ignore storage access failures.
    }
  }
}

export function useTheme() {
  const [theme, setTheme] = useState<Theme>(readInitialTheme)
  const themeRef = useRef<Theme>(theme)
  themeRef.current = theme

  useEffect(() => {
    writeThemeToDom(theme, false)
  }, [theme])

  useEffect(() => {
    const query = window.matchMedia('(prefers-color-scheme: dark)')
    const onChange = (event: MediaQueryListEvent) => {
      try {
        if (localStorage.getItem(STORAGE_KEY)) return
      } catch {
        // Follow system if storage is unavailable.
      }
      const next: Theme = event.matches ? 'dark' : 'light'
      writeThemeToDom(next, false)
      setTheme(next)
    }
    query.addEventListener('change', onChange)

    const onStorage = (event: StorageEvent) => {
      if (event.key !== STORAGE_KEY) return
      const next: Theme =
        event.newValue === 'dark' || event.newValue === 'light'
          ? event.newValue
          : query.matches
            ? 'dark'
            : 'light'
      if (next === themeRef.current) return
      writeThemeToDom(next, false)
      setTheme(next)
    }
    window.addEventListener('storage', onStorage)

    return () => {
      query.removeEventListener('change', onChange)
      window.removeEventListener('storage', onStorage)
    }
  }, [])

  const toggleTheme = useCallback(() => {
    const next: Theme = themeRef.current === 'dark' ? 'light' : 'dark'
    writeThemeToDom(next, true)
    setTheme(next)
  }, [])

  return { theme, dark: theme === 'dark', toggleTheme }
}
