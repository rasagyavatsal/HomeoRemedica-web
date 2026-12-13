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

test('built bundle does not request missing demo videos when none exist in public/media', () => {
  const hasMp4 = fs.existsSync(path.join(rootDir, 'public', 'media', 'demo.mp4'))
  const hasWebm = fs.existsSync(path.join(rootDir, 'public', 'media', 'demo.webm'))
  const assetsDir = path.join(distDir, 'assets')
  const jsFiles = fs.readdirSync(assetsDir).filter((f) => f.endsWith('.js'))
  assert.ok(jsFiles.length > 0, 'Expected at least one JS bundle in dist/assets')
  const bundle = jsFiles.map((f) => fs.readFileSync(path.join(assetsDir, f), 'utf8')).join('\n')

  if (!hasMp4) {
    assert.doesNotMatch(bundle, /\/media\/demo\.mp4/, 'Bundle should not request missing /media/demo.mp4')
  }
  if (!hasWebm) {
    assert.doesNotMatch(bundle, /\/media\/demo\.webm/, 'Bundle should not request missing /media/demo.webm')
  }
})

test('AndroidShowcase keeps hidden video out of keyboard Tab order and screen readers until ready', () => {
  const src = fs.readFileSync(path.join(rootDir, 'src', 'components', 'AndroidShowcase.tsx'), 'utf8')
  assert.match(src, /hidden=\{!videoReady\}/)
  assert.match(src, /tabIndex=\{videoReady \? undefined : -1\}/)
  assert.match(src, /aria-hidden=\{!videoReady\}/)
})
