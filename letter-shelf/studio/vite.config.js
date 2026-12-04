import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'

const here = dirname(fileURLToPath(import.meta.url))
const app = join(here, '..') // the Expo app
const ckDir = join(app, 'node_modules/canvaskit-wasm/bin/full')
const cache = join(app, '.cache/portraits') // gitignored: third-party photos stay off the repo
const active = join(app, 'src/look/active.js')
const saved = join(app, 'src/look/saved.json') // the stationery sets saved in the studio
const handoff = join(app, 'src/look/handoff.json') // the sets sent to Claude for the prototype build
// the Stamp Lab (David's work, both backed up before they're replaced): its exploration — every
// variant, which are saved — and the saved ones on their own, for Claude to put in the app; and the
// batches Claude makes for it (it shows them as new variants). With ?scratch, all three are
// scratch files instead (.cache/lab-scratch), so a test never touches his.
const stampLab = join(app, 'src/look/stampLab.json')
const savedStamps = join(app, 'src/look/savedStamps.json')
const stampInbox = join(app, '.cache/stamp-inbox.json')
const labScratch = join(app, '.cache/lab-scratch')
const stampBackups = join(app, '.cache/stamp-backups')
const LAB_FILES = { '/__studio/stamplab': ['stampLab.json', stampLab, '{}'], '/__studio/stamps/saved': ['savedStamps.json', savedStamps, '{"stamps":[]}'], '/__studio/stamps/inbox': ['stamp-inbox.json', stampInbox, '{"batches":[]}'] }
let lastLabBackup = 0

