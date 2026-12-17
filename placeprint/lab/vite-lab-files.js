// The lab's files, served by Vite's dev server (vite.config.js: plugins: [react(), labFiles()]).
//
//   GET  /__lab/state   where the lab was: the asset, its suggestions, locks, view   data/state.json
//   POST /__lab/state   replace it (the file before is backed up, at most every 2 minutes)
//   GET  /__lab/saved   the saved variants, newest first. DAVID'S WORK: Claude      data/saved.json
//                       reads this when he says "use the saved ones"
//   POST /__lab/saved   replace them, { items: [...] } (the file before is backed up first)
//   GET  /__lab/inbox   batches Claude made for the lab. Claude writes this file     .lab/inbox.json
//                       directly; the lab can only read it (a POST is refused)
//
// Several labs in one app: labFiles({ labs: ['looks', 'patterns'] }) adds /__lab/<lab>/state etc.,
// each with its own folder (data/<lab>/, .lab/<lab>/inbox.json, .lab/<lab>/scratch/). The plain
// routes stay for a single lab.
//
// ?scratch=1 on any route uses .lab/scratch/ instead, so a test never touches David's files.
// Backups: .lab/backups/<name>-<time>.json, the newest 60 of each.
//
// File formats:
//   saved.json  { note, updatedAt, items: [{ id, name, named, savedAt, design }] }
//   state.json  { version, current, suggestions: [{ id, design }], note, tab, locks, view, ground, imported, updatedAt }
//   inbox.json  { batches: [{ id, title, by: 'claude', at, designs: [design, …] }] }  (newest last)
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'

const NOTE = 'The variants David saved in this lab, newest first: the ones to use in the product, or to make more in the direction of.'

export default function labFiles({ data = 'data', work = '.lab', keep = 60, labs = [] } = {}) {
  let root = process.cwd()
  const lastStateBackup = new Map()
  // a route's file, for the plain lab ('') or a named one
  const resolve = (pathname, scratch) => {
    const m = /^\/__lab\/(?:([a-z0-9-]+)\/)?(state|saved|inbox)$/.exec(pathname)
    if (!m) return null
    const lab = m[1] || ''
    if (lab && !labs.includes(lab)) return null
    const what = m[2]
    const workDir = lab ? join(root, work, lab) : join(root, work)
    const d = scratch ? join(workDir, 'scratch') : lab ? join(root, data, lab) : join(root, data)
    const prefix = lab ? `${lab}-` : ''
    if (what === 'state') return { file: join(d, 'state.json'), empty: '{}', name: 'state', backupName: `${prefix}state` }
    if (what === 'saved') return { file: join(d, 'saved.json'), empty: '{"items":[]}', name: 'saved', backupName: `${prefix}saved` }
    return { file: scratch ? join(d, 'inbox.json') : join(workDir, 'inbox.json'), empty: '{"batches":[]}', name: 'inbox', backupName: `${prefix}inbox` }
  }
  const backup = ({ file, backupName: name }) => {
    const dir = join(root, work, 'backups')
    mkdirSync(dir, { recursive: true })
    writeFileSync(join(dir, `${name}-${new Date().toISOString().replace(/[:.]/g, '-')}.json`), readFileSync(file))
    const old = readdirSync(dir).filter((f) => f.startsWith(`${name}-`)).sort()
    for (const f of old.slice(0, Math.max(0, old.length - keep))) rmSync(join(dir, f))
  }
  const writeAtomic = (file, text) => {
    mkdirSync(dirname(file), { recursive: true })
    const tmp = `${file}.tmp-${process.pid}`
    writeFileSync(tmp, text)
    renameSync(tmp, file)
  }

  return {
    name: 'lab-files',
    configResolved(config) {
      root = config.root
    },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const url = new URL(req.url, 'http://lab')
        const scratch = url.searchParams.has('scratch')
        const route = resolve(url.pathname, scratch)
        if (!route) return next()
        res.setHeader('Cache-Control', 'no-store')
        if (req.method === 'GET') {
          res.setHeader('Content-Type', 'application/json')
          res.end(existsSync(route.file) ? readFileSync(route.file) : route.empty)
          return
        }
        if (req.method !== 'POST' || route.name === 'inbox') {
          res.statusCode = 405
          res.end(route.name === 'inbox' ? 'The inbox is Claude’s: the lab only reads it.' : 'GET or POST')
          return
        }
        let body = ''
        req.on('data', (d) => (body += d))
        req.on('end', () => {
          try {
            const got = JSON.parse(body)
            const now = new Date().toISOString()
            let out
            if (route.name === 'saved') {
              if (!got || !Array.isArray(got.items)) throw new Error('expected { items: [...] }')
              out = { note: NOTE, updatedAt: now, items: got.items }
            } else {
              out = { ...got, updatedAt: now }
            }
            if (!scratch && existsSync(route.file)) {
              const t = Date.now()
              if (route.name === 'saved' || t - (lastStateBackup.get(route.file) || 0) > 120000) {
                if (route.name === 'state') lastStateBackup.set(route.file, t)
                backup(route)
              }
            }
            writeAtomic(route.file, `${JSON.stringify(out, null, 2)}\n`)
            res.setHeader('Content-Type', 'application/json')
            res.end('{"ok":true}')
          } catch (e) {
            res.statusCode = 400
            res.end(String(e && e.message ? e.message : e))
          }
        })
      })
    },
  }
}
