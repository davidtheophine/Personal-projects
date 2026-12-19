import { makeCard, type CardModel, type SeedPerson } from "@/state/cardModel"
import { makeId } from "@/lib/id"
import type { Finish } from "@/card/cardConfig"

// ---------------------------------------------------------------------------
// v1 data layer — localStorage. Async signatures so a Supabase implementation
// can drop in later without changing callers.
// ---------------------------------------------------------------------------

const CARDS_KEY = "cardstudio.cards.v1"
const WORDS_KEY = "cardstudio.words.v1"
const MINE_KEY = "cardstudio.mine.v1"

export interface Description {
  id: string
  cardId: string
  text: string
  author: string | null
  createdAt: string
}

// Simple in-tab change notifier so multiple views refresh after a write.
type Listener = () => void
const listeners = new Set<Listener>()
export function onDataChanged(fn: Listener): () => void {
  listeners.add(fn)
  return () => listeners.delete(fn)
}
function emit() {
  listeners.forEach((fn) => fn())
}

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : fallback
  } catch {
    return fallback
  }
}
function write<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch (e) {
    // eslint-disable-next-line no-console
    console.warn("Card Studio: could not save (storage full?)", e)
  }
}

// --- 15 placeholder people (names are editable in-app). ---------------------
const TEMPLATES_CYCLE = ["confetti", "sunrise", "spotlight", "bubble"]
const FINISH_CYCLE: Finish[] = ["glossy", "holo", "matte"]
const PLACEHOLDER_NAMES = [
  "Alex", "Blair", "Casey", "Devon", "Emerson",
  "Finley", "Gray", "Harper", "Indigo", "Jules",
  "Kai", "Lennox", "Milan", "Nova", "Orion",
]

function seedPeople(): SeedPerson[] {
  return PLACEHOLDER_NAMES.map((displayName, i) => ({
    displayName,
    role: "",
    team: "",
    tagline: "",
    templateId: TEMPLATES_CYCLE[i % TEMPLATES_CYCLE.length],
    finish: FINISH_CYCLE[i % FINISH_CYCLE.length],
  }))
}

/** Create the starter cards if none exist yet. Safe to call on every load. */
export async function seedIfEmpty(): Promise<void> {
  const existing = read<CardModel[]>(CARDS_KEY, [])
  if (existing.length > 0) return
  const cards = seedPeople().map((p) => makeCard(p))
  write(CARDS_KEY, cards)
  emit()
}

export async function listCards(): Promise<CardModel[]> {
  return read<CardModel[]>(CARDS_KEY, [])
}

export async function getCard(slug: string): Promise<CardModel | null> {
  const cards = read<CardModel[]>(CARDS_KEY, [])
  return cards.find((c) => c.slug === slug) ?? null
}

/** Upsert a card by slug. */
export async function saveCard(model: CardModel): Promise<void> {
  const cards = read<CardModel[]>(CARDS_KEY, [])
  const idx = cards.findIndex((c) => c.slug === model.slug)
  const next = { ...model, updatedAt: new Date().toISOString() }
  if (idx >= 0) cards[idx] = next
  else cards.push(next)
  write(CARDS_KEY, cards)
  emit()
}

// --- claiming (v1: a local flag on this device) -----------------------------
export function myClaimedSlugs(): string[] {
  return read<string[]>(MINE_KEY, [])
}
export function isMine(slug: string): boolean {
  return myClaimedSlugs().includes(slug)
}
export async function claimCard(slug: string): Promise<void> {
  const cards = read<CardModel[]>(CARDS_KEY, [])
  const card = cards.find((c) => c.slug === slug)
  if (!card) return
  card.claimed = true
  card.updatedAt = new Date().toISOString()
  write(CARDS_KEY, cards)
  const mine = new Set(myClaimedSlugs())
  mine.add(slug)
  write(MINE_KEY, [...mine])
  emit()
}

// --- descriptions ("words" others give you) ---------------------------------
export async function listDescriptions(cardId: string): Promise<Description[]> {
  const all = read<Record<string, Description[]>>(WORDS_KEY, {})
  return all[cardId] ?? []
}
export async function addDescription(
  cardId: string,
  text: string,
  author: string | null = null,
): Promise<Description> {
  const all = read<Record<string, Description[]>>(WORDS_KEY, {})
  const entry: Description = {
    id: makeId(),
    cardId,
    text: text.slice(0, 140),
    author: author ? author.slice(0, 40) : null,
    createdAt: new Date().toISOString(),
  }
  all[cardId] = [...(all[cardId] ?? []), entry]
  write(WORDS_KEY, all)
  emit()
  return entry
}

/** Wipe everything (dev/reset). */
export async function resetAll(): Promise<void> {
  localStorage.removeItem(CARDS_KEY)
  localStorage.removeItem(WORDS_KEY)
  localStorage.removeItem(MINE_KEY)
  emit()
}
