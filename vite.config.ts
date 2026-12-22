import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'

const rootDir = path.dirname(fileURLToPath(import.meta.url))

interface RouteMeta {
  route: string
  title: string
  description: string
  canonical: string
}

const EXTRA_ROUTES: RouteMeta[] = [
  {
    route: 'billing',
    title: 'Plans & Billing · HomeoRemedica',
    description: 'Manage your HomeoRemedica Free or Pro subscription.',
    canonical: 'https://homeoremedica.com/billing',
  },
  {
    route: 'privacy',
    title: 'Privacy Policy · HomeoRemedica',
    description: 'Privacy Policy for HomeoRemedica.',
    canonical: 'https://homeoremedica.com/privacy',
  },
  {
    route: 'terms',
    title: 'Terms of Use · HomeoRemedica',
    description: 'Terms of Use for HomeoRemedica.',
    canonical: 'https://homeoremedica.com/terms',
  },
]

const DEMO_VIDEOS = [
  { file: 'demo.mp4', type: 'video/mp4' },
  { file: 'demo.webm', type: 'video/webm' },
] as const

function detectDemoVideoSources() {
  return DEMO_VIDEOS.filter(({ file }) =>
    fs.existsSync(path.join(rootDir, 'public', 'media', file)),
  ).map(({ file, type }) => ({ src: `/media/${file}`, type }))
}

// A video poster is an isolated image and cannot load the page's web font.
function demoPoster(): string {
  const svg = fs.readFileSync(path.join(rootDir, 'src/components/poster-demo.svg'), 'utf8')
  const font = fs.readFileSync(path.join(rootDir, 'public/fonts/manrope-latin-wght-normal.woff2'))
  return 'data:image/svg+xml,' + encodeURIComponent(svg.replace('__MANROPE__', font.toString('base64')))
}

const FAVICON_HREF =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Crect width='24' height='24' rx='6' fill='%233d6b4f'/%3E%3Cpath d='M5.35 19.5Q5.06 19.5 5.06 19.29Q5.06 19.06 5.48 19L5.9 18.94Q6.35 18.88 6.53 18.72Q6.71 18.56 6.79 18.12L9.62 5.88Q9.73 5.44 9.62 5.29Q9.52 5.15 9.1 5.06L8.69 4.98Q8.42 4.92 8.42 4.75Q8.42 4.5 8.79 4.5H12.54Q12.83 4.5 12.83 4.73Q12.83 4.96 12.46 5L11.96 5.06Q11.5 5.12 11.33 5.29Q11.17 5.46 11.06 5.9L9.85 11.12Q9.79 11.42 10.08 11.42H14.21Q14.5 11.42 14.56 11.12L15.77 5.9Q15.88 5.46 15.77 5.29Q15.67 5.12 15.25 5.06L14.79 5Q14.5 4.98 14.5 4.75Q14.5 4.5 14.9 4.5H18.65Q18.94 4.5 18.94 4.71Q18.94 4.94 18.52 5L18.1 5.06Q17.65 5.12 17.48 5.28Q17.31 5.44 17.21 5.88L14.38 18.12Q14.29 18.56 14.39 18.71Q14.48 18.85 14.9 18.94L15.31 19.02Q15.58 19.08 15.58 19.25Q15.58 19.5 15.21 19.5H11.46Q11.17 19.5 11.17 19.27Q11.17 19.04 11.54 19L12.04 18.94Q12.5 18.88 12.68 18.71Q12.85 18.54 12.94 18.1L14.27 12.33Q14.33 12.04 14.06 12.04H9.94Q9.62 12.04 9.56 12.33L8.23 18.1Q8.15 18.54 8.24 18.71Q8.33 18.88 8.75 18.94L9.21 19Q9.5 19.02 9.5 19.25Q9.5 19.5 9.1 19.5Z' fill='%23fff'/%3E%3C/svg%3E"

