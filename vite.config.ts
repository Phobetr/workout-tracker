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

export default defineConfig({
  base: './',
  plugins: [react(), { ...offline(), enforce: 'post' }],
})
