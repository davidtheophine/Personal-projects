import type { CardModel } from "@/state/cardModel"
import { getTemplate, type TextSlot } from "./templates"
import { roundedRectPath, coverRect, fitText, px, type Ctx } from "./geometry"

// Bitmaps must be pre-loaded (async work done before calling composite).
export interface CompositeResources {
  photo: (CanvasImageSource & { width: number; height: number }) | null
  drawing: CanvasImageSource | null
  stickers: Record<string, CanvasImageSource & { width: number; height: number }>
}

export interface CompositeOptions {
  w: number
  h: number
  rounded?: boolean // clip to the rounded card silhouette (screen/3D). default true
}

export const RADIUS_FRAC = 0.055 // card corner radius as fraction of width (~matches 3D face)
const FONT = '"Geist Variable", system-ui, sans-serif'

export function emptyResources(): CompositeResources {
  return { photo: null, drawing: null, stickers: {} }
}

function drawSlot(ctx: Ctx, slot: TextSlot, value: string | undefined, W: number, H: number) {
  if (!value) return
  const text = slot.uppercase ? value.toUpperCase() : value
  ctx.save()
  ctx.fillStyle = slot.color
  ctx.textAlign = slot.align
  ctx.textBaseline = slot.baseline || "alphabetic"
  try {
    ;(ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = `${(slot.letterSpacing || 0) * W}px`
  } catch {
    /* letterSpacing unsupported (older engine / jsdom) — ignore */
  }
  const makeFont = (p: number) =>
    `${slot.italic ? "italic " : ""}${slot.weight} ${Math.round(p)}px ${slot.family || FONT}`
  fitText(ctx, text, slot.x * W, slot.y * H, slot.w * W, slot.size * H, makeFont)
  ctx.restore()
}

/**
 * Render one card FRONT onto a fresh canvas at the requested pixel size. Pure:
 * same model + resources -> same pixels. Used for the flat editor stage, the
 * 3D CanvasTexture, and (bigger) print export.
 */
export function composite(
  model: CardModel,
  res: CompositeResources,
  opts: CompositeOptions,
): HTMLCanvasElement {
  const W = opts.w
  const H = opts.h
  const rounded = opts.rounded ?? true
  const canvas = document.createElement("canvas")
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext("2d")!
  const tpl = getTemplate(model.templateId)

  ctx.clearRect(0, 0, W, H)
  ctx.save()
  if (rounded) {
    roundedRectPath(ctx, 0, 0, W, H, RADIUS_FRAC * W)
    ctx.clip()
  }

  // 1. background (+ art-window mat, per template contract)
  tpl.drawBackground(ctx, W, H)

  // 2. photo into the art window (clipped), or an "add a photo" hint
  const aw = px(tpl.artWindow, W, H)
  ctx.save()
  roundedRectPath(ctx, aw.x, aw.y, aw.w, aw.h, tpl.artWindow.radius * W)
  ctx.clip()
  if (res.photo) {
    const t = model.photo.transform
    const r = coverRect(res.photo.width, res.photo.height, aw, t.scale, t.offsetX, t.offsetY)
    ctx.drawImage(res.photo, r.x, r.y, r.w, r.h)
  } else {
    ctx.fillStyle = "rgba(0,0,0,0.05)"
    ctx.fillRect(aw.x, aw.y, aw.w, aw.h)
    ctx.fillStyle = "rgba(0,0,0,0.28)"
    ctx.textAlign = "center"
    ctx.textBaseline = "middle"
    ctx.font = `600 ${Math.round(0.03 * H)}px ${FONT}`
    ctx.fillText("Add a photo", aw.x + aw.w / 2, aw.y + aw.h / 2)
  }
  ctx.restore()

  // 3. frame over the photo (borders, text backplates)
  tpl.drawFrame(ctx, W, H)

  // 4. text slots
  for (const slot of tpl.slots) {
    drawSlot(ctx, slot, model.fields[slot.key], W, H)
  }

  // 5. stickers (painted in z order)
  const ordered = [...model.stickers].sort((a, b) => a.z - b.z)
  for (const s of ordered) {
    const img = res.stickers[s.assetId]
    if (!img) continue
    const targetW = s.scale * W
    const ratio = img.height / img.width || 1
    const targetH = targetW * ratio
    ctx.save()
    ctx.translate(s.x * W, s.y * H)
    ctx.rotate((s.rotation * Math.PI) / 180)
    ctx.drawImage(img, -targetW / 2, -targetH / 2, targetW, targetH)
    ctx.restore()
  }

  // 6. drawing layer on top (your doodles stay visible over everything)
  if (res.drawing) {
    ctx.drawImage(res.drawing, 0, 0, W, H)
  }

  ctx.restore()
  return canvas
}