function buildNotFoundHtml(): string {
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <link rel="stylesheet" href="/fonts/manrope.css" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta name="theme-color" content="#f7f5f0" media="(prefers-color-scheme: light)" />
    <meta name="theme-color" content="#141412" media="(prefers-color-scheme: dark)" />
    <meta name="color-scheme" content="light dark" />
    <link rel="icon" href="${FAVICON_HREF}" />
    <title>Page not found · HomeoRemedica</title>
    <style>
      :root { color-scheme: light dark; --bg: #f7f5f0; --fg: #1a1a17; --muted: #5b5a54; --accent: #2f5a40; }
      @media (prefers-color-scheme: dark) {
        :root { --bg: #141412; --fg: #f3f1eb; --muted: #a6a39a; --accent: #92b99c; }
      }
      :root[data-theme="dark"] { --bg: #141412; --fg: #f3f1eb; --muted: #a6a39a; --accent: #92b99c; }
      :root[data-theme="light"] { --bg: #f7f5f0; --fg: #1a1a17; --muted: #5b5a54; --accent: #2f5a40; }
      body { margin: 0; min-height: 100dvh; display: grid; place-items: center; background: var(--bg); color: var(--fg); padding: 2rem; box-sizing: border-box; }
      main { max-width: 28rem; text-align: center; }
      h1 { font-size: 2rem; font-weight: 500; margin: 0 0 0.75rem; }
      p { color: var(--muted); line-height: 1.6; margin: 0 0 1.5rem; }
      a { color: var(--accent); font-weight: 500; text-underline-offset: 3px; }
    </style>
    <script>
      try {
        const stored = localStorage.getItem('homeoremedica.theme')
        const dark = stored === 'dark' || (stored !== 'light' && matchMedia('(prefers-color-scheme: dark)').matches)
        if (stored === 'dark' || stored === 'light') document.documentElement.dataset.theme = stored
        for (const meta of document.querySelectorAll('meta[name="theme-color"]')) {
          meta.content = dark ? '#141412' : '#f7f5f0'
        }
      } catch {}
    </script>
  </head>
  <body>
    <main>
      <h1>Page not found</h1>
      <p>The page you requested does not exist on HomeoRemedica.</p>
      <a href="/">Return to HomeoRemedica</a>
    </main>
  </body>
</html>
`
}

function routeHtmlPlugin(): Plugin {
  return {
    name: 'homeoremedica-route-html',
    closeBundle() {
      const distDir = path.resolve(rootDir, 'dist')
      const indexPath = path.join(distDir, 'index.html')
      if (!fs.existsSync(indexPath)) return
      const template = fs.readFileSync(indexPath, 'utf8')

      for (const meta of EXTRA_ROUTES) {
        const html = template
          .replace(/<title>[^<]*<\/title>/, `<title>${meta.title}</title>`)
          .replace(
            /<meta\s+name="description"\s+content="[^"]*"\s*\/?>/,
            `<meta name="description" content="${meta.description}" />`,
          )
          .replace(
            /<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/,
            `<meta property="og:title" content="${meta.title}" />`,
          )
          .replace(
            /<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/,
            `<meta property="og:description" content="${meta.description}" />`,
          )
          .replace(
            /<meta\s+property="og:url"\s+content="[^"]*"\s*\/?>/,
            `<meta property="og:url" content="${meta.canonical}" />`,
          )
          .replace(
            /<link\s+rel="canonical"\s+href="[^"]*"\s*\/?>/,
            `<link rel="canonical" href="${meta.canonical}" />`,
          )
          .replace(
            /<noscript>[\s\S]*?<\/noscript>/,
            `<noscript><main style="max-width:42rem;margin:4rem auto;padding:0 1.5rem;line-height:1.6;"><h1>${meta.title}</h1><p>${meta.description}</p><p>Enable JavaScript to read the full ${meta.title.split(' · ')[0]} or <a href="/">return to HomeoRemedica</a> · <a href="mailto:rasagyavatsal16@gmail.com">Contact</a>.</p></main></noscript>`,
          )

        const outDir = path.join(distDir, meta.route)
        fs.mkdirSync(outDir, { recursive: true })
        fs.writeFileSync(path.join(outDir, 'index.html'), html, 'utf8')
      }

      fs.writeFileSync(path.join(distDir, '404.html'), buildNotFoundHtml(), 'utf8')
    },
  }
}

const videos = detectDemoVideoSources()

export default defineConfig({
  plugins: [react(), tailwindcss(), routeHtmlPlugin()],
  define: {
    __DEMO_VIDEO_SOURCES__: JSON.stringify(videos),
    __DEMO_POSTER__: JSON.stringify(videos.length ? demoPoster() : ''),
  },
  resolve: {
    alias: {
      '@': path.resolve(rootDir, 'src'),
    },
  },
})