// The studio's dev-server routes:
//   /__studio/canvaskit.{js,wasm}  the app's own CanvasKit build, so both run one Skia
//   /__studio/portrait/<n>         a placeholder portrait, fetched once and cached (no CORS upstream)
//   POST /__studio/send            write the direction into the app (src/look/active.js)
//   GET  /__studio/active          the direction the app is using now
//   GET  /__studio/saved           the saved stationery sets (src/look/saved.json)
//   POST /__studio/saved           replace them (the whole list)
//   GET  /__studio/handoff         the sets sent to Claude for the prototype build
//   POST /__studio/handoff         replace them (src/look/handoff.json)
//   GET  /__studio/stamplab        the Stamp Lab's exploration: its variants, which are saved, the view
//   POST /__studio/stamplab        replace it (src/look/stampLab.json; backed up every 2 min at most)
//   GET  /__studio/stamps/saved    the saved variants on their own (src/look/savedStamps.json)
//   POST /__studio/stamps/saved    replace them ({ stamps }; the file before is backed up first)
//   GET  /__studio/stamps/inbox    batches of stamps Claude made for the lab (.cache/stamp-inbox.json)
//   GET  /__studio/art/picks       the artworks David picked (src/look/art/picks.json)
//   POST /__studio/art/add         { text }: museum links → picks (each checked for the public domain,
//                                  its image fetched; the file backed up first); → { results }
//   POST /__studio/art/remove      { id }: one taken out of the picks (backed up first)
//   GET  /__studio/art/sheet       a sheet of designs to print (.cache/art-sheet.json, art.html)
//   GET  /__studio/art/image/<id>.jpg | .md.jpg | .sm.jpg   a pick's image, 1600, 800 or 360 px
//                                  (.cache/art; fetched, or the middle size made, if missing)
//   (all with ?scratch: scratch files in .cache/lab-scratch instead)
function studio() {
  return {
    name: 'letter-shelf-studio',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const url = req.url || ''
        if (url === '/__studio/canvaskit.js' || url === '/__studio/canvaskit.wasm') {
          const file = join(ckDir, url.endsWith('.js') ? 'canvaskit.js' : 'canvaskit.wasm')
          res.setHeader('Content-Type', url.endsWith('.js') ? 'text/javascript' : 'application/wasm')
          res.end(readFileSync(file))
          return
        }
        const pm = url.match(/^\/__studio\/portrait\/(\d+)/)
        if (pm) {
          mkdirSync(cache, { recursive: true })
          const file = join(cache, `p${pm[1]}.jpg`)
          if (!existsSync(file)) {
            try {
              const r = await fetch(`https://i.pravatar.cc/300?img=${pm[1]}`)
              if (!r.ok) throw new Error(String(r.status))
              writeFileSync(file, Buffer.from(await r.arrayBuffer()))
            } catch (e) {
              res.statusCode = 502
              res.end(String(e))
              return
            }
          }
          res.setHeader('Content-Type', 'image/jpeg')
          res.setHeader('Cache-Control', 'max-age=86400')
          res.end(readFileSync(file))
          return
        }
        if (url === '/__studio/send' && req.method === 'POST') {
          let body = ''
          req.on('data', (d) => (body += d))
          req.on('end', () => {
            try {
              const dir = JSON.parse(body)
              const src =
                '// The direction the app renders. Written by the studio (letter-shelf/studio, "Send to app").\n' +
                '// Edit it there rather than by hand; any field left out falls back to look/direction.js.\n' +
                `export default ${JSON.stringify(dir, null, 2)}\n`
              writeFileSync(active, src)
              res.setHeader('Content-Type', 'application/json')
              res.end(JSON.stringify({ ok: true, path: 'letter-shelf/src/look/active.js' }))
            } catch (e) {
              res.statusCode = 400
              res.end(String(e))
            }
          })
          return
        }
        const [path, query = ''] = url.split('?')
        const scratch = /(^|&)scratch(=|&|$)/.test(query)
        if (path.startsWith('/__studio/art/')) {
          const art = await import('../scripts/lib/addArt.mjs')
          const file = scratch ? art.PATHS.scratchPicks : art.PATHS.picks
          const json = (code, body) => {
            res.statusCode = code
            res.setHeader('Content-Type', 'application/json')
            res.setHeader('Cache-Control', 'no-store')
            res.end(JSON.stringify(body))
          }
          const body = () =>
            new Promise((ok) => {
              let b = ''
              req.on('data', (d) => (b += d))
              req.on('end', () => ok(b))
            })
          try {
            if (path === '/__studio/art/picks') return json(200, art.readPicks(file))
            // a sheet of designs to print (studio/art.html; Claude writes .cache/art-sheet.json)
            if (path === '/__studio/art/sheet') {
              const f = join(app, '.cache/art-sheet.json')
              return json(200, existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : { rows: [] })
            }
            const im = path.match(/^\/__studio\/art\/image\/([\w.-]+?)(\.sm|\.md)?\.jpg$/)
            if (im) {
              const [, id, sm] = im
              const f = join(art.PATHS.images, `${id}${sm || ''}.jpg`)
              const big = join(art.PATHS.images, `${id}.jpg`)
              // the middle size (800 px, the board's): made from the big one the first time it's asked for
              if (sm === '.md' && !existsSync(f) && existsSync(big)) {
                const { execFileSync } = await import('node:child_process')
                execFileSync('sips', ['-s', 'format', 'jpeg', '-s', 'formatOptions', '86', '-Z', '800', big, '--out', f], { stdio: 'pipe' })
              }
              if (!existsSync(f)) {
                // a pick whose image isn't here (a fresh checkout): fetched again from its museum
                const pick = [...art.readPicks(art.PATHS.picks).picks, ...art.readPicks(art.PATHS.scratchPicks).picks].find((p) => p.id === id)
                if (!pick) return json(404, { error: 'no such pick' })
                const { fetchImage } = await import('../scripts/lib/museums.mjs')
                await fetchImage(pick, art.PATHS.images)
              }
              res.setHeader('Content-Type', 'image/jpeg')
              res.setHeader('Cache-Control', 'max-age=86400')
              res.end(readFileSync(f))
              return
            }
            if (path === '/__studio/art/add' && req.method === 'POST') {
              const { text } = JSON.parse((await body()) || '{}')
              const results = await art.addLinks(text, { file })
              return json(200, { results: results.map((r) => ({ ok: r.ok, line: r.line, reason: r.reason || '', id: r.pick?.id, title: r.pick?.title || r.work?.title || '', artist: r.pick?.artist || r.work?.artist || '', date: r.pick?.date || r.work?.date || '', museum: r.pick?.museum || r.work?.museum || '' })) })
            }
            if (path === '/__studio/art/remove' && req.method === 'POST') {
              const { id } = JSON.parse((await body()) || '{}')
              const doc = art.readPicks(file)
              doc.picks = doc.picks.filter((p) => p.id !== id)
              art.writePicks(file, doc, { backup: !scratch })
              return json(200, { ok: true })
            }
            return json(404, { error: 'no such route' })
          } catch (e) {
            return json(500, { error: String(e && e.message ? e.message : e) })
          }
        }
        if (LAB_FILES[path]) {
          const [name, real, empty] = LAB_FILES[path]
          const file = scratch ? join(labScratch, name) : real
          if (req.method !== 'POST') {
            res.setHeader('Content-Type', 'application/json')
            res.setHeader('Cache-Control', 'no-store')
            res.end(existsSync(file) ? readFileSync(file) : empty)
            return
          }
          if (path.endsWith('inbox')) {
            // Claude writes the inbox; the lab only reads it
            res.statusCode = 405
            res.end('read only')
            return
          }
          let body = ''
          req.on('data', (d) => (body += d))
          req.on('end', () => {
            try {
              const got = JSON.parse(body)
              const saved = path.endsWith('saved')
              if (saved && (!got || !Array.isArray(got.stamps))) throw new Error('expected { stamps: [...] }')
              mkdirSync(dirname(file), { recursive: true })
              // the file as it was, kept (the newest 60 of each), before it's replaced
              const now = Date.now()
              if (!scratch && existsSync(file) && (saved || now - lastLabBackup > 120000)) {
                if (!saved) lastLabBackup = now
                mkdirSync(stampBackups, { recursive: true })
                const stem = name.replace('.json', '')
                writeFileSync(join(stampBackups, `${stem}-${new Date().toISOString().replace(/[:.]/g, '-')}.json`), readFileSync(file))
                const old = readdirSync(stampBackups).filter((f) => f.startsWith(`${stem}-`)).sort()
                for (const f of old.slice(0, Math.max(0, old.length - 60))) rmSync(join(stampBackups, f))
              }
              const out = saved
                ? { note: 'The stamps David saved in the Stamp Lab (letter-shelf/studio/lab.html), newest first: the ones to refer to — to put in the app, or to make more in their direction.', updatedAt: new Date().toISOString(), stamps: got.stamps }
                : { ...got, updatedAt: new Date().toISOString() }
              writeFileSync(file, `${JSON.stringify(out, null, 2)}\n`)
              res.setHeader('Content-Type', 'application/json')
              res.end(JSON.stringify({ ok: true }))
            } catch (e) {
              res.statusCode = 400
              res.end(String(e))
            }
          })
          return
        }
        if (url === '/__studio/handoff' && req.method === 'POST') {
          let body = ''
          req.on('data', (d) => (body += d))
          req.on('end', () => {
            try {
              const list = JSON.parse(body)
              if (!Array.isArray(list)) throw new Error('expected a list of sets')
              writeFileSync(handoff, `${JSON.stringify({ note: 'Stationery sets sent from the studio for the prototype build (newest first). Each direction is one the app renders.', sentAt: new Date().toISOString(), sets: list }, null, 2)}\n`)
              res.setHeader('Content-Type', 'application/json')
              res.end(JSON.stringify({ ok: true, count: list.length, path: 'letter-shelf/src/look/handoff.json' }))
            } catch (e) {
              res.statusCode = 400
              res.end(String(e))
            }
          })
          return
        }
        if (url === '/__studio/handoff') {
          res.setHeader('Content-Type', 'application/json')
          res.end(existsSync(handoff) ? readFileSync(handoff) : '{"sets":[]}')
          return
        }
        if (url === '/__studio/saved' && req.method === 'POST') {
          let body = ''
          req.on('data', (d) => (body += d))
          req.on('end', () => {
            try {
              const list = JSON.parse(body)
              if (!Array.isArray(list)) throw new Error('expected a list of saved sets')
              writeFileSync(saved, `${JSON.stringify(list, null, 2)}\n`)
              res.setHeader('Content-Type', 'application/json')
              res.end(JSON.stringify({ ok: true, count: list.length, path: 'letter-shelf/src/look/saved.json' }))
            } catch (e) {
              res.statusCode = 400
              res.end(String(e))
            }
          })
          return
        }
        if (url === '/__studio/saved') {
          res.setHeader('Content-Type', 'application/json')
          res.end(existsSync(saved) ? readFileSync(saved) : '[]')
          return
        }
        if (url === '/__studio/active') {
          res.setHeader('Content-Type', 'text/javascript')
          res.end(existsSync(active) ? readFileSync(active) : 'export default null\n')
          return
        }
        next()
      })
    },
  }
}

// the hosted Stamp Lab (npm run build:host, for Vercel): just the lab, its data baked in (src/lab/hosted.js)
const HOSTED = process.env.VITE_HOSTED === '1'

export default defineConfig({
  plugins: [react(), studio()],
  build: HOSTED ? { outDir: 'dist-host', rollupOptions: { input: { lab: join(here, 'lab.html') } } } : undefined,
  resolve: {
    alias: {
      '@app': app,
    },
    dedupe: ['react', 'react-dom'],
  },
  server: {
    port: 5178,
    fs: { allow: [app] },
  },
  optimizeDeps: {
    include: ['dialkit'],
  },
})
