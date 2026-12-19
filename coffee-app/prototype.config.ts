import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from "node:fs"
import type { IncomingMessage, ServerResponse } from "node:http"
import { dirname, join } from "node:path"
import { defineConfig, type Plugin } from "vite"

/**
 * This prototype's own build settings (vite.config.ts is the frame's and lays these over its own).
 *
 * Two files David fills from the canvas while his dev server runs, kept the way the frame keeps his comments
 * (vite-prototype-files.ts), with the same safeguards:
 *
 *   /__ondo/votes   data/votes.json   his ✓ / ✗ on a frame, a section or a whole direction
 *     GET                                   { votes: { "<key>": { vote, scope, direction, frame?, group?, name, at } } }
 *     POST { items: [{ key, vote, scope, direction, frame?, group?, name }] }   vote null clears it
 *          (or one item on its own: { key, vote, … })
 *     keys: "<direction>/<frame>", "<direction>/section-<group>", "<direction>/direction"
 *
 *   /__ondo/notes   data/notes.json   his notes on a selection (several frames, a section, a direction)
 *     GET                                   { notes: [{ id, text, frames: [{ key, name }], at, updatedAt }] }
 *     POST { op: "put", note: { id, text, frames } }  or  { op: "delete", id }
 *
 * Both files are DAVID'S: Claude Code reads them ("do my votes"), never writes them. Each write backs up the file
 * before it (.prototype/backups/<name>-<time>.json, the newest 60 of each) and replaces it whole. `?scratch=1` uses
 * .prototype/scratch/ instead, so a check never touches his files. Only this Mac's own page may read or write.
 */
const VOTES_NOTE =
  "David's votes on the canvas: yes (✓, he likes it), no (✗, not for him), on a frame (<direction>/<frame>), a section of a direction's row (<direction>/section-<group>) or a whole direction (<direction>/direction). A frame's own vote wins over its section's, and a section's over its direction's. Claude Code reads this file when he says to do his votes; only the prototype writes it."
const NOTES_NOTE =
  "David's notes on the canvas: each is his intent about the frames listed with it (a selection, a section or a whole direction). Read with data/votes.json. Claude Code reads this file when he says to do his votes or comments; only the prototype writes it."

type Vote = { vote: "yes" | "no"; scope: "frame" | "section" | "direction"; direction: string; frame?: string; group?: string; name: string; at: string }
type Note = { id: string; text: string; frames: { key: string; name: string }[]; at: string; updatedAt: string }

const KEY = /^[a-z0-9-]+\/[a-z0-9-]+$/
const LOOPBACK = new Set(["127.0.0.1", "::1", "::ffff:127.0.0.1"])
const LOCAL_NAMES = /^(localhost|127\.0\.0\.1|\[::1\])$|\.localhost$/

function refusal(req: IncomingMessage, write: boolean): string | null {
  if (!LOOPBACK.has(req.socket.remoteAddress ?? "")) return "only this Mac writes the canvas's files"
  const host = (req.headers.host ?? "").replace(/:\d+$/, "")
  if (!LOCAL_NAMES.test(host)) return "the canvas's files answer localhost only"
  const site = req.headers["sec-fetch-site"]
  if (site && site !== "same-origin" && site !== "none") return "not from this prototype's page"
  const origin = req.headers.origin
  if (origin !== undefined) {
    let same = false
    try {
      same = new URL(origin).host === req.headers.host
    } catch {
      /* "null" */
    }
    if (!same) return "not from this prototype's page"
  }
  if (write && !(req.headers["content-type"] ?? "").startsWith("application/json")) return "a write is JSON"
  return null
}

const str = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : "")

