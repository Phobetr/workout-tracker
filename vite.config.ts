import { createHash } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'

/** Writes sw.js with the exact list of built files, so the whole app is saved for offline use. */
function offline(): Plugin {
  return {
    name: 'offline',
    apply: 'build',
    generateBundle(_, bundle) {
      const template = readFileSync('src/sw.template.js', 'utf8')
      const publicFiles = readdirSync('public')
      const hash = createHash('sha256').update(template)
      for (const name of Object.keys(bundle).sort()) {
        const file = bundle[name]!
        hash.update(name).update(file.type === 'chunk' ? file.code : file.source)
      }
      for (const name of publicFiles) hash.update(name).update(readFileSync(`public/${name}`))
      const files = ['./', ...Object.keys(bundle).filter((f) => f !== 'index.html'), ...publicFiles]
      this.emitFile({
        type: 'asset',
        fileName: 'sw.js',
        source: template
          .replace('__VERSION__', hash.digest('hex').slice(0, 12))
          .replace('__FILES__', JSON.stringify([...new Set(files)])),
      })
    },
  }
}

/** The browser refuses any connection to another site, so logs can't be sent anywhere. */
const POLICY = [
  "default-src 'none'",
  "script-src 'self'",
  "style-src 'self'",
  "img-src 'self'",
  "font-src 'self'",
  "connect-src 'self'",
  "manifest-src 'self'",
  "worker-src 'self'",
  "base-uri 'none'",
  "form-action 'none'",
].join('; ')

function lockDown(): Plugin {
  return {
    name: 'lock-down',
    apply: 'build',
    transformIndexHtml: () => [
      {
        tag: 'meta',
        attrs: { 'http-equiv': 'Content-Security-Policy', content: POLICY },
        injectTo: 'head-prepend',
      },
    ],
  }
}

export default defineConfig({
  base: './',
  // The security policy only allows files from this site, so nothing is built into the CSS as data.
  build: { assetsInlineLimit: 0 },
  plugins: [react(), lockDown(), { ...offline(), enforce: 'post' }],
})
