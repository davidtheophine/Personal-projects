import type { Finish } from "@/card/cardConfig"
import { makeId, kebab } from "@/lib/id"

// The serializable customization of one card. Positions/sizes are normalized
// 0..1 over the card trim so the same model renders at any resolution.

export interface Transform {
  scale: number // 1 = cover-fit
  offsetX: number // normalized, fraction of art-window width
  offsetY: number
}

export interface StickerInstance {
  id: string
  assetId: string // stable id into the sticker registry
  x: number // normalized center
  y: number
  scale: number // fraction of card width for the sticker's width
  rotation: number // degrees
  z: number // paint order
}

export interface CardFields {
  displayName: string
  role: string
  team: string
  tagline: string
}

export interface PhotoLayer {
  src: string | null // object URL (runtime) or data URL (persisted)
  transform: Transform
}

export interface DrawingLayer {
  src: string | null // flattened PNG data URL
}

export interface CardModel {
  schemaVersion: 1
  id: string
  slug: string
  templateId: string
  finish: Finish
  fields: CardFields
  photo: PhotoLayer
  drawing: DrawingLayer
  stickers: StickerInstance[]
  back: { variant: string }
  claimed: boolean
  updatedAt: string
}

export const DEFAULT_TRANSFORM: Transform = { scale: 1, offsetX: 0, offsetY: 0 }

export interface SeedPerson {
  displayName: string
  role?: string
  team?: string
  tagline?: string
  templateId?: string
  finish?: Finish
}

let slugCounter = 0
function uniqueSlug(name: string): string {
  const base = kebab(name) || "card"
  // short deterministic-ish suffix keeps duplicate names distinct + URLs stable
  const suffix = (makeId().slice(0, 3) + (slugCounter++).toString(36)).slice(0, 4)
  return `${base}-${suffix}`
}

export function makeCard(seed: SeedPerson): CardModel {
  return {
    schemaVersion: 1,
    id: makeId(),
    slug: uniqueSlug(seed.displayName),
    templateId: seed.templateId ?? "confetti",
    finish: seed.finish ?? "glossy",
    fields: {
      displayName: seed.displayName,
      role: seed.role ?? "",
      team: seed.team ?? "",
      tagline: seed.tagline ?? "",
    },
    photo: { src: null, transform: { ...DEFAULT_TRANSFORM } },
    drawing: { src: null },
    stickers: [],
    back: { variant: "ws-default" },
    claimed: false,
    updatedAt: new Date().toISOString(),
  }
}
