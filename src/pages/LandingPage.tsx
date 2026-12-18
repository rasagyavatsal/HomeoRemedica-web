import { ArrowUpRight01Icon } from '@hugeicons/core-free-icons'
import { HugeiconsIcon } from '@hugeicons/react'

import { AndroidShowcase } from '@/components/AndroidShowcase'
import { PLAY_STORE_URL } from '@/data/content'

export function LandingPage() {
  return (
    <main className="flex flex-1 min-h-[calc(100dvh-4.75rem)] items-center">
      <section className="mx-auto grid w-full max-w-6xl grid-cols-1 items-center gap-10 px-5 py-8 md:px-8 lg:grid-cols-[minmax(0,1fr)_auto] lg:gap-[clamp(2.5rem,5vw,5rem)] lg:py-10">
        <div className="flex flex-col items-center text-center lg:items-start lg:text-left">
          <h1 className="font-brand max-w-full text-[clamp(min(2.6rem,12vw),4.8vw,4.2rem)] leading-[1.05] font-semibold tracking-[-0.025em] text-[var(--hr-text)]">
            AI for <span className="text-[var(--hr-accent-text)] italic">Homeopathy</span>
          </h1>
          <p className="mt-4.5 max-w-[34rem] text-lg leading-[1.6] text-[var(--hr-text-muted)]">
            A reference tool for homeopathy doctors and practitioners, built on classical materia
            medica and repertories.
          </p>

          <div className="mt-7 flex flex-col items-center gap-2.5 lg:items-start">
            <a
              href={PLAY_STORE_URL}
              target="_blank"
              rel="noopener"
              className="group inline-flex min-h-12 max-w-full cursor-pointer items-center justify-center gap-2 rounded-[10px] bg-[var(--hr-accent)] px-5.5 py-2.5 text-center text-[15px] font-semibold text-[var(--hr-text-on-accent)] no-underline transition-[background-color,transform] duration-150 hover:bg-[var(--hr-accent-hover)] active:scale-[0.98] motion-reduce:transition-none motion-reduce:active:scale-100 outline-none focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-[var(--hr-accent)] forced-colors:border forced-colors:border-[ButtonText]"
            >
              <span>Download on Google Play</span>
              <HugeiconsIcon
                icon={ArrowUpRight01Icon}
                className="size-[18px] shrink-0 transition-transform duration-150 group-hover:translate-x-[1.5px] group-hover:-translate-y-[1.5px] motion-reduce:transition-none motion-reduce:group-hover:translate-0"
              />
            </a>
            <p className="text-[13px] text-[var(--hr-text-subtle)]">
              Free · Optional sign-in · Zero ads
            </p>
          </div>
        </div>

        <div className="flex justify-center lg:justify-end">
          <AndroidShowcase />
        </div>
      </section>
    </main>
  )
}
