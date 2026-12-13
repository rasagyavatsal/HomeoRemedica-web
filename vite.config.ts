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

function buildNotFoundHtml(): string {
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta name="color-scheme" content="light dark" />
    <title>Page not found · HomeoRemedica</title>
    <style>
      :root { color-scheme: light dark; --bg: #f7f5f0; --fg: #1a1a17; --muted: #5b5a54; --accent: #2f5a40; }
      @media (prefers-color-scheme: dark) {
        :root { --bg: #141412; --fg: #f3f1eb; --muted: #a6a39a; --accent: #92b99c; }
      }
      :root[data-theme="dark"] { --bg: #141412; --fg: #f3f1eb; --muted: #a6a39a; --accent: #92b99c; }
      :root[data-theme="light"] { --bg: #f7f5f0; --fg: #1a1a17; --muted: #5b5a54; --accent: #2f5a40; }
      body { margin: 0; min-height: 100dvh; display: grid; place-items: center; background: var(--bg); color: var(--fg); font-family: system-ui, -apple-system, sans-serif; padding: 2rem; box-sizing: border-box; }
      main { max-width: 28rem; text-align: center; }
      h1 { font-size: 2rem; font-weight: 500; margin: 0 0 0.75rem; }
      p { color: var(--muted); line-height: 1.6; margin: 0 0 1.5rem; }
      a { color: var(--accent); font-weight: 500; text-underline-offset: 3px; }
    </style>
    <script>
      try {
        const stored = localStorage.getItem('homeoremedica.theme')
        if (stored === 'dark' || stored === 'light') document.documentElement.dataset.theme = stored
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

        const outDir = path.join(distDir, meta.route)
        fs.mkdirSync(outDir, { recursive: true })
        fs.writeFileSync(path.join(outDir, 'index.html'), html, 'utf8')
      }

      fs.writeFileSync(path.join(distDir, '404.html'), buildNotFoundHtml(), 'utf8')
    },
  }
}

export default defineConfig({
  plugins: [react(), tailwindcss(), routeHtmlPlugin()],
  define: {
    __DEMO_VIDEO_SOURCES__: JSON.stringify(detectDemoVideoSources()),
  },
  resolve: {
    alias: {
      '@': path.resolve(rootDir, 'src'),
    },
  },
})
