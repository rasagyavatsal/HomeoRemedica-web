import type { MouseEvent } from 'react'

import { BrandMark, BrandWordmark } from '@/components/BrandMark'
import { CONTACT_EMAIL } from '@/data/content'
import type { RoutePath } from '@/lib/router'

interface SiteFooterProps {
  onNavigate: (to: RoutePath) => void
}

export function SiteFooter({ onNavigate }: SiteFooterProps) {
  const handleLink = (to: RoutePath) => (event: MouseEvent<HTMLAnchorElement>) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return
    event.preventDefault()
    onNavigate(to)
  }

  const linkClass =
    'rounded-sm text-[var(--hr-text)] no-underline underline-offset-3 hover:underline outline-none focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-[var(--hr-accent)]'

  return (
    <footer className="border-t border-[var(--hr-border)] bg-[var(--hr-surface)] py-7">
      <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-5 px-5 md:px-8">
        <div>
          <a
            href="/"
            onClick={handleLink('/')}
            className="inline-flex items-center gap-2.5 rounded-lg no-underline outline-none focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-[var(--hr-accent)]"
          >
            <BrandMark />
            <BrandWordmark />
          </a>
          <p className="mt-1.5 text-[13px] text-[var(--hr-text-muted)]">
            AI reference tool for classical homoeopathic texts.
          </p>
        </div>

        <nav aria-label="Footer links" className="flex flex-wrap items-center gap-5 text-[13px] font-medium">
          <a href="/billing" onClick={handleLink('/billing')} className={linkClass}>
            Billing
          </a>
          <a href="/privacy" onClick={handleLink('/privacy')} className={linkClass}>
            Privacy Policy
          </a>
          <a href="/terms" onClick={handleLink('/terms')} className={linkClass}>
            Terms of Use
          </a>
          <a href={`mailto:${CONTACT_EMAIL}`} className={linkClass}>
            Contact
          </a>
        </nav>
      </div>
    </footer>
  )
}
