import { useCallback, useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'

import { sweepFrom, sweepPage, warmSweep } from '@/components/liquid-glass/glass-sweep'

export type Theme = 'light' | 'dark'

const STORAGE_KEY = 'homeoremedica.theme'
const LIGHT_META = '#f7f5f0'
const DARK_META = '#141412'

// Botanical herb wave: deep forest, brand herb, soft sage, pale mist.
const HERB_SWEEP = ['#1a2d22', '#3d6b4f', '#92b99c', '#dde9df']

// Liquid Glass theme-turn tuning: crisp gather and wave so the sweep clears
// promptly, with glimm's soft band settings kept for the WebGL1 fallback.
const THEME_TURN = {
  gather: 360,
  hold: 1,
  strike: 1,
  snap: 440,
  release: 220,
  letGo: 220,
  run: 1600,
  wake: 0,
  tight: 28,
  curve: 0.12,
  alpha: 1.1,
  brightness: 1.15,
  dim: 1.15,
  swell: 0.15,
  tones: 0,
  soft: 1.2,
  dusk: 0.09,
  wave: {
    travel: 1.65,
    rimFade: 1.45,
    hairlineLinger: 0.2,
    hairlineFade: 1.2,
    particleLife: 1.15,
  },
} as const

// Safety ceiling for clearing the sweep lock if a browser tears down the sweep unexpectedly.
const SWEEP_LOCK_FALLBACK_MS = 3000

function isSweepDomActive(): boolean {
  return Boolean(
    document.documentElement.hasAttribute('data-sweep') ||
      document.querySelector('[data-sweep-band], [data-glass-gather]'),
  )
}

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

  const cancelWarmRef = useRef<(() => void) | null>(null)
  const sweepingRef = useRef(false)
  const keepElRef = useRef<Element | null>(null)
  const restoreFocusRef = useRef(false)
  const finishObserverRef = useRef<MutationObserver | null>(null)
  const finishTimerRef = useRef<number>(0)

  const clearSweepLock = useCallback(() => {
    finishObserverRef.current?.disconnect()
    finishObserverRef.current = null
    if (finishTimerRef.current) {
      window.clearTimeout(finishTimerRef.current)
      finishTimerRef.current = 0
    }
    const keep = keepElRef.current
    const shouldRestoreFocus = restoreFocusRef.current
    sweepingRef.current = false
    keepElRef.current = null
    restoreFocusRef.current = false
    if (shouldRestoreFocus && keep && document.activeElement === document.body) {
      keep.querySelector<HTMLElement>('button')?.focus({ preventScroll: true })
    }
  }, [])

  const watchSweepEnd = useCallback(() => {
    finishObserverRef.current?.disconnect()
    finishObserverRef.current = null

    if (!document.querySelector('[data-sweep-band]')) {
      clearSweepLock()
      return
    }

    const observer = new MutationObserver(() => {
      if (!document.querySelector('[data-sweep-band]')) {
        clearSweepLock()
      }
    })
    observer.observe(document.body, { childList: true })
    finishObserverRef.current = observer
  }, [clearSweepLock])

  useEffect(() => {
    writeThemeToDom(theme, false)
  }, [theme])

  useEffect(() => {
    // Registered on mount (before glass-sweep's own capture listener) so repeated
    // clicks on the theme toggle during an active sweep neither abort the running
    // transition nor trigger an un-animated immediate toggle.
    const guardToggleDuringSweep = (event: Event) => {
      if (!sweepingRef.current) return
      const keep = keepElRef.current
      if (!keep) return

      if (event instanceof PointerEvent || event instanceof MouseEvent) {
        const rect = keep.getBoundingClientRect()
        const hit =
          event.clientX >= rect.left &&
          event.clientX <= rect.right &&
          event.clientY >= rect.top &&
          event.clientY <= rect.bottom
        if (hit) {
          event.preventDefault()
          event.stopImmediatePropagation()
        }
        return
      }

      if (event instanceof KeyboardEvent && (event.key === 'Enter' || event.key === ' ')) {
        const target = event.target instanceof Node ? event.target : null
        if (target && (keep.contains(target) || (restoreFocusRef.current && target === document.body))) {
          event.preventDefault()
          event.stopImmediatePropagation()
        }
      }
    }

    const guardedEvents = ['pointerdown', 'click', 'keydown'] as const
    for (const type of guardedEvents) {
      window.addEventListener(type, guardToggleDuringSweep, { capture: true })
    }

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
      for (const type of guardedEvents) {
        window.removeEventListener(type, guardToggleDuringSweep, { capture: true })
      }
      query.removeEventListener('change', onChange)
      window.removeEventListener('storage', onStorage)
      cancelWarmRef.current?.()
      clearSweepLock()
    }
  }, [clearSweepLock])

  const warmThemeSweep = useCallback((button: Element) => {
    if (sweepingRef.current || isSweepDomActive()) return
    cancelWarmRef.current?.()
    cancelWarmRef.current = warmSweep(button, 'top')
  }, [])

  const toggleTheme = useCallback(
    (button: Element) => {
      if (sweepingRef.current || isSweepDomActive()) return

      const next: Theme = themeRef.current === 'dark' ? 'light' : 'dark'
      const keep = button.closest('[data-sweep-keep]') ?? button
      const hadFocus = Boolean(document.activeElement && keep.contains(document.activeElement))

      const applyTheme = () => {
        flushSync(() => {
          writeThemeToDom(next, true)
          setTheme(next)
        })
      }

      const change = () => {
        applyTheme()
        watchSweepEnd()
      }

      const played = sweepPage({
        ...sweepFrom(button, 'top'),
        colors: HERB_SWEEP,
        tune: THEME_TURN,
        work: Promise.resolve(),
        change,
      })

      if (played) {
        sweepingRef.current = true
        keepElRef.current = keep
        restoreFocusRef.current = hadFocus
        finishTimerRef.current = window.setTimeout(clearSweepLock, SWEEP_LOCK_FALLBACK_MS)
        return
      }

      if (!isSweepDomActive()) {
        applyTheme()
        if (hadFocus && document.activeElement === document.body) {
          keep.querySelector<HTMLElement>('button')?.focus({ preventScroll: true })
        }
      }
    },
    [clearSweepLock, watchSweepEnd],
  )

  return { theme, dark: theme === 'dark', toggleTheme, warmThemeSweep }
}
