import { Moon02Icon, Sun03Icon } from '@hugeicons/core-free-icons'
import { HugeiconsIcon } from '@hugeicons/react'
import type { MouseEvent } from 'react'

import { GlassButton } from '@/components/liquid-glass/glass-button'
import { BrandMark, BrandWordmark } from '@/components/BrandMark'
import type { RoutePath } from '@/lib/router'
import type { Theme } from '@/lib/theme'

interface SiteHeaderProps {
  onNavigate: (to: RoutePath) => void
  theme: Theme
  onToggleTheme: (button: Element) => void
  onWarmThemeSweep: (button: Element) => void
}

export function SiteHeader({
  onNavigate,
  theme,
  onToggleTheme,
  onWarmThemeSweep,
}: SiteHeaderProps) {
  const dark = theme === 'dark'
  const handleHome = (event: MouseEvent<HTMLAnchorElement>) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return
    event.preventDefault()
    onNavigate('/')
  }

  const themeLabel = dark ? 'Switch to light theme' : 'Switch to dark theme'

  return (
    <header className="relative z-20 mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-3 px-5 py-4.5 md:px-8">
      <a
        href="/"
        onClick={handleHome}
        className="inline-flex min-w-0 max-w-full items-center gap-2.5 rounded-lg no-underline outline-none focus-visible:ring-2 focus-visible:ring-[var(--hr-accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--hr-canvas)]"
      >
        <BrandMark />
        <BrandWordmark />
      </a>

      <span data-sweep-keep="" className="inline-flex">
        <GlassButton
          key={theme}
          size="md"
          material="tinted"
          aria-label={themeLabel}
          title={themeLabel}
          className="w-10 !px-0 bg-paper-0 text-paper-900 dark:bg-paper-850 dark:text-paper-100"
          onPointerEnter={(event) => onWarmThemeSweep(event.currentTarget)}
          onClick={(event) => onToggleTheme(event.currentTarget)}
        >
          <HugeiconsIcon icon={dark ? Sun03Icon : Moon02Icon} />
        </GlassButton>
      </span>
    </header>
  )
}
