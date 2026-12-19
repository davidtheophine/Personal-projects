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
// Photographs (a named lab only: the Pattern Rig's Photograph, the Gallery). DAVID'S WORK, like what's
// saved: the index data/<lab>/photos.json, the images data/<lab>/photos/<id>/<file>.png.
//   GET    /__lab/<lab>/photos              the index, newest first
//   POST   /__lab/<lab>/photos              { add: entry }: put a new one first (the index is backed up)
//                                            { restore: entry }: undo a delete (its images come back
//                                            from the trash, and it goes back in its place)
//   PUT    /__lab/<lab>/photos/<id>/<file>  a PNG (salt, sand or mask, and each -s, small), or
//                                            grains.bin (every grain's x and y, Uint16 pairs)
//   GET    /__lab/<lab>/photos/<id>/<file>
//   DELETE /__lab/<lab>/photos/<id>         out of the index; its images move to .lab/<lab>/photo-trash/
//
// The Writer's rolls (writer.html). DAVID'S WORK: each a sound and the film it printed, his audio
// included, so data/writer/ is gitignored. The index data/writer/rolls.json, the files
// data/writer/rolls/<id>/<file>: f0000.png… (the pictures), m0000.png… (masks, older rolls), figure.png
// (the label's figure), audio.<ext>.
//   GET    /__lab/writer/rolls              the index, newest first
//   POST   /__lab/writer/rolls              { add: entry } first; { update: { id, … } } merged into it;
//                                            { restore: entry } back from the trash
//   PUT    /__lab/writer/rolls/<id>/<file>  a picture, a mask or the audio
//   GET    /__lab/writer/rolls/<id>/<file>
//   DELETE /__lab/writer/rolls/<id>         out of the index; its folder moves to .lab/writer/roll-trash/
//
// File formats:
//   photos.json { note, updatedAt, items: [{ id, name, takenAt, w, h, design, v?, grains? }] }
//               (v: 2, grains: { size, plates: [{ share, powder }], file: 'grains.bin' }: its grains kept)
//   saved.json  { note, updatedAt, items: [{ id, name, named, savedAt, design }] }
//   state.json  { version, current, suggestions: [{ id, design }], note, tab, locks, view, ground, imported, updatedAt }
//   inbox.json  { batches: [{ id, title, by: 'claude', at, designs: [design, …] }] }  (newest last)
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'

