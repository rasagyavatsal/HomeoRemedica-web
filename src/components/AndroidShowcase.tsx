import { useEffect, useRef, useState } from 'react'

export function AndroidShowcase() {
  const hasDemoVideo = __DEMO_VIDEO_SOURCES__.length > 0
  const [videoReady, setVideoReady] = useState(false)
  const videoRef = useRef<HTMLVideoElement | null>(null)

  useEffect(() => {
    if (!hasDemoVideo) return
    const video = videoRef.current
    if (!video) return
    const reveal = () => {
      if (video.videoWidth > 0) setVideoReady(true)
    }
    video.addEventListener('loadedmetadata', reveal)
    if (video.readyState >= 1) reveal()
    return () => video.removeEventListener('loadedmetadata', reveal)
  }, [hasDemoVideo])

  return (
    <div
      className="w-[min(100%,20rem)] rounded-[2.5rem] bg-[var(--hr-phone-bezel)] p-[0.7rem] md:w-[clamp(18rem,26vw,20rem)]"
      style={{
        boxShadow: '0 20px 48px rgb(26 26 23 / 0.14), inset 0 0 0 1.5px var(--hr-phone-rim)',
      }}
    >
      <div className="relative flex w-full flex-col overflow-hidden rounded-[1.75rem] bg-[var(--hr-phone-bg)] text-left text-[var(--hr-text)]">
        {hasDemoVideo && (
          <video
            ref={videoRef}
            className={`absolute inset-0 z-10 size-full bg-black object-cover transition-opacity duration-200 ${
              videoReady ? 'pointer-events-auto opacity-100' : 'pointer-events-none opacity-0'
            }`}
            controls
            playsInline
            preload="metadata"
            poster={__DEMO_POSTER__}
            hidden={!videoReady}
            tabIndex={videoReady ? undefined : -1}
            aria-hidden={!videoReady}
            aria-label="HomeoRemedica walkthrough on Android"
          >
            {__DEMO_VIDEO_SOURCES__.map((source) => (
              <source key={source.src} src={source.src} type={source.type} />
            ))}
          </video>
        )}

        <div
          className={`flex aspect-[9/19] w-full flex-col ${videoReady ? 'invisible' : 'visible'}`}
          role={videoReady ? undefined : 'img'}
          aria-label={videoReady ? undefined : 'HomeoRemedica Android app preview'}
          aria-hidden={videoReady || undefined}
        >
          <div className="flex items-center justify-between bg-[var(--hr-phone-surface)] px-4 pt-2.5 pb-1.5 text-xs tabular-nums text-[var(--hr-text-muted)]">
            <span>9:30</span>
            <span className="size-2.5 rounded-full bg-[#0d0d0c] shadow-[inset_0_0_0_1px_rgb(255_255_255/0.14)]" />
            <span>5G</span>
          </div>

          <div className="flex items-center gap-2.5 border-b border-[var(--hr-border)] bg-[var(--hr-phone-surface)] px-4 pt-1 pb-2.5 text-xs font-medium">
            <svg aria-hidden="true" className="size-3.5 text-[var(--hr-text-muted)]" viewBox="0 0 16 16">
              <path stroke="currentColor" strokeWidth="1.5" d="M1 3h14M1 8h14M1 13h14" />
            </svg>
            <span className="truncate text-[var(--hr-text)]">Compare Bryonia and Rhus tox</span>
          </div>

          <div className="flex flex-1 flex-col gap-3 px-4.5 py-4 text-[13px] leading-[1.5]">
            <div className="max-w-[86%] self-end rounded-2xl rounded-br-[4px] bg-[var(--hr-phone-bubble)] px-3 py-2 leading-[1.4] text-[var(--hr-text)]">
              Compare Bryonia and Rhus tox for joint pains
            </div>

            <div className="font-brand flex flex-col gap-1 text-sm">
              <div className="font-semibold text-[var(--hr-text)]">Boericke’s Materia Medica</div>
              <p>
                <strong className="font-semibold">Bryonia:</strong> Stitching, tearing joint pains
                worse from least motion; better from rest and pressure{' '}
                <span className="font-sans inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-[4px] border border-[var(--hr-accent-border)] bg-[var(--hr-accent-soft)] px-1 text-xs leading-none font-semibold text-[var(--hr-accent-text)]">
                  1
                </span>
                .
              </p>
              <p>
                <strong className="font-semibold">Rhus tox:</strong> Stiff and painful on first
                movement, relieved by continued motion and warmth{' '}
                <span className="font-sans inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-[4px] border border-[var(--hr-accent-border)] bg-[var(--hr-accent-soft)] px-1 text-xs leading-none font-semibold text-[var(--hr-accent-text)]">
                  2
                </span>
                .
              </p>
            </div>

            <div className="font-brand flex flex-col gap-1 text-sm">
              <div className="font-semibold text-[var(--hr-text)]">Allen’s Keynotes</div>
              <p>
                Bryonia lies on the painful side{' '}
                <span className="font-sans inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-[4px] border border-[var(--hr-accent-border)] bg-[var(--hr-accent-soft)] px-1 text-xs leading-none font-semibold text-[var(--hr-accent-text)]">
                  3
                </span>
                ; Rhus tox grows restless from stiffness{' '}
                <span className="font-sans inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-[4px] border border-[var(--hr-accent-border)] bg-[var(--hr-accent-soft)] px-1 text-xs leading-none font-semibold text-[var(--hr-accent-text)]">
                  4
                </span>
                .
              </p>
            </div>

            <span className="inline-flex self-start rounded-full border border-[var(--hr-border)] bg-[var(--hr-phone-surface)] px-3 py-1 text-xs font-medium text-[var(--hr-text)]">
              6 references
            </span>
          </div>

          <div className="bg-[var(--hr-phone-bg)] pt-2 pb-2.5">
            <span className="mx-auto block h-1 w-21 rounded-full bg-[var(--hr-border-strong)]" />
          </div>
        </div>
      </div>
    </div>
  )
}
