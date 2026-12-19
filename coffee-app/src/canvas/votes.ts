import { useSyncExternalStore } from "react"

/**
 * David's ✓ / ✗ and notes on the canvas. While his dev server runs they're kept in data/votes.json and
 * data/notes.json (prototype.config.ts), which Claude Code reads; in a build, in this browser. `?scratch` (on the app
 * or the frame around it) uses the dev server's scratch copies, so checks never touch his files.
 *
 * A vote is on a frame (<direction>/<frame>), a section of a direction's row (<direction>/section-<group>) or a whole
 * direction (<direction>/direction). A frame's own vote wins over its section's, and a section's over its direction's.
 */
export type VoteValue = "yes" | "no"
export type Scope = "frame" | "section" | "direction"
export type VoteItem = { key: string; scope: Scope; direction: string; frame?: string; group?: string; name: string }
type Votes = Record<string, { vote: VoteValue; scope?: Scope }>
export type Note = { id: string; text: string; frames: { key: string; name: string }[]; at?: string; updatedAt?: string }

const scratch = (() => {
  try {
    return new URLSearchParams(window.location.search).has("scratch") || (window.parent !== window && new URLSearchParams(window.parent.location.search).has("scratch"))
  } catch {
    return false
  }
})()
const FILE = import.meta.env.DEV
const route = (name: string) => `/__ondo/${name}${scratch ? "?scratch=1" : ""}`

/**
 * A vote's key is lowercase letters, digits and dashes either side of one slash: the dev server refuses anything else
 * (prototype.config.ts), so names with spaces, "·" or dots ("Brewing · Rings forming", "rated-0.8") are slugged.
 * A name that was already a slug keeps its key, so votes saved before stay put
 */
export const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^-+|-+$/g, "")
export const frameKey = (direction: string, frame: string) => `${slug(direction)}/${slug(frame)}`
export const sectionKey = (direction: string, group: string) => `${slug(direction)}/section-${slug(group)}`
export const directionKey = (direction: string) => `${slug(direction)}/direction`

let votes: Votes = {}
let notes: Note[] = []
let failed = false
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())

async function getJSON<T>(name: string, field: string, fallback: T): Promise<T> {
  if (FILE) {
    const r = await fetch(route(name), { cache: "no-store" })
    if (!r.ok) throw new Error(String(r.status))
    return ((await r.json())[field] ?? fallback) as T
  }
  try {
    return JSON.parse(localStorage.getItem(`ondo-${name}`) ?? "null") ?? fallback
  } catch {
    return fallback
  }
}
async function post(name: string, body: unknown) {
  const r = await fetch(route(name), { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })
  if (!r.ok) throw new Error(String(r.status))
}

async function load() {
  try {
    ;[votes, notes] = await Promise.all([getJSON<Votes>("votes", "votes", {}), getJSON<Note[]>("notes", "notes", [])])
  } catch {
    failed = true
  }
  emit()
}
void load()

/** Set (or, with null, clear) the vote on each item at once. Shown at once; if the file refuses, it's put back and `failed` is set */
export async function setVotes(items: VoteItem[], vote: VoteValue | null) {
  if (!items.length) return
  const before = votes
  votes = { ...votes }
  for (const it of items) {
    if (vote) votes[it.key] = { vote, scope: it.scope }
    else delete votes[it.key]
  }
  emit()
  if (FILE) {
    try {
      await post("votes", { items: items.map((it) => ({ ...it, vote })) })
      failed = false
    } catch {
      votes = before
      failed = true
    }
    emit()
  } else localStorage.setItem("ondo-votes", JSON.stringify(votes))
}
export const setVote = (item: VoteItem, vote: VoteValue | null) => setVotes([item], vote)

/** Add or change a note */
export async function putNote(note: Note) {
  const before = notes
  const now = new Date().toISOString()
  const old = notes.find((n) => n.id === note.id)
  const next = { ...note, at: old?.at ?? now, updatedAt: now }
  notes = old ? notes.map((n) => (n.id === note.id ? next : n)) : [...notes, next]
  emit()
  await saveNotes(before, { op: "put", note: { id: note.id, text: note.text, frames: note.frames } })
}
export async function deleteNote(id: string) {
  const before = notes
  notes = notes.filter((n) => n.id !== id)
  emit()
  await saveNotes(before, { op: "delete", id })
}
async function saveNotes(before: Note[], body: unknown) {
  if (FILE) {
    try {
      await post("notes", body)
      failed = false
    } catch {
      notes = before
      failed = true
    }
    emit()
  } else localStorage.setItem("ondo-notes", JSON.stringify(notes))
}
export const newNoteId = () => `n-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`

/** What a frame stands at: its own vote, else its section's, else its direction's, and where that came from */
export function effectiveVote(v: Votes, direction: string, frame: string, group: string): { vote?: VoteValue; from?: Scope } {
  const own = v[frameKey(direction, frame)]?.vote
  if (own) return { vote: own, from: "frame" }
  const sec = v[sectionKey(direction, group)]?.vote
  if (sec) return { vote: sec, from: "section" }
  const dir = v[directionKey(direction)]?.vote
  if (dir) return { vote: dir, from: "direction" }
  return {}
}

const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => listeners.delete(l)
}
const votesSnap = () => votes
const notesSnap = () => notes
const failedSnap = () => failed

export function useVotes() {
  return useSyncExternalStore(subscribe, votesSnap, votesSnap)
}
export function useNotes() {
  return useSyncExternalStore(subscribe, notesSnap, notesSnap)
}
export function useVotesFailed() {
  return useSyncExternalStore(subscribe, failedSnap, failedSnap)
}
export const votesWhere = FILE ? "file" : "browser"
