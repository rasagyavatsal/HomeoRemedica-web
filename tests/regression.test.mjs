import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const distDir = path.join(rootDir, 'dist')

function readDist(relPath) {
  const fullPath = path.join(distDir, relPath)
  assert.ok(fs.existsSync(fullPath), `Expected built file ${relPath} to exist`)
  return fs.readFileSync(fullPath, 'utf8')
}

test('route HTML files exist with matching SEO metadata and noscript fallback', () => {
  const routes = [
    {
      file: 'index.html',
      title: 'HomeoRemedica — AI for Homeopathy',
      canonical: 'https://homeoremedica.com',
    },
    {
      file: 'billing/index.html',
      title: 'Plans &amp; Billing · HomeoRemedica',
      canonical: 'https://homeoremedica.com/billing',
    },
    {
      file: 'privacy/index.html',
      title: 'Privacy Policy · HomeoRemedica',
      canonical: 'https://homeoremedica.com/privacy',
    },
    {
      file: 'terms/index.html',
      title: 'Terms of Use · HomeoRemedica',
      canonical: 'https://homeoremedica.com/terms',
    },
  ]

  for (const r of routes) {
    const html = readDist(r.file)
    assert.match(html, new RegExp(`<title>${r.title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}</title>`))
    assert.match(html, new RegExp(`<meta property="og:title" content="${r.title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}" />`))
    assert.match(html, new RegExp(`<meta property="og:url" content="${r.canonical}" />`))
    assert.match(html, new RegExp(`<link rel="canonical" href="${r.canonical}" />`))
    assert.match(html, /<noscript>[\s\S]*HomeoRemedica[\s\S]*<\/noscript>/)
  }
})

test('branded 404.html is generated for Firebase Hosting', () => {
  const html = readDist('404.html')
  assert.match(html, /<title>Page not found · HomeoRemedica<\/title>/)
  assert.match(html, /href="\/"/)
})

test('firebase.json rewrites point to generated HTML files in dist/', () => {
  const firebaseConfig = JSON.parse(fs.readFileSync(path.join(rootDir, 'firebase.json'), 'utf8'))
  for (const rewrite of firebaseConfig.hosting.rewrites) {
    const dest = rewrite.destination.replace(/^\//, '')
    assert.ok(fs.existsSync(path.join(distDir, dest)), `Rewrite destination ${dest} missing in dist/`)
  }
})

test('interactive controls retain explicit focus-visible outlines and forced-colors borders', () => {
  const headerSrc = fs.readFileSync(path.join(rootDir, 'src', 'components', 'SiteHeader.tsx'), 'utf8')
  const footerSrc = fs.readFileSync(path.join(rootDir, 'src', 'components', 'SiteFooter.tsx'), 'utf8')
  const chatCss = fs.readFileSync(path.join(rootDir, 'src', 'web', 'styles.css'), 'utf8')

  assert.match(headerSrc, /focus-visible:outline-2/)
  assert.match(footerSrc, /focus-visible:outline-2/)
  assert.match(headerSrc, /forced-colors:border-\[ButtonText\]/)
  assert.match(chatCss, /:focus-visible/)
  assert.match(chatCss, /forced-colors:\s*active/)
})

test('Liquid Glass UI and @ui-sdk dependencies are completely removed', () => {
  assert.equal(fs.existsSync(path.join(rootDir, 'src', 'components', 'liquid-glass')), false)
  const pkg = fs.readFileSync(path.join(rootDir, 'package.json'), 'utf8')
  assert.doesNotMatch(pkg, /@ui-sdk\//)

  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name)
      if (entry.isDirectory()) {
        walk(full)
      } else {
        const content = fs.readFileSync(full, 'utf8')
        assert.doesNotMatch(content, /liquid-glass|@ui-sdk\//, `Unexpected glass reference in ${full}`)
      }
    }
  }
  walk(path.join(rootDir, 'src'))
})

