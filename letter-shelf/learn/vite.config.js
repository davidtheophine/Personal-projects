// The explainer's build. Run with the studio's own Vite (`npm run dev` / `npm run build` here), so
// nothing new is installed. This file imports Node built-ins only: no `vite` import is needed for a
// plain config object.
//
//   @app                the Expo app (letter-shelf/), so figures import its real modules
//   canvaskit/…         the app's own CanvasKit build (RN Skia's), served in dev, copied on build
//   virtual:excerpts    the code panels' source: real lines cut from the real files at build time,
//                       between two markers (excerpts.config.js), so whole files never ship
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { readFileSync } from 'node:fs'
import { EXCERPTS } from './excerpts.config.js'

const here = dirname(fileURLToPath(import.meta.url))
const app = join(here, '..')
const ckDir = join(app, 'node_modules/canvaskit-wasm/bin/full')

function canvaskit() {
  const files = { 'canvaskit.js': 'text/javascript', 'canvaskit.wasm': 'application/wasm' }
  return {
    name: 'learn-canvaskit',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const m = (req.url || '').match(/\/canvaskit\/(canvaskit\.(?:js|wasm))(?:\?|$)/)
        if (!m) return next()
        res.setHeader('Content-Type', files[m[1]])
        res.end(readFileSync(join(ckDir, m[1])))
      })
    },
    generateBundle() {
      for (const f of Object.keys(files)) this.emitFile({ type: 'asset', fileName: `canvaskit/${f}`, source: readFileSync(join(ckDir, f)) })
    },
  }
}

// One excerpt: from the first line containing `from` to the first line after it containing `to`
// (or, for a `to` starting with '=', the first line that is exactly that, trimmed), and `after`
// lines more (a closing brace).
function cut(key, [file, from, to, after = 0]) {
  const lines = readFileSync(join(app, file), 'utf8').split('\n')
  const a = lines.findIndex((l) => l.includes(from))
  const hit = (l) => (to.startsWith('=') ? l.trim() === to.slice(1) : l.includes(to))
  const b = a < 0 ? -1 : lines.findIndex((l, i) => i >= a && hit(l))
  if (a < 0 || b < 0) throw new Error(`excerpt ${key}: markers not found in ${file}`)
  return { file, line: a + 1, code: lines.slice(a, b + 1 + after).join('\n') }
}

function excerpts() {
  const id = 'virtual:excerpts'
  return {
    name: 'learn-excerpts',
    resolveId: (x) => (x === id ? '\0' + id : null),
    load(x) {
      if (x !== '\0' + id) return null
      const out = {}
      for (const [k, spec] of Object.entries(EXCERPTS)) {
        out[k] = cut(k, spec)
        this.addWatchFile(join(app, spec[0]))
      }
      return `export default ${JSON.stringify(out)}`
    },
  }
}

export default {
  root: here,
  base: './',
  plugins: [canvaskit(), excerpts()],
  resolve: { alias: { '@app': app } },
  server: { port: 5191, strictPort: true, fs: { allow: [app] } },
  preview: { port: 5192, strictPort: true },
  build: { outDir: 'dist', emptyOutDir: true, assetsInlineLimit: 0, target: 'es2022', chunkSizeWarningLimit: 2000 },
}
