/**
 * What round 3's film is made of, read from the manifests in src/private/ (gitignored: Wealthsimple's footage and
 * words). Each is optional, so the film builds before the footage is cut: scripts/cuts.mjs writes cuts.json, the
 * feature material is in features.json, the 35 PR tiles in prs.json, and his grounds in grounds.json.
 */
const files = import.meta.glob("../../private/*.json", { eager: true, import: "default" }) as Record<string, unknown>
const read = <T,>(name: string, fallback: T): T => (files[`../../private/${name}.json`] as T) ?? fallback

export type Cut = {
  id: string
  label: string
  file: string
  w: number
  h: number
  from: number
  to: number
  ground: "dark" | "light"
  motion?: { dir: string; at: [number, number]; peak: number }
  notes?: string
}
export type Ground = { id: string; src: string; w: number; h: number; tone: "dark" | "light"; ink: string; hue?: string }
export type PrTile = { n: number; pr?: string; date: string; title: string; tile: string; w: number; h: number; released?: boolean | null }
type Media = { id: string; src: string; w: number; h: number; shows?: string; platform?: string; from?: number; to?: number; released?: boolean }
export type Features = {
  watchlists?: { facts?: unknown[]; released?: string; clips?: Media[]; stills?: Media[] }
  activeTrader?: { facts?: unknown[]; released?: string; screens?: Media[]; objects?: Media[]; clips?: Media[] }
  mint?: { facts?: unknown[]; released?: string; clips?: Media[]; stills?: Media[] }
}

/** Paths in a manifest, as the film's Video and Still take them: relative to public/media/ */
const rel = (src: string) => src.replace(/^\/?media\//, "")
export const CUTS = read<Cut[]>("cuts", [])
export const GROUNDS = read<Ground[]>("grounds", []).map((g) => ({ ...g, src: rel(g.src) }))
export const PR_TILES = read<PrTile[]>("prs", []).map((p) => ({ ...p, tile: rel(p.tile) }))
const fixMedia = <T,>(v: T): T => {
  if (Array.isArray(v)) return v.map(fixMedia) as T
  if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, k === "src" && typeof x === "string" ? rel(x) : fixMedia(x)])) as T
  return v
}
export const FEATURES = fixMedia(read<Features>("features", {}))

/** Until the cuts are made, the library's previews stand in (same clips, 480 px tall) */
type Lib = { id: string; title: string; windows: { from: number; to: number }[]; personal: boolean; skip: string | null; rank: number | null }
const LIB = read<Lib[]>("library", [])
const LIB_MEDIA = read<Record<string, { clips?: { src: string; w: number; h: number }[] }>>("library-media", {})
export const STAND_INS: (Cut & { src: string })[] = LIB.filter((e) => e.rank && !e.personal && !e.skip && LIB_MEDIA[e.id]?.clips?.length)
  .sort((a, b) => (a.rank ?? 0) - (b.rank ?? 0))
  .map((e) => {
    const c = LIB_MEDIA[e.id].clips![0]
    return { id: e.id, label: e.title, file: e.id, w: c.w, h: c.h, from: 0, to: e.windows[0].to - e.windows[0].from, ground: "dark" as const, src: `library/${c.src}` }
  })

/** Each phone source's own top colour (measured), for the clean status bar laid over its recorded one (kit StatusBar).
    wl-mobile-switch is left out: its top changes under a sheet's scrim. */
export const STATUS_BAR: Record<string, string> = {
  "ascii-card": "#020202",
  "at-concierge-book": "#f2f2f2",
  "at-concierge-booked": "#f2f2f2",
  "at-crypto": "#f2f2f2",
  "at-futures": "#f2f2f2",
  "at-grace": "#0d0d0c",
  "at-ipo": "#f2f2f2",
  "at-moment": "#0d0d0c",
  "at-profile": "#f2f2f2",
  "at-qualify": "#0d0d0c",
  "at-rates": "#f2f2f2",
  "at-status": "#0d0d0c",
  "bar-select": "#efefef",
  "card-flip": "#0c0c0c",
  "glance": "#f1f1f1",
  "gyro-wallet": "#f0f0f0",
  "laser": "#0c0c0c",
  "metal-card": "#0d0d0d",
  "peek": "#0a0a0a",
  "receipt": "#0a0a0a",
  "swipe-account": "#0d0d0d",
  "swipe-up": "#bfbfbf",
  "swipe-up-sell": "#bcbcbc",
  "swipe-watch": "#0e0e0e",
  "trade-bloom": "#f2f2f2",
  "wl-mobile-create": "#c5c5c5",
  "wl-mobile-discover": "#f2f2f2",
  "wl-mobile-discover-dark": "#000000",
  "wl-mobile-menu": "#f6f6f6",
  "wl-mobile-star": "#f6f6f6",
  "wl-mobile-switcher": "#c5c5c5",
  "word-burst": "#ffffff",
}

/** His grounds for the film, one cool family: not the warm one (its peach and gold read orange-brown), not the blue
    wave (a lit blob on black reads as a pool of light), not daisy-sky (its blurred white flower sits behind the phone
    like a halo) and not flower-blur (its blooms sample rust brown-orange) */
const OUT_OF_POOL = ["grass-dusk", "blue-wave", "daisy-sky", "flower-blur"]
export const GROUND_POOL = GROUNDS.filter((g) => !OUT_OF_POOL.includes(g.id))