test('light-mode subtle text meets WCAG AA 4.5:1 contrast and print styles force light colors', () => {
  const css = fs.readFileSync(path.join(rootDir, 'src', 'styles', 'index.css'), 'utf8')
  const subtleMatch = css.match(/:root\s*\{[\s\S]*?--hr-text-subtle:\s*#([0-9a-f]{6})/i)
  const canvasMatch = css.match(/:root\s*\{[\s\S]*?--hr-canvas:\s*#([0-9a-f]{6})/i)
  assert.ok(subtleMatch && canvasMatch, 'Expected --hr-text-subtle and --hr-canvas hex tokens in :root')
  const lum = (hex) => {
    const [r, g, b] = [0, 2, 4]
      .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
      .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
    return 0.2126 * r + 0.7152 * g + 0.0722 * b
  }
  const l1 = lum(canvasMatch[1])
  const l2 = lum(subtleMatch[1])
  const ratio = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05)
  assert.ok(ratio >= 4.5, `Expected --hr-text-subtle contrast >= 4.5, got ${ratio.toFixed(2)}`)
  assert.match(css, /@media print/)
})

test('router collapses repeated slashes and syncs Open Graph meta tags on SPA navigation', () => {
  const src = fs.readFileSync(path.join(rootDir, 'src', 'lib', 'router.ts'), 'utf8')
  assert.match(src, /replace\(\/\\\/\+\/g,\s*'\/'\)/)
  assert.match(src, /meta\[property="og:title"\]/)
  assert.match(src, /meta\[property="og:description"\]/)
  assert.match(src, /meta\[property="og:url"\]/)
})

test('theme hook syncs changes across tabs via storage events', () => {
  const src = fs.readFileSync(path.join(rootDir, 'src', 'lib', 'theme.ts'), 'utf8')
  assert.match(src, /addEventListener\('storage'/)
})

test('404.html includes favicon and theme-color and firebase.json sets baseline security headers', () => {
  const html404 = readDist('404.html')
  assert.match(html404, /<link rel="icon"/)
  assert.match(html404, /<meta name="theme-color"/)

  const firebaseConfig = JSON.parse(fs.readFileSync(path.join(rootDir, 'firebase.json'), 'utf8'))
  const rootRule = firebaseConfig.hosting.headers.find((h) => h.source === '**')
  const headerKeys = new Set((rootRule?.headers ?? []).map((h) => h.key.toLowerCase()))
  assert.ok(headerKeys.has('x-content-type-options'))
  assert.ok(headerKeys.has('referrer-policy'))
  assert.ok(headerKeys.has('x-frame-options'))
})

test('all HTML entry points share Manrope even without JavaScript', () => {
  const css = readDist('fonts/manrope.css')
  assert.match(css, /@font-face\s*{[^}]*font-family:\s*'Manrope'/)
  assert.match(css, /body\s*{[^}]*font-family:\s*'Manrope'/)
  const font = css.match(/url\('\/(fonts\/[^']+\.woff2)'\)/)?.[1]
  assert.ok(font && fs.existsSync(path.join(distDir, font)), 'Missing bundled Manrope font')
  for (const page of ['index.html', 'billing/index.html', 'privacy/index.html', 'terms/index.html', '404.html']) {
    const html = readDist(page)
    assert.match(html, /<link rel="stylesheet" href="\/fonts\/manrope.css"/, page)
    assert.doesNotMatch(html, /font-family:\s*system-ui/, page)
  }
})

test('chat app keeps HomeoLM-1 parity: no legacy SourcesPanel, uses vatsalrasagya1@gmail.com for reports', () => {
  assert.equal(fs.existsSync(path.join(rootDir, 'src', 'web', 'SourcesPanel.tsx')), false)
  const answerSrc = fs.readFileSync(path.join(rootDir, 'src', 'web', 'Answer.tsx'), 'utf8')
  assert.match(answerSrc, /vatsalrasagya1@gmail\.com/)
  const feedbackSrc = fs.readFileSync(path.join(rootDir, 'src', 'web', 'AnswerFeedback.tsx'), 'utf8')
  assert.doesNotMatch(feedbackSrc, /key:\s*'irrelevant_sources'/)
})

test('public copy and metadata stay positioned as an educational book reference tool', () => {
  const indexHtml = readDist('index.html')
  assert.match(indexHtml, /classical homoeopathic materia medica and repertories/)
  assert.doesNotMatch(indexHtml, /homeopathy doctors|practitioners|clinical/i)

  const termsSrc = fs.readFileSync(path.join(rootDir, 'src', 'pages', 'TermsPage.tsx'), 'utf8')
  const billingSrc = fs.readFileSync(path.join(rootDir, 'src', 'pages', 'BillingPage.tsx'), 'utf8')
  const noticeSrc = fs.readFileSync(path.join(rootDir, 'src', 'web', 'PractitionerNotice.tsx'), 'utf8')
  for (const src of [termsSrc, billingSrc, noticeSrc]) {
    assert.doesNotMatch(src, /qualified homeopathy|For homeopathy practitioners|real clinical questions/i)
  }
})