/** One JSON file behind one route: read whole, changed by `apply`, written whole after a backup */
function store<T>(o: { name: string; field: string; note: string; empty: () => T; apply: (data: T, body: unknown) => T; keep?: number }) {
  let root = process.cwd()
  const keep = o.keep ?? 60
  const fileOf = (scratch: boolean) => (scratch ? join(root, ".prototype", "scratch", `${o.name}.json`) : join(root, "data", `${o.name}.json`))
  const read = (file: string): T => {
    if (!existsSync(file)) return o.empty()
    try {
      const got = JSON.parse(readFileSync(file, "utf8"))
      return got && got[o.field] !== undefined ? (got[o.field] as T) : o.empty()
    } catch {
      return o.empty()
    }
  }
  const backup = (file: string) => {
    const dir = join(root, ".prototype", "backups")
    mkdirSync(dir, { recursive: true })
    writeFileSync(join(dir, `${o.name}-${new Date().toISOString().replace(/[:.]/g, "-")}.json`), readFileSync(file))
    const old = readdirSync(dir).filter((f) => f.startsWith(`${o.name}-`)).sort()
    for (const f of old.slice(0, Math.max(0, old.length - keep))) rmSync(join(dir, f))
  }
  const writeAtomic = (file: string, text: string) => {
    mkdirSync(dirname(file), { recursive: true })
    const tmp = `${file}.tmp-${process.pid}`
    writeFileSync(tmp, text)
    renameSync(tmp, file)
  }
  return {
    setRoot: (r: string) => {
      root = r
    },
    handle(req: IncomingMessage, res: ServerResponse, url: URL) {
      const scratch = url.searchParams.has("scratch")
      const file = fileOf(scratch)
      res.setHeader("Cache-Control", "no-store")
      const refused = refusal(req, req.method !== "GET")
      if (refused) {
        res.statusCode = 403
        return res.end(refused)
      }
      if (req.method === "GET") {
        res.setHeader("Content-Type", "application/json")
        return res.end(JSON.stringify({ [o.field]: read(file) }))
      }
      if (req.method !== "POST") {
        res.statusCode = 405
        return res.end("GET or POST")
      }
      let body = ""
      req.on("data", (d) => {
        body += d
        if (body.length > 400_000) req.destroy()
      })
      req.on("end", () => {
        try {
          const next = o.apply(read(file), JSON.parse(body))
          if (!scratch && existsSync(file)) backup(file)
          writeAtomic(file, `${JSON.stringify({ note: o.note, updatedAt: new Date().toISOString(), [o.field]: next }, null, 2)}\n`)
          res.setHeader("Content-Type", "application/json")
          res.end('{"ok":true}')
        } catch (e) {
          res.statusCode = 400
          res.end(String(e instanceof Error ? e.message : e))
        }
      })
    },
  }
}

const votes = store<Record<string, Vote>>({
  name: "votes",
  field: "votes",
  note: VOTES_NOTE,
  empty: () => ({}),
  apply(data, body) {
    const b = body as { items?: unknown[] }
    const items = Array.isArray(b?.items) ? b.items : [body]
    if (items.length > 600) throw new Error("at most 600 votes at once")
    const next = { ...data }
    for (const it of items as Record<string, unknown>[]) {
      const key = it?.key
      if (typeof key !== "string" || !KEY.test(key)) throw new Error("expected { key: '<direction>/<frame>', vote }")
      if (it.vote === null) delete next[key]
      else if (it.vote === "yes" || it.vote === "no") {
        const scope = it.scope === "section" || it.scope === "direction" ? it.scope : "frame"
        const v: Vote = { vote: it.vote, scope, direction: str(it.direction, 60), name: str(it.name, 200), at: new Date().toISOString() }
        if (scope === "frame") v.frame = str(it.frame, 60)
        if (scope === "section") v.group = str(it.group, 60)
        next[key] = v
      } else throw new Error("vote is yes, no or null")
    }
    return Object.fromEntries(Object.entries(next).sort(([a], [b]) => a.localeCompare(b)))
  },
})

const notes = store<Note[]>({
  name: "notes",
  field: "notes",
  note: NOTES_NOTE,
  empty: () => [],
  apply(data, body) {
    const b = body as { op?: string; id?: unknown; note?: Record<string, unknown> }
    const list = Array.isArray(data) ? [...data] : []
    if (b?.op === "delete") return list.filter((n) => n.id !== b.id)
    if (b?.op !== "put" || !b.note) throw new Error("expected { op: 'put', note } or { op: 'delete', id }")
    const id = b.note.id
    if (typeof id !== "string" || !/^[a-z0-9-]{4,40}$/.test(id)) throw new Error("a note's id is 4–40 of a-z, 0-9 and -")
    const text = str(b.note.text, 4000).trim()
    if (!text) throw new Error("a note has words")
    const frames = (Array.isArray(b.note.frames) ? b.note.frames : []).slice(0, 600).map((f) => {
      const x = f as Record<string, unknown>
      if (typeof x?.key !== "string" || !KEY.test(x.key)) throw new Error("a note's frames are { key, name }")
      return { key: x.key, name: str(x.name, 200) }
    })
    const now = new Date().toISOString()
    const old = list.find((n) => n.id === id)
    const note: Note = { id, text, frames, at: old?.at ?? now, updatedAt: now }
    return old ? list.map((n) => (n.id === id ? note : n)) : [...list, note]
  },
})

function canvasFiles(): Plugin {
  return {
    name: "ondo-canvas-files",
    apply: "serve",
    configResolved(config) {
      votes.setRoot(config.root)
      notes.setRoot(config.root)
    },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const url = new URL(req.url ?? "/", "http://prototype")
        if (url.pathname === "/__ondo/votes") return votes.handle(req, res, url)
        if (url.pathname === "/__ondo/notes") return notes.handle(req, res, url)
        next()
      })
    },
  }
}

export default defineConfig({ plugins: [canvasFiles()] })
