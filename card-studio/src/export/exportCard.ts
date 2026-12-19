import { composite, type CompositeResources } from "@/render/composite"
import { drawCardBack } from "@/render/cardBack"
import { downloadBlob } from "@/lib/media"
import { PRINT } from "@/card/cardConfig"
import type { CardModel } from "@/state/cardModel"

function canvasToPng(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error("Could not export PNG (toBlob failed)."))),
      "image/png",
    )
  })
}

export interface ExportOptions {
  bleed?: boolean // extend the background to the bleed box (default true)
}

/** Full-bleed, 300-DPI front PNG (no rounded corners — the die-cut trims them). */
export async function exportFront(
  model: CardModel,
  res: CompositeResources,
  opts: ExportOptions = {},
): Promise<void> {
  const size = opts.bleed === false ? PRINT.trim : PRINT.bleed
  const canvas = composite(model, res, { w: size.w, h: size.h, rounded: false })
  const blob = await canvasToPng(canvas)
  downloadBlob(blob, `${model.slug}-front.png`)
}

/** 300-DPI back PNG (unmirrored — it's a flat print, not the 3D face). */
export async function exportBack(model: CardModel, opts: ExportOptions = {}): Promise<void> {
  const size = opts.bleed === false ? PRINT.trim : PRINT.bleed
  const c = document.createElement("canvas")
  c.width = size.w
  c.height = size.h
  const ctx = c.getContext("2d")!
  drawCardBack(ctx, size.w, size.h)
  const blob = await canvasToPng(c)
  downloadBlob(blob, `${model.slug}-back.png`)
}

export async function exportBoth(
  model: CardModel,
  res: CompositeResources,
  opts: ExportOptions = {},
): Promise<void> {
  await exportFront(model, res, opts)
  await exportBack(model, opts)
}
