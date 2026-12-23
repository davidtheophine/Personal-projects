import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from "node:fs"
import type { IncomingMessage } from "node:http"
import { dirname, join } from "node:path"
import type { Plugin } from "vite"

/**
 * The prototype's comments, kept in a file while the dev server runs (vite.config.ts adds this; src/frame/store.ts
 * talks to it). The exploration lab's file routes, for comments:
 *
 *   GET  /__prototype/comments   every comment, oldest first: { comments: [...] }            data/comments.json
 *   POST /__prototype/comments   { put: comment } adds or replaces one by its id; { remove: id } takes one out
 *
 * data/comments.json is DAVID'S: Claude Code reads it when he says "do my comments", and never writes it. Each write
 * backs up the file before it (.prototype/backups/comments-<time>.json, the newest 60) and replaces it whole, so a
 * half-written file is never read. `?scratch=1` on either route uses .prototype/scratch/comments.json instead, so a
 * check never touches his file.
 *
 * Only this Mac's own pages reach the routes. Claude Code takes the file's comments as notes from David, so nobody else
 * may write one: a request from another machine (the dev server opened to the network with --host), from another
 * site open in his browser (a form or a no-cors fetch), or under another host name (DNS rebinding) is refused with 403.
 */
const NOTE =
  "David's comments on this prototype, oldest first. Each names its version (tab), its screen (page, pageTitle), the picks it was left on (version, versionLabel) and what it's pinned to (anchor: the element's path from the screen, its tag and its words). Open ones have no resolved: true. Claude Code reads this file when he says to do his comments; only the prototype writes it."

type Comment = { id: string; createdAt: number }

const LOOPBACK = new Set(["127.0.0.1", "::1", "::ffff:127.0.0.1"])
const LOCAL_NAMES = /^(localhost|127\.0\.0\.1|\[::1\])$|\.localhost$/
/** The most a write can carry (a comment with its replies is a few KB) */
const MAX_BODY = 1_000_000

/** Why a request isn't this Mac's own page, or null if it is */
function refusal(req: IncomingMessage, write: boolean): string | null {
  if (!LOOPBACK.has(req.socket.remoteAddress ?? "")) return "only this Mac writes the comments file"
  const host = (req.headers.host ?? "").replace(/:\d+$/, "")
  if (!LOCAL_NAMES.test(host)) return "the comments file answers localhost only"
  const site = req.headers["sec-fetch-site"]
  if (site && site !== "same-origin" && site !== "none") return "not from this prototype's page"
  const origin = req.headers.origin
  if (origin !== undefined) {
    let same = false
    try {
      same = new URL(origin).host === req.headers.host
    } catch {
      /* "null", from a sandboxed frame or a file */
    }
    if (!same) return "not from this prototype's page"
  }
  if (write && !(req.headers["content-type"] ?? "").startsWith("application/json")) return "a write is JSON"
  return null
}

export default function prototypeFiles({ data = "data", work = ".prototype", keep = 60 } = {}): Plugin {
  let root = process.cwd()
  const fileOf = (scratch: boolean) => (scratch ? join(root, work, "scratch", "comments.json") : join(root, data, "comments.json"))
  const read = (file: string): Comment[] => {
    if (!existsSync(file)) return []
    try {
      const got = JSON.parse(readFileSync(file, "utf8"))
      return Array.isArray(got?.comments) ? got.comments : []
    } catch {
      return []
    }
  }
  const backup = (file: string) => {
    const dir = join(root, work, "backups")
    mkdirSync(dir, { recursive: true })
    writeFileSync(join(dir, `comments-${new Date().toISOString().replace(/[:.]/g, "-")}.json`), readFileSync(file))
    const old = readdirSync(dir).filter((f) => f.startsWith("comments-")).sort()
    for (const f of old.slice(0, Math.max(0, old.length - keep))) rmSync(join(dir, f))
  }
  const writeAtomic = (file: string, text: string) => {
    mkdirSync(dirname(file), { recursive: true })
    const tmp = `${file}.tmp-${process.pid}`
    writeFileSync(tmp, text)
    renameSync(tmp, file)
  }

  return {
    name: "prototype-files",
    apply: "serve",
    configResolved(config) {
      root = config.root
    },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const url = new URL(req.url ?? "/", "http://prototype")
        if (url.pathname !== "/__prototype/comments") return next()
        const scratch = url.searchParams.has("scratch")
        const file = fileOf(scratch)
        res.setHeader("Cache-Control", "no-store")
        const refused = refusal(req, req.method !== "GET")
        if (refused) {
          res.statusCode = 403
          res.end(refused)
          return
        }
        if (req.method === "GET") {
          res.setHeader("Content-Type", "application/json")
          res.end(JSON.stringify({ comments: read(file) }))
          return
        }
        if (req.method !== "POST") {
          res.statusCode = 405
          res.end("GET or POST")
          return
        }
        let body = ""
        let tooBig = false
        req.on("data", (d) => {
          body += d
          if (body.length > MAX_BODY) {
            tooBig = true
            req.destroy()
          }
        })
        req.on("end", () => {
          if (tooBig) return
          try {
            const got = JSON.parse(body)
            let list = read(file)
            const put = got?.put
            if (put && typeof put.id === "string" && typeof put.createdAt === "number") list = [...list.filter((c) => c.id !== put.id), put]
            else if (typeof got?.remove === "string") list = list.filter((c) => c.id !== got.remove)
            else throw new Error("expected { put: comment } or { remove: id }")
            list.sort((a, b) => a.createdAt - b.createdAt)
            if (!scratch && existsSync(file)) backup(file)
            writeAtomic(file, `${JSON.stringify({ note: NOTE, updatedAt: new Date().toISOString(), comments: list }, null, 2)}\n`)
            res.setHeader("Content-Type", "application/json")
            res.end('{"ok":true}')
          } catch (e) {
            res.statusCode = 400
            res.end(String(e instanceof Error ? e.message : e))
          }
        })
      })
    },
  }
}