const NOTE = 'The variants David saved in this lab, newest first: the ones to use in the product, or to make more in the direction of.'
const PHOTO_NOTE = 'The photographs David took of the plate, newest first, with the pattern each was taken on.'
const PHOTO_FILE = /^((salt|sand|mask)(-s)?\.png|grains\.bin)$/
const GRAINS_MAX = 64 << 20 // grains.bin: 4 bytes a grain, 4M grains at most
const PHOTO_ID = /^[a-z0-9-]{4,48}$/
const ROLL_NOTE = 'The rolls David recorded in the Writer, newest first: each a sound and the film it printed (pictures f####.png, masks m####.png, and the audio).'
const ROLL_FILE = /^(?:[fm]\d{4}\.png|figure\.png|audio\.(?:wav|mp3|m4a|aac|ogg|flac|webm|opus))$/
const AUDIO_TYPES = { wav: 'audio/wav', mp3: 'audio/mpeg', m4a: 'audio/mp4', aac: 'audio/aac', ogg: 'audio/ogg', flac: 'audio/flac', webm: 'audio/webm', opus: 'audio/ogg' }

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

  // the photographs' folder and index for a named lab, or null
  const photoDirs = (lab, scratch) => {
    if (!labs.includes(lab)) return null
    const d = scratch ? join(root, work, lab, 'scratch') : join(root, data, lab)
    return { index: join(d, 'photos.json'), dir: join(d, 'photos'), trash: join(root, work, lab, scratch ? 'scratch-photo-trash' : 'photo-trash'), backupName: `${lab}-photos` }
  }
  const readBody = (req) =>
    new Promise((ok, fail) => {
      const chunks = []
      req.on('data', (c) => chunks.push(c))
      req.on('end', () => ok(Buffer.concat(chunks)))
      req.on('error', fail)
    })
  const readIndex = (f) => (existsSync(f.index) ? JSON.parse(readFileSync(f.index, 'utf8')) : { items: [] })
  const writeIndex = (f, items, scratch, note = PHOTO_NOTE) => {
    if (!scratch && existsSync(f.index)) backup({ file: f.index, backupName: f.backupName })
    writeAtomic(f.index, `${JSON.stringify({ note, updatedAt: new Date().toISOString(), items }, null, 2)}\n`)
  }
  const photos = async (req, res, url, scratch) => {
    const m = /^\/__lab\/([a-z0-9-]+)\/photos(?:\/([^/]+)(?:\/([^/]+))?)?$/.exec(url.pathname)
    const f = m && photoDirs(m[1], scratch)
    if (!f) return false
    const [, , id, file] = m
    const fail = (code, text) => {
      res.statusCode = code
      res.end(text)
    }
    if (id && !PHOTO_ID.test(id)) return fail(400, 'bad id'), true
    if (file && !PHOTO_FILE.test(file)) return fail(400, 'bad file'), true
    res.setHeader('Cache-Control', 'no-store')
    try {
      if (!id) {
        if (req.method === 'GET') {
          res.setHeader('Content-Type', 'application/json')
          res.end(existsSync(f.index) ? readFileSync(f.index) : '{"items":[]}')
          return true
        }
        if (req.method !== 'POST') return fail(405, 'GET or POST'), true
        const got = JSON.parse((await readBody(req)).toString('utf8'))
        const entry = got?.add || got?.restore
        if (!entry || !PHOTO_ID.test(entry.id || '')) return fail(400, 'expected { add: { id, … } } or { restore: … }'), true
        const items = readIndex(f).items.filter((x) => x.id !== entry.id)
        if (got.restore) {
          // the newest of its folders in the trash (a delete renames it <id>-<time>) comes back
          const was = existsSync(f.trash) ? readdirSync(f.trash).filter((n) => n.startsWith(`${entry.id}-`) && !n.slice(entry.id.length + 1).includes('-')).sort().pop() : null
          if (!was) return fail(404, 'not in the trash'), true
          if (!existsSync(join(f.dir, entry.id))) {
            mkdirSync(f.dir, { recursive: true })
            renameSync(join(f.trash, was), join(f.dir, entry.id))
          }
          const back = [...items, entry].sort((a, b) => String(b.takenAt || '').localeCompare(String(a.takenAt || '')))
          writeIndex(f, back, scratch)
        } else writeIndex(f, [entry, ...items], scratch)
        res.setHeader('Content-Type', 'application/json')
        res.end('{"ok":true}')
        return true
      }
      if (file) {
        const path = join(f.dir, id, file)
        if (req.method === 'GET') {
          if (!existsSync(path)) return fail(404, 'no such photograph'), true
          res.setHeader('Content-Type', file.endsWith('.bin') ? 'application/octet-stream' : 'image/png')
          res.end(readFileSync(path))
          return true
        }
        if (req.method !== 'PUT') return fail(405, 'GET or PUT'), true
        const body = await readBody(req)
        if (file.endsWith('.bin')) {
          if (!body.length || body.length % 4 || body.length > GRAINS_MAX) return fail(400, 'not grains (x, y Uint16 per grain)'), true
        } else if (body.length < 8 || body.readUInt32BE(0) !== 0x89504e47) return fail(400, 'not a PNG'), true
        mkdirSync(join(f.dir, id), { recursive: true })
        writeFileSync(path, body)
        res.end('{"ok":true}')
        return true
      }
      if (req.method !== 'DELETE') return fail(405, 'DELETE'), true
      const index = readIndex(f)
      writeIndex(
        f,
        index.items.filter((x) => x.id !== id),
        scratch,
      )
      const from = join(f.dir, id)
      if (existsSync(from)) {
        mkdirSync(f.trash, { recursive: true })
        renameSync(from, join(f.trash, `${id}-${Date.now().toString(36)}`))
      }
      res.end('{"ok":true}')
      return true
    } catch (e) {
      fail(400, String(e && e.message ? e.message : e))
      return true
    }
  }

  // the Writer's rolls (not a named lab: one place, whichever page records)
  const rollDirs = (scratch) => {
    const d = scratch ? join(root, work, 'writer', 'scratch') : join(root, data, 'writer')
    return { index: join(d, 'rolls.json'), dir: join(d, 'rolls'), trash: join(root, work, 'writer', scratch ? 'scratch-roll-trash' : 'roll-trash'), backupName: 'writer-rolls' }
  }
  const rolls = async (req, res, url, scratch) => {
    const m = /^\/__lab\/writer\/rolls(?:\/([^/]+)(?:\/([^/]+))?)?$/.exec(url.pathname)
    if (!m) return false
    const f = rollDirs(scratch)
    const fail = (code, text) => {
      res.statusCode = code
      res.end(text)
      return true
    }
    let id
    let file
    try {
      id = m[1] && decodeURIComponent(m[1])
      file = m[2] && decodeURIComponent(m[2])
    } catch {
      return fail(400, 'bad path')
    }
    if (id && !PHOTO_ID.test(id)) return fail(400, 'bad id')
    if (file && !ROLL_FILE.test(file)) return fail(400, 'bad file')
    res.setHeader('Cache-Control', 'no-store')
    try {
      if (!id) {
        if (req.method === 'GET') {
          res.setHeader('Content-Type', 'application/json')
          res.end(existsSync(f.index) ? readFileSync(f.index) : '{"items":[]}')
          return true
        }
        if (req.method !== 'POST') return fail(405, 'GET or POST')
        const got = JSON.parse((await readBody(req)).toString('utf8'))
        const entry = got?.add || got?.update || got?.restore
        if (!entry || !PHOTO_ID.test(entry.id || '')) return fail(400, 'expected { add: { id, … } }, { update: { id, … } } or { restore: … }')
        const items = readIndex(f).items
        if (got.update) {
          const i = items.findIndex((x) => x.id === entry.id)
          if (i < 0) return fail(404, 'no such roll')
          items[i] = { ...items[i], ...entry }
          writeIndex(f, items, scratch, ROLL_NOTE)
        } else if (got.restore) {
          const was = existsSync(f.trash) ? readdirSync(f.trash).filter((n) => n.startsWith(`${entry.id}-`) && !n.slice(entry.id.length + 1).includes('-')).sort().pop() : null
          if (!was) return fail(404, 'not in the trash')
          if (!existsSync(join(f.dir, entry.id))) {
            mkdirSync(f.dir, { recursive: true })
            renameSync(join(f.trash, was), join(f.dir, entry.id))
          }
          const back = [...items.filter((x) => x.id !== entry.id), entry].sort((a, b) => String(b.recordedAt || '').localeCompare(String(a.recordedAt || '')))
          writeIndex(f, back, scratch, ROLL_NOTE)
        } else writeIndex(f, [entry, ...items.filter((x) => x.id !== entry.id)], scratch, ROLL_NOTE)
        res.setHeader('Content-Type', 'application/json')
        res.end('{"ok":true}')
        return true
      }
      if (file) {
        const path = join(f.dir, id, file)
        const ext = file.split('.').pop()
        if (req.method === 'GET') {
          if (!existsSync(path)) return fail(404, 'no such file')
          res.setHeader('Content-Type', ext === 'png' ? 'image/png' : AUDIO_TYPES[ext] || 'application/octet-stream')
          res.end(readFileSync(path))
          return true
        }
        if (req.method !== 'PUT') return fail(405, 'GET or PUT')
        const body = await readBody(req)
        if (ext === 'png' && (body.length < 8 || body.readUInt32BE(0) !== 0x89504e47)) return fail(400, 'not a PNG')
        if (ext !== 'png' && body.length < 12) return fail(400, 'too short to be audio')
        mkdirSync(join(f.dir, id), { recursive: true })
        writeFileSync(path, body)
        res.end('{"ok":true}')
        return true
      }
      if (req.method !== 'DELETE') return fail(405, 'DELETE')
      writeIndex(
        f,
        readIndex(f).items.filter((x) => x.id !== id),
        scratch,
        ROLL_NOTE,
      )
      const from = join(f.dir, id)
      if (existsSync(from)) {
        mkdirSync(f.trash, { recursive: true })
        renameSync(from, join(f.trash, `${id}-${Date.now().toString(36)}`))
      }
      res.end('{"ok":true}')
      return true
    } catch (e) {
      return fail(400, String(e && e.message ? e.message : e))
    }
  }

  return {
    name: 'lab-files',
    configResolved(config) {
      root = config.root
    },
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const url = new URL(req.url, 'http://lab')
        const scratch = url.searchParams.has('scratch')
        if (url.pathname.startsWith('/__lab/writer/rolls') && (await rolls(req, res, url, scratch))) return
        if (url.pathname.includes('/photos') && (await photos(req, res, url, scratch))) return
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
