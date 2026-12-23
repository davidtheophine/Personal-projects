import type { Comment } from "./Comments"

/**
 * Where the comments are kept, with no host to keep them for us.
 *
 * - While David's dev server runs (`npm run dev`): in a file in the prototype, `data/comments.json`, through the dev
 *   server's middleware (vite-prototype-files.ts). Claude Code reads that file when he says "do my comments", so a
 *   comment is a note to it, pinned where it's about. The file is David's: only the prototype writes it.
 * - In a build (a static host, or the checks' copy of dist/): in this browser's storage, under the prototype's name,
 *   so prototypes sharing one origin (several on one GitHub Pages site) keep theirs apart. Nobody else sees them, and
 *   the Comments tab says so.
 *
 * `?scratch` on the page's address keeps a dev server's comments in `.prototype/scratch/` instead, so a check never
 * touches David's file.
 */
export type CommentStore = {
  /** where they're kept: the prototype's file, or this browser */
  where: "file" | "browser"
  all(): Promise<Comment[]>
  put(c: Comment): Promise<void>
  remove(id: string): Promise<void>
}

/** The prototype's name (package.json's), which a copy's comments are kept under in a browser */
export const PROTOTYPE_NAME = __PROTOTYPE_NAME__
/** The browser's key for them (checks/smoke.mjs reads it through window.__prototype) */
export const BROWSER_KEY = `prototype-comments:${PROTOTYPE_NAME}`

const byTime = (list: Comment[]) => [...list].sort((a, b) => a.createdAt - b.createdAt)

function browserStore(): CommentStore {
  const read = (): Comment[] => {
    try {
      const list = JSON.parse(localStorage.getItem(BROWSER_KEY) ?? "[]")
      return Array.isArray(list) ? list : []
    } catch {
      return []
    }
  }
  const write = (list: Comment[]) => localStorage.setItem(BROWSER_KEY, JSON.stringify(byTime(list)))
  return {
    where: "browser",
    all: async () => byTime(read()),
    put: async (c) => write([...read().filter((x) => x.id !== c.id), c]),
    remove: async (id) => write(read().filter((x) => x.id !== id)),
  }
}

function fileStore(): CommentStore {
  const scratch = new URLSearchParams(window.location.search).has("scratch")
  const route = `/__prototype/comments${scratch ? "?scratch=1" : ""}`
  const post = async (body: unknown) => {
    const r = await fetch(route, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })
    if (!r.ok) throw new Error(`comments: ${r.status} ${await r.text()}`)
  }
  return {
    where: "file",
    all: async () => {
      const r = await fetch(route, { cache: "no-store" })
      if (!r.ok) throw new Error(`comments: ${r.status}`)
      const got = await r.json()
      return byTime(Array.isArray(got?.comments) ? got.comments : [])
    },
    put: (c) => post({ put: c }),
    remove: (id) => post({ remove: id }),
  }
}

export const commentStore: CommentStore = import.meta.env.DEV ? fileStore() : browserStore()
