/** react-markdown + remark-gfm in its own chunk so the initial chat load stays fast. */

import { Suspense, lazy } from 'react'
import type { Options } from 'react-markdown'

const load = async () => {
  const [{ default: ReactMarkdown }, { default: remarkGfm }] = await Promise.all([
    import('react-markdown'),
    import('remark-gfm'),
  ])
  return {
    default: function GfmMarkdown(props: Options) {
      return <ReactMarkdown remarkPlugins={[remarkGfm, ...(props.remarkPlugins ?? [])]} {...props} />
    },
  }
}

const LazyMarkdown = lazy(load)

// Fetch it once the page has loaded, so it is normally ready before the first answer arrives.
if (typeof document !== 'undefined') {
  if (document.readyState === 'complete') void load()
  else window.addEventListener('load', () => void load(), { once: true })
}

/** Markdown with GFM table support, shown as plain text until the renderer has loaded. */
export function Markdown(props: Options) {
  return (
    <Suspense fallback={<div className="markdown-pending">{props.children}</div>}>
      <LazyMarkdown {...props} />
    </Suspense>
  )
}
