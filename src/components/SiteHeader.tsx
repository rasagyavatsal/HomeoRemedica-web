import { Moon02Icon, Sun03Icon } from '@hugeicons/core-free-icons'
import { HugeiconsIcon } from '@hugeicons/react'
import type { MouseEvent } from 'react'

import { BrandMark, BrandWordmark } from '@/components/BrandMark'
import type { RoutePath } from '@/lib/router'
import type { ResolvedTheme } from '@/lib/theme'

interface SiteHeaderProps {
  onNavigate: (to: RoutePath) => void
  theme: ResolvedTheme
  onToggleTheme: () => void
}

export function SiteHeader({ onNavigate, theme, onToggleTheme }: SiteHeaderProps) {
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
        className="inline-flex min-w-0 max-w-full items-center gap-2.5 rounded-lg no-underline outline-none focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-[var(--hlm-accent)]"
      >
        <BrandMark />
        <BrandWordmark />
      </a>

      <button
        type="button"
        aria-label={themeLabel}
        title={themeLabel}
        onClick={onToggleTheme}
        className="inline-flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-[10px] border border-[var(--hlm-border)] bg-[var(--hlm-surface-raised)] text-[var(--hlm-text)] transition-colors hover:border-[var(--hlm-border-strong)] hover:bg-[var(--hlm-surface-sunken)] outline-none focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-[var(--hlm-accent)] forced-colors:border-[ButtonText] [&_svg]:size-4.5"
      >
        <HugeiconsIcon icon={dark ? Sun03Icon : Moon02Icon} />
      </button>
    </header>
  )
}
