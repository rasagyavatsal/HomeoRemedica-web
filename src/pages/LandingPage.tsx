import { ArrowUpRight01Icon } from '@hugeicons/core-free-icons'
import { HugeiconsIcon } from '@hugeicons/react'

import { GlassButton } from '@/components/liquid-glass/glass-button'
import { GlassCard } from '@/components/liquid-glass/glass-card'
import { AndroidShowcase } from '@/components/AndroidShowcase'
import { INCLUDED_BOOKS, PLAY_STORE_URL } from '@/data/content'
import type { Theme } from '@/lib/theme'

interface LandingPageProps {
  theme: Theme
}

export function LandingPage({ theme }: LandingPageProps) {
  return (
    <main className="flex flex-1 min-h-[calc(100dvh-4.75rem)] items-center">

      <section className="mx-auto grid w-full max-w-6xl grid-cols-1 items-center gap-10 px-5 py-8 md:px-8 lg:grid-cols-[minmax(0,1fr)_auto] lg:grid-rows-[1.05fr_0.95fr] lg:gap-x-[clamp(2.5rem,5vw,5rem)] lg:gap-y-8 lg:py-10">
        <div className="flex flex-col items-center text-center lg:col-start-1 lg:row-start-1 lg:items-start lg:self-end lg:text-left">
          <h1 className="font-brand max-w-full text-[clamp(min(2.6rem,12vw),4.8vw,4.2rem)] leading-[1.05] font-semibold tracking-[-0.025em] text-[var(--hr-text)]">
            AI for <em className="text-[var(--hr-accent-text)] italic">Homeopathy</em>
          </h1>
          <p className="mt-4.5 max-w-[34rem] text-lg leading-[1.6] text-[var(--hr-text-muted)]">
            A reference tool for homeopathy doctors and practitioners, built on classical materia
            medica and repertories.
          </p>

          <div className="mt-7 flex flex-col items-center gap-2.5 lg:items-start">
            <GlassButton
              key={theme}
              asChild
              material="tinted"
              size="lg"
              className="h-auto min-h-12 max-w-full !whitespace-normal py-2.5 text-center bg-herb-600 text-white dark:bg-herb-300 dark:text-paper-950"
              icon={<HugeiconsIcon icon={ArrowUpRight01Icon} />}
            >
              <a href={PLAY_STORE_URL} target="_blank" rel="noopener" className="no-underline">
                Download on Google Play
              </a>
            </GlassButton>
            <p className="text-[13px] text-[var(--hr-text-subtle)]">
              Free · Optional sign-in · Zero ads
            </p>
          </div>
        </div>

        <div className="flex justify-center lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:justify-end lg:self-center">
          <AndroidShowcase />
        </div>

        <GlassCard
          key={theme}
          role="region"
          aria-labelledby="books-heading"
          className="mx-auto w-full max-w-[30rem] rounded-[24px] p-5.5 sm:p-6 lg:col-start-1 lg:row-start-2 lg:mx-0 lg:max-w-[38rem] lg:self-start"
        >
          <h2
            id="books-heading"
            className="font-brand text-[1.4rem] leading-[1.2] font-semibold tracking-[-0.015em] text-[var(--hr-text)]"
          >
            Included books &amp; repertories
          </h2>
          <dl className="mt-3 grid grid-cols-1 gap-x-5 gap-y-2 text-[13px] leading-[1.45] sm:grid-cols-[max-content_minmax(0,1fr)]">
            {INCLUDED_BOOKS.map((group) => (
              <div key={group.author} className="contents">
                <dt className="font-medium text-[var(--hr-accent-text)] not-first:mt-2 sm:not-first:mt-0">
                  {group.author}
                </dt>
                <dd className="text-[var(--hr-text-muted)]">{group.works}</dd>
              </div>
            ))}
          </dl>
        </GlassCard>
      </section>
    </main>
  )
}
